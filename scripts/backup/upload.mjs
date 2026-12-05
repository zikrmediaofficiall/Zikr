#!/usr/bin/env node
/**
 * Uploads one snapshot directory to a PRIVATE Supabase storage bucket and
 * verifies every object by reading it back (size + sha256).
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/backup/upload.mjs <snapshot dir> [bucket]
 *
 * The bucket is created private if it does not exist. Nothing is overwritten:
 * every snapshot lands under its own dated prefix.
 */
import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("usage: upload.mjs <snapshot dir> [bucket]");
const bucket = process.argv[3] ?? "zikr-backups";
const url = (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

const headers = { Authorization: `Bearer ${key}`, apikey: key };
const stamp = path.basename(dir).replace(/^snapshot-/, "");
const prefix = `${stamp}`;

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

async function ensureBucket() {
  const check = await fetch(`${url}/storage/v1/bucket/${bucket}`, { headers });
  if (check.ok) return "exists";
  const created = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: null }),
  });
  if (!created.ok) throw new Error(`bucket create failed: ${created.status} ${await created.text()}`);
  return "created";
}

const bucketState = await ensureBucket();
const files = (await readdir(dir)).filter((name) => name !== "upload-report.json").sort();
const report = [];

for (const name of files) {
  const file = path.join(dir, name);
  const info = await stat(file);
  if (!info.isFile()) continue;
  const body = await readFile(file);
  const localHash = sha256(body);
  const objectPath = `${prefix}/${name}`;
  const upload = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/octet-stream", "x-upsert": "false" },
    body,
  });
  if (!upload.ok) throw new Error(`upload failed for ${name}: ${upload.status} ${await upload.text()}`);

  // Read it back: size and hash must match what we sent.
  const back = await fetch(`${url}/storage/v1/object/${bucket}/${objectPath}`, { headers });
  if (!back.ok) throw new Error(`read-back failed for ${name}: ${back.status}`);
  const returned = Buffer.from(await back.arrayBuffer());
  const remoteHash = sha256(returned);
  const ok = remoteHash === localHash && returned.length === body.length;
  report.push({ file: objectPath, bytes: body.length, sha256: localHash, read_back_ok: ok });
  console.log(`${ok ? "ok  " : "FAIL"} ${objectPath} ${body.length} bytes ${localHash.slice(0, 12)}`);
  if (!ok) throw new Error(`verification failed for ${name}`);
}

const manifest = {
  bucket,
  bucket_state: bucketState,
  prefix,
  uploaded_at: new Date().toISOString(),
  objects: report,
  total_bytes: report.reduce((sum, row) => sum + row.bytes, 0),
  all_verified: report.every((row) => row.read_back_ok),
};
console.log(JSON.stringify({ bucket, prefix, objects: report.length, all_verified: manifest.all_verified, total_bytes: manifest.total_bytes }));
