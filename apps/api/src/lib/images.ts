/** Demo photos are hotlinked from Unsplash (its API guidelines forbid re-hosting them). */
const UNSPLASH = "https://images.unsplash.com/";

export const isUnsplash = (path: string | null): boolean => Boolean(path?.startsWith(UNSPLASH));

/**
 * Public URL for announcement/activity images (the only public files): an
 * ImageKit path, or an Unsplash demo photo. The resize keeps downloads small
 * on weak connections.
 */
export function publicImageUrl(path: string | null, width = 800): string | null {
  if (path && isUnsplash(path)) {
    // Unsplash URLs carry `ixid`, which must be kept; only resize params are added.
    const url = new URL(path);
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", "70");
    url.searchParams.set("auto", "format");
    return url.toString();
  }
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!path || !endpoint) return null;
  return `${endpoint.replace(/\/$/, "")}/${path.replace(/^\//, "")}?tr=w-${width},q-70,f-auto`;
}
