/**
 * Keeps the visual asset a finished render records in step with the background
 * that was actually drawn.
 *
 * The publish gate checks rights on every asset a request names, including the
 * template pin (`templateAssetKey` plus `templateConfigSnapshot`). A request can
 * carry a pin the renderer never used: the storyboard path picks its own scenes,
 * and a theme or audience override replaces the pinned config. Leaving that pin
 * in place makes the gate review the wrong asset and blocks a finished video
 * that never showed it (quran request 99fce204, 2026-12-02: pinned
 * `midnight-skyline`, rendered frames averaged 61 brightness).
 *
 * The render therefore records the asset it actually drew, and clears the pin
 * fields when they no longer describe the output. Nothing here changes which
 * assets are allowed: the gate still reviews the asset that shipped.
 */
export type RenderAssetBinding = {
  /** Asset key to persist on the request, or null to leave the stored value alone. */
  templateAssetKey: string | null;
  /** True when the stored pin describes a different asset than the one rendered. */
  dropStalePin: boolean;
};

export function resolveRenderAssetBinding(input: {
  renderedAssetKey: string | null | undefined;
  pinnedAssetKey: string | null | undefined;
}): RenderAssetBinding {
  const rendered = typeof input.renderedAssetKey === "string" ? input.renderedAssetKey.trim() : "";
  const pinned = typeof input.pinnedAssetKey === "string" ? input.pinnedAssetKey.trim() : "";
  if (!rendered) {
    return { templateAssetKey: pinned || null, dropStalePin: false };
  }
  return {
    templateAssetKey: rendered,
    dropStalePin: Boolean(pinned) && pinned !== rendered,
  };
}

/**
 * Reads the template key out of a background asset path such as
 * `public/video/templates/midnight-skyline.svg` or
 * `public/video/templates/kids/library.svg`.
 */
export function renderAssetKeyFromTemplatePath(assetPath: string): string | null {
  const match = /\/templates\/(?:[a-z0-9-]+\/)?([a-z0-9][a-z0-9-]*)\.svg$/u.exec(assetPath.trim());
  return match ? match[1] : null;
}
