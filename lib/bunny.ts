import { createHash } from "node:crypto";

/**
 * Accepts a Bunny Stream link (".../embed/<library>/<video>" or ".../play/<library>/<video>")
 * or a bare video id (then BUNNY_LIBRARY_ID is used). Returns null if it can't be read.
 */
export function parseBunny(input: string, defaultLibrary = process.env.BUNNY_LIBRARY_ID ?? ""): { libraryId: string; videoId: string } | null {
  const s = input.trim();
  const guid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  const url = s.match(new RegExp(`mediadelivery\\.net/(?:embed|play|v)/(\\d+)/(${guid})`, "i"));
  if (url) return { libraryId: url[1], videoId: url[2].toLowerCase() };
  if (new RegExp(`^${guid}$`, "i").test(s) && defaultLibrary) return { libraryId: defaultLibrary, videoId: s.toLowerCase() };
  return null;
}

/**
 * The iframe address for a Bunny video. If BUNNY_TOKEN_KEY (the library's "Token authentication key")
 * is set, the address is signed and stops working after 4 hours, so a copied link can't be shared.
 */
export function bunnyEmbedUrl(libraryId: string, videoId: string): string {
  const base = `https://player.mediadelivery.net/embed/${libraryId}/${videoId}`;
  const key = process.env.BUNNY_TOKEN_KEY;
  const common = "autoplay=false&preload=true&responsive=true";
  if (!key) return `${base}?${common}`;
  const expires = Math.floor(Date.now() / 1000) + 4 * 60 * 60;
  const token = createHash("sha256").update(key + videoId + expires).digest("hex");
  return `${base}?token=${token}&expires=${expires}&${common}`;
}
