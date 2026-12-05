import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdmin, createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import VideoPlayer from "@/components/VideoPlayer";
import DocumentList from "@/components/DocumentList";
import ReminderButton from "@/components/ReminderButton";
import { fmtDuration } from "@/lib/utils";
import { isPrelaunch, launchDate } from "@/lib/launch";
import { groupLessons } from "@/lib/sections";
import { bunnyEmbedUrl } from "@/lib/bunny";

const DEFAULT_COVER = "/images/v-zone-start-cover.png";

export default async function Watch({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const supabase = await createClient();
  const profile = await getProfile();

  const { data: lesson } = await supabase.from("lessons").select("*, courses(id,slug,title,published,launch_at,cover_url)").eq("id", lessonId).single();
  if (!lesson) notFound();
  const course = lesson.courses as { id: string; slug: string; title: string; launch_at: string | null; cover_url: string | null };

  const [{ data: lessons }, { data: progress }, { data: canWatch }, { data: docs }, { data: reminder }] = await Promise.all([
    supabase.from("lessons").select("id,title,position,is_preview,duration_seconds,created_at,section,section_note").eq("course_id", course.id).order("position").order("created_at"),
    profile ? supabase.from("lesson_progress").select("lesson_id,completed,last_position_seconds").eq("user_id", profile.id) : Promise.resolve({ data: [] }),
    supabase.rpc("can_watch", { p_lesson: lessonId }),
    supabase.from("documents").select("id,title,mime_type,allow_download,lesson_id").eq("course_id", course.id),
    profile ? supabase.from("reminders").select("id").eq("user_id", profile.id).eq("kind", "lesson").eq("ref_id", lessonId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const { data: enr } = profile ? await supabase.from("enrollments").select("course_id").eq("user_id", profile.id).eq("course_id", course.id) : { data: [] };
  const isAdmin = profile?.role === "admin";
  const enrolled = (enr ?? []).length > 0 || isAdmin;
  const prelaunch = isPrelaunch(course);

  const done = new Set((progress ?? []).filter((p) => p.completed).map((p) => p.lesson_id));
  const list = lessons ?? [];
  const idx = list.findIndex((l) => l.id === lessonId);

  // Which lessons actually have a video yet (ids only, never the video itself). Lessons without one never block the next.
  const { data: mediaRows } = await createAdmin().from("lesson_media").select("lesson_id").in("lesson_id", list.map((l) => l.id));
  const hasMedia = new Set((mediaRows ?? []).map((m) => m.lesson_id));
  const unlocked = (i: number) => {
    const l = list[i];
    if (isAdmin || l.is_preview) return true;
    if (prelaunch || !enrolled) return false;
    for (let j = i - 1; j >= 0; j--) if (hasMedia.has(list[j].id)) return done.has(list[j].id);
    return true;
  };
  const next = list[idx + 1];

  const media = canWatch ? (await supabase.from("lesson_media").select("vimeo_id,vimeo_hash,storage_path,bunny_video_id,bunny_library_id").eq("lesson_id", lessonId).maybeSingle()).data : null;
  const videoUrl = media?.storage_path
    ? (await createAdmin().storage.from("videos").createSignedUrl(media.storage_path, 60 * 60 * 4)).data?.signedUrl ?? null
    : null;
  const bunnyUrl = media?.bunny_video_id && media.bunny_library_id ? bunnyEmbedUrl(media.bunny_library_id, media.bunny_video_id) : null;
  const hasVideo = !!(media && (bunnyUrl || videoUrl || media.vimeo_id));
  const startAt = (progress ?? []).find((p) => p.lesson_id === lessonId)?.last_position_seconds ?? 0;
  const visibleDocs = (docs ?? []).filter((d) => !d.lesson_id || d.lesson_id === lessonId);
  const groups = groupLessons(list);
  const heroSrc = lesson.cover_url || course.cover_url || DEFAULT_COVER;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_340px]">
      <div>
        <Link href={`/programs/${course.slug}`} className="text-sm text-muted underline">← {course.title}</Link>
        <h1 className="mb-6 mt-2 text-3xl">{lesson.title}</h1>

        {canWatch ? (
          <>
            {lesson.show_cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={heroSrc} alt="" className="mb-6 aspect-video w-full rounded-xl object-cover shadow-md" />
            )}
            {hasVideo ? (
              <VideoPlayer lessonId={lessonId} bunnyUrl={bunnyUrl} videoUrl={videoUrl} vimeoId={media!.vimeo_id} vimeoHash={media!.vimeo_hash} startAt={startAt} track={!!profile}
                nextHref={next && unlocked(idx + 1) ? `/watch/${next.id}` : null} />
            ) : lesson.show_cover ? (
              <p className="text-center text-sm text-muted">The video for this lesson is being added. Check back soon.</p>
            ) : (
              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl bg-navy bg-cover bg-center shadow-md" style={{ backgroundImage: `linear-gradient(rgba(20,20,20,.35), rgba(20,20,20,.6)), url(${heroSrc})` }}>
                <span className="px-6 text-center font-serif text-xl text-white">Video coming soon</span>
              </div>
            )}
            {lesson.description && <p className="mt-6 whitespace-pre-line leading-7 text-muted">{lesson.description}</p>}
            {profile && enrolled && hasVideo && <div className="mt-6"><ReminderButton lessonId={lessonId} active={!!reminder} /></div>}
            {!enrolled && lesson.is_preview && (
              <div className="mt-8 rounded-2xl bg-sand px-6 py-8 text-center shadow-sm">
                <p className="font-serif text-2xl">Ready for the full program?</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted">The rest of {course.title} opens when you join. See what is inside and how to start.</p>
                <Link href={`/programs/${course.slug}`} className="btn-gold mt-5">Learn more</Link>
              </div>
            )}
          </>
        ) : (
          <div className="card text-center">
            {!profile ? (<><p className="mb-4">Sign in to watch this class.</p><Link className="btn" href={`/login?next=/watch/${lessonId}`}>Sign in</Link></>)
              : prelaunch ? (<><p className="mb-4">This class opens {course.launch_at ? launchDate(course.launch_at) : "soon"}. Your place is reserved and we’ll email you when full access begins.</p><Link className="btn" href={`/programs/${course.slug}`}>See the program</Link></>)
              : !enrolled ? (<><p className="mb-4">This class is part of {course.title}.</p><Link className="btn-gold" href={`/programs/${course.slug}`}>Learn more</Link></>)
              : (<p>Finish the previous class first. Classes unlock in order so you build the practice step by step.</p>)}
          </div>
        )}
        <div className="mt-10"><DocumentList docs={visibleDocs} canDownload={!!profile && enrolled} /></div>
      </div>

      <aside>
        <h3 className="mb-3 text-lg">Classes</h3>
        <div className="space-y-4">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.title && <p className="mb-1 px-1 text-xs font-semibold uppercase tracking-wider text-sage-dark">{g.title}</p>}
              <ol className="divide-y divide-line rounded-xl border border-line bg-white text-sm">
                {g.items.map(({ lesson: l, index: i }) => {
                  const ok = unlocked(i);
                  return (
                    <li key={l.id} className={`flex items-center justify-between gap-2 px-4 py-3 ${l.id === lessonId ? "bg-sand" : ""}`}>
                      {ok ? <Link href={`/watch/${l.id}`} className="hover:underline">{i + 1}. {l.title}</Link> : <span className="text-muted">🔒 {i + 1}. {l.title}</span>}
                      <span className="shrink-0 text-xs text-muted">{done.has(l.id) ? "✓" : fmtDuration(l.duration_seconds)}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
