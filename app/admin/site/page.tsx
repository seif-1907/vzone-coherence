import { createAdmin } from "@/lib/supabase/server";
import { saveSiteSettings } from "../actions";
import EmbedVideo from "@/components/EmbedVideo";
import { DEFAULT_FILM_CAPTION } from "@/lib/site";

export default async function SiteSettings() {
  const { data } = await createAdmin().from("site_settings").select("key,value").in("key", ["home_video_url", "home_video_caption"]);
  const s = Object.fromEntries((data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]));
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl">Homepage film</h1>
      <p className="text-sm text-muted">The film replaces the three pictures on the home page. Paste a Vimeo link, a YouTube link (unlisted is fine), or a direct link to an .mp4 file. Leave it empty to show the pictures again.</p>
      <form action={saveSiteSettings} className="card grid gap-3">
        <div><label className="label">Film link</label><input name="home_video_url" defaultValue={s.home_video_url ?? ""} placeholder="https://vimeo.com/123456789" className="input" /></div>
        <div><label className="label">Caption (one line per row; the first line is shown large)</label><textarea name="home_video_caption" rows={4} defaultValue={s.home_video_caption ?? DEFAULT_FILM_CAPTION} className="input" /></div>
        <div><button className="btn">Save</button></div>
      </form>
      {s.home_video_url && <div><p className="label">Preview</p><EmbedVideo url={s.home_video_url} /></div>}
    </div>
  );
}
