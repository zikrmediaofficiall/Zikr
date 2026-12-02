import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  renderAssetKeyFromTemplatePath,
  resolveRenderAssetBinding,
} from "../../src/features/videos/services/video-render-asset-binding";

// The renderer draws one of these backgrounds; the key it reports must match it.
assert.equal(renderAssetKeyFromTemplatePath("public/video/templates/midnight-skyline.svg"), "midnight-skyline");
assert.equal(renderAssetKeyFromTemplatePath("public/video/templates/kids/library.svg"), "library");
assert.equal(renderAssetKeyFromTemplatePath("public/video/templates/calm.svg"), "calm");
assert.equal(renderAssetKeyFromTemplatePath("public/video/templates/"), null);
assert.equal(renderAssetKeyFromTemplatePath(""), null);

// A render that drew the pinned asset keeps the pin untouched.
assert.deepEqual(
  resolveRenderAssetBinding({ renderedAssetKey: "old-city", pinnedAssetKey: "old-city" }),
  { templateAssetKey: "old-city", dropStalePin: false },
);

// A render that drew something else records what it drew and clears the stale pin.
// This is the quran 99fce204 case: pinned midnight-skyline, rendered a bright theme.
assert.deepEqual(
  resolveRenderAssetBinding({ renderedAssetKey: "manuscript-library", pinnedAssetKey: "midnight-skyline" }),
  { templateAssetKey: "manuscript-library", dropStalePin: true },
);

// No pin yet: record the rendered asset, nothing to clear.
assert.deepEqual(
  resolveRenderAssetBinding({ renderedAssetKey: "dawn", pinnedAssetKey: null }),
  { templateAssetKey: "dawn", dropStalePin: false },
);

// No rendered key (provider video or unknown path): leave the stored value alone.
assert.deepEqual(
  resolveRenderAssetBinding({ renderedAssetKey: null, pinnedAssetKey: "gold" }),
  { templateAssetKey: "gold", dropStalePin: false },
);
assert.deepEqual(
  resolveRenderAssetBinding({ renderedAssetKey: "  ", pinnedAssetKey: "  " }),
  { templateAssetKey: null, dropStalePin: false },
);

// The automation job must use this binding when it writes the completed content,
// and it must never write the pin back over the rendered asset.
const job = readFileSync("scripts/jobs/template-video-automation.ts", "utf8");
assert.match(job, /resolveRenderAssetBinding\(\{/);
assert.match(job, /renderAssetKeyFromTemplatePath\(backgroundAsset\(scene, request\.content\)\)/);
assert.match(job, /storyboard\.scenes\[0\]\?\.assetKey \?\? null/);
assert.match(job, /renderAssetBinding\.dropStalePin \? \{ templateConfigSnapshot: null, templateBindingMode: null \}/);

console.log("video-render-asset-binding: ok");
