"use client";
import { useState } from "react";
import * as tus from "tus-js-client";
import { createVideoUpload, registerVideo } from "@/app/admin/actions";
import ImageField from "@/components/ImageField";

const MAX_SIZE = 500 * 1024 * 1024;

function storageEndpoint() {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
  return `${url.protocol}//${url.hostname.replace(".supabase.co", ".storage.supabase.co")}/storage/v1/upload/resumable`;
}

type LessonOption = { id: string; title: string; hasVideo: boolean };

export default function VideoUploader({ courseId, lessons, sections }: { courseId: string; lessons: LessonOption[]; sections: string[] }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const [formKey, setFormKey] = useState(0);
  const isNew = target === "";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("file") as File | null;
    const vimeo = String(f.get("vimeo") || "").trim();
    const bunny = String(f.get("bunny") || "").trim();
    if (!file?.size && !vimeo && !bunny) return setErr("Choose a video file or paste a Bunny or Vimeo link.");
    if (file?.size && !file.type.startsWith("video/")) return setErr("Choose a video file (MP4, WebM, or MOV).");
    if (file?.size && file.size > MAX_SIZE) return setErr("Files over 500 MB won't upload here. Put the video on Bunny Stream and paste its link instead.");
    if (isNew && !String(f.get("title") || "").trim()) return setErr("Give the new lesson a title.");

    const common = {
      lessonId: target || null, title: String(f.get("title") || file?.name || ""), description: String(f.get("description") || ""),
      section: String(f.get("section") || ""), sectionNote: String(f.get("section_note") || ""),
      isPreview: f.get("is_preview") === "on", coverUrl: String(f.get("cover_url") || ""),
    };
    setBusy(true); setErr(null); setProgress(vimeo || bunny ? null : 0);
    try {
      if (bunny || vimeo) {
        await registerVideo(courseId, { ...common, bunny, vimeo });
      } else {
        const upload = file as File;
        const { path, token } = await createVideoUpload(courseId, upload.name);
        await new Promise<void>((resolve, reject) => {
          const u = new tus.Upload(upload, {
            endpoint: storageEndpoint(), chunkSize: 6 * 1024 * 1024, uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            headers: { "x-signature": token },
            metadata: { bucketName: "videos", objectName: path, contentType: upload.type, cacheControl: "3600" },
            onError: reject,
            onProgress: (uploaded, total) => setProgress(Math.round((uploaded / total) * 100)),
            onSuccess: () => resolve(),
          });
          u.findPreviousUploads().then((previous) => {
            if (previous.length) u.resumeFromPreviousUpload(previous[0]);
            u.start();
          }).catch(reject);
        });
        await registerVideo(courseId, { ...common, path, mime: upload.type });
      }
      form.reset(); setTarget(""); setProgress(null); setFormKey((k) => k + 1);
    } catch (x) { setErr((x as Error).message || "Upload failed. Please try again."); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="card mt-4 grid gap-3">
      <h3 className="text-lg">Add or attach a video</h3>
      <div>
        <label className="label">Which lesson?</label>
        <select value={target} onChange={(e) => setTarget(e.target.value)} className="input">
          <option value="">+ New lesson</option>
          {lessons.map((l) => <option key={l.id} value={l.id}>{l.title}{l.hasVideo ? " (replace video)" : " (no video yet)"}</option>)}
        </select>
      </div>
      <div><label className="label">Bunny Stream link (best for the paid lessons)</label><input name="bunny" placeholder="https://player.mediadelivery.net/play/12345/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" className="input" /></div>
      <div><label className="label">…or a Vimeo link</label><input name="vimeo" placeholder="https://vimeo.com/123456789" className="input" /></div>
      <div><label className="label">…or a small video file (MP4, WebM or MOV; Supabase's free plan only takes files up to 50 MB)</label><input name="file" type="file" accept="video/mp4,video/webm,video/quicktime" className="input" /></div>
      {isNew && (
        <>
          <input name="title" placeholder="Lesson title" className="input" />
          <textarea name="description" rows={5} placeholder="Description shown below the video" className="input" />
          <input name="section" list="section-names" placeholder="Group (optional), e.g. Phase 1 — Foundation" className="input" />
          <datalist id="section-names">{sections.map((s) => <option key={s} value={s} />)}</datalist>
          <input name="section_note" placeholder="Short note under the group heading (optional)" className="input" />
          <ImageField key={formKey} name="cover_url" placeholder="Thumbnail picture (optional—uses the program cover by default)" />
          <label className="flex gap-2 text-sm"><input type="checkbox" name="is_preview" /> Free preview (anyone can watch)</label>
        </>
      )}
      {progress != null && <p className="text-sm text-muted">Uploading… {progress}%</p>}
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div><button className="btn" disabled={busy}>{busy ? "Working…" : isNew ? "Add video" : "Attach video"}</button></div>
    </form>
  );
}
