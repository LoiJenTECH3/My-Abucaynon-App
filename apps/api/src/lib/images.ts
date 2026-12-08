/**
 * Public ImageKit URL for announcement/activity images (the only public files).
 * The transform keeps downloads small on weak connections.
 */
export function publicImageUrl(path: string | null, width = 800): string | null {
  const endpoint = process.env.IMAGEKIT_URL_ENDPOINT;
  if (!path || !endpoint) return null;
  return `${endpoint.replace(/\/$/, "")}/${path.replace(/^\//, "")}?tr=w-${width},q-70,f-auto`;
}
