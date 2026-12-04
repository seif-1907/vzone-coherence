import { parseVimeo } from "@/lib/utils";

function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i);
  return m?.[1] ?? null;
}

/** Plays a Vimeo link, a YouTube link, or a direct video file (.mp4/.webm/.mov) in a 16:9 frame. */
export default function EmbedVideo({ url, title = "Video" }: { url: string; title?: string }) {
  const src = url.trim();
  if (!src) return null;
  const frame = "aspect-video w-full overflow-hidden rounded-xl bg-black shadow-md";

  if (/vimeo\.com/i.test(src)) {
    const v = parseVimeo(src);
    if (v) {
      const q = new URLSearchParams({ dnt: "1" });
      if (v.hash) q.set("h", v.hash);
      return <iframe title={title} className={frame} src={`https://player.vimeo.com/video/${v.id}?${q}`} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
    }
  }
  const yt = youtubeId(src);
  if (yt) return <iframe title={title} className={frame} src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />;

  return <video className={frame} src={src} controls playsInline preload="metadata" />;
}
