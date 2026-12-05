import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import EmbedVideo from "@/components/EmbedVideo";
import { DEFAULT_FILM_CAPTION, getSettings } from "@/lib/site";

export default async function Home() {
  const supabase = await createClient();
  const [{ data: programs }, settings] = await Promise.all([
    supabase.from("courses").select("slug,title,tagline,cover_url,kind").eq("published", true).neq("kind", "live").order("position"),
    getSettings(["home_video_url", "home_video_caption"]),
  ]);
  const filmUrl = settings.home_video_url?.trim();
  const caption = (settings.home_video_caption?.trim() || DEFAULT_FILM_CAPTION).split("\n").map((l) => l.trim()).filter(Boolean);
  const [captionTitle, ...captionRest] = caption;

  return (
    <div className="pb-6 pt-10">
      <section className="text-center">
        <h1 className="text-3xl font-bold md:text-4xl">Welcome</h1>
        <p className="mt-1 font-serif text-2xl md:text-3xl">Health begins with coherence.</p>
        <figure className="mx-auto mt-10 max-w-3xl">
          {filmUrl ? (
            <EmbedVideo url={filmUrl} title={captionTitle ?? "V-Zone Coherence film"} />
          ) : (
            <div role="img" aria-label="Film placeholder" className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-navy via-navy-dark to-[#0f1a3a] shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/logo-transparent.png" alt="" className="absolute left-1/2 top-1/2 h-4/5 -translate-x-1/2 -translate-y-1/2 opacity-15" />
              <div className="relative flex flex-col items-center">
                <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-gold bg-black/30 shadow-lg">
                  <svg viewBox="0 0 24 24" className="ml-1 h-9 w-9 fill-gold" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                </span>
                <span className="mt-4 text-xs uppercase tracking-[0.25em] text-white/70">Film coming soon</span>
              </div>
            </div>
          )}
          <figcaption className="mt-4">
            {captionTitle && <p className="font-serif text-2xl italic">{captionTitle}</p>}
            {captionRest.map((line, i) => <p key={i} className={`mt-1 text-sm ${i === captionRest.length - 1 ? "font-medium text-sage-dark" : "text-muted"}`}>{line}</p>)}
          </figcaption>
        </figure>
        <p className="mt-10 font-serif text-2xl italic">When the mind, body, breath, and energy work as ONE.</p>
        <hr className="mt-10 border-line" />
      </section>

      <section className="mt-14 space-y-8">
        {(programs ?? []).map((p) => (
          <Link key={p.slug} href={`/programs/${p.slug}`}
            className="flex h-72 flex-col items-center justify-center rounded-xl bg-[#999] bg-cover bg-center px-6 text-center shadow-md transition hover:brightness-95"
            style={p.cover_url ? { backgroundImage: `url(${p.cover_url})` } : undefined}>
            <h2 className="font-serif text-5xl font-bold text-[#c9a227] [text-shadow:0_2px_4px_rgba(0,0,0,0.35)]">{p.title}</h2>
            <p className="mt-3 text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.4)]">{p.tagline}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
