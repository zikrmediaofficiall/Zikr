#!/usr/bin/env node
/**
 * Where the Worker's bytes come from.
 *
 * esbuild writes a "// path/to/file.js" comment in front of every module it
 * bundles. Summing the bytes between those markers, grouped by package or by
 * source folder, shows what the Worker really carries, instead of guessing.
 *
 * Usage: node scripts/bundle-report.mjs [.open-next]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? ".open-next";

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "assets") continue;
      walk(full, out);
    } else out.push({ path: full, size: st.size });
  }
  return out;
}

const files = walk(root);
const total = files.reduce((n, f) => n + f.size, 0);
const mb = (n) => (n / 1048576).toFixed(2) + " MB";

console.log("### Worker bundle composition");
console.log("");
console.log(`Total outside assets: ${mb(total)} in ${files.length} files`);
console.log("");
console.log("| largest files | size |");
console.log("| --- | --- |");
for (const f of files.sort((a, b) => b.size - a.size).slice(0, 12)) console.log(`| ${f.path} | ${mb(f.size)} |`);

const groups = new Map();
for (const f of files.filter((x) => /\.(m?js)$/.test(x.path) && x.size > 200_000)) {
  const text = readFileSync(f.path, "utf8");
  const lines = text.split("\n");
  let current = "(unattributed)";
  for (const line of lines) {
    const m = /^\/\/ ((?:node_modules|src|\.next|\.open-next|[\w.@-]+\/)[^\s]*\.\w+)$/.exec(line);
    if (m) {
      const p = m[1];
      const pkg = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(p);
      current = pkg ? `pkg:${pkg[1]}` : p.startsWith("src/") ? "src:" + p.split("/").slice(0, 4).join("/") : p.split("/").slice(0, 2).join("/");
    }
    groups.set(current, (groups.get(current) ?? 0) + line.length + 1);
  }
}
console.log("");
console.log("| group (by esbuild module markers) | size |");
console.log("| --- | --- |");
for (const [name, size] of [...groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`| ${name} | ${mb(size)} |`);
