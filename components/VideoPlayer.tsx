"use client";
import Player from "@vimeo/player";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type Props = { lessonId: string; bunnyUrl?: string | null; vimeoId?: string | null; vimeoHash?: string | null; videoUrl?: string | null; startAt: number; track: boolean; nextHref?: string | null };

// Plays the Vimeo video and reports watch time every 15s (while actually playing) so the
// instructor can see view counts and durations, and so the next lesson unlocks at 90%.
export default function VideoPlayer(props: Props) {
  if (props.bunnyUrl) return <BunnyVideoPlayer {...props} bunnyUrl={props.bunnyUrl} />;
  if (props.videoUrl) return <StorageVideoPlayer {...props} videoUrl={props.videoUrl} />;
  if (!props.vimeoId) return null;
  return <VimeoVideoPlayer {...props} vimeoId={props.vimeoId} />;
}

function VimeoVideoPlayer({ lessonId, vimeoId, vimeoHash = null, startAt, track, nextHref }: Props & { vimeoId: string }) {
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!box.current) return;
    const sessionId = crypto.randomUUID();
    const player = new Player(box.current, {
      url: vimeoHash ? `https://vimeo.com/${vimeoId}/${vimeoHash}` : `https://vimeo.com/${vimeoId}`,
      responsive: true, dnt: true,
    });
    let pending = 0, lastT = -1, position = 0, duration = 0, completedSent = false;

    const flush = (keepalive = false) => {
      if (!track || (pending < 1 && position === 0)) return;
      const body = JSON.stringify({ lessonId, sessionId, seconds: Math.round(pending), position, duration });
      pending = 0;
      fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive })
        .then((r) => r.json()).then((j) => { if (j.completed && !completedSent) { completedSent = true; router.refresh(); } }).catch(() => {});
    };

    player.ready().then(() => { if (startAt > 5) player.setCurrentTime(startAt).catch(() => {}); });
    player.on("timeupdate", (d) => {
      position = d.seconds; duration = d.duration;
      if (lastT >= 0 && d.seconds > lastT && d.seconds - lastT < 2) pending += d.seconds - lastT; // ignore seeks
      lastT = d.seconds;
    });
    player.on("seeked", (d) => { lastT = d.seconds; });
    player.on("pause", () => flush());
    player.on("ended", () => flush());
    const timer = setInterval(() => { if (pending >= 15) flush(); }, 5000);
    const onHide = () => flush(true);
    window.addEventListener("pagehide", onHide);
    return () => { clearInterval(timer); window.removeEventListener("pagehide", onHide); flush(true); player.destroy().catch(() => {}); };
  }, [lessonId, vimeoId, vimeoHash, startAt, track, router]);

  return (
    <div>
      <div ref={box} className="aspect-video w-full overflow-hidden rounded-xl bg-black" />
      {nextHref && <a href={nextHref} className="mt-3 inline-block text-sm underline">Next lesson →</a>}
    </div>
  );
}

function StorageVideoPlayer({ lessonId, videoUrl, startAt, track, nextHref }: Props & { videoUrl: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const sessionId = crypto.randomUUID();
    let pending = 0, lastT = -1, completedSent = false;
    const flush = (keepalive = false) => {
      if (!track || (pending < 1 && el.currentTime === 0)) return;
      const body = JSON.stringify({ lessonId, sessionId, seconds: Math.round(pending), position: el.currentTime, duration: el.duration });
      pending = 0;
      fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive })
        .then((r) => r.json()).then((j) => { if (j.completed && !completedSent) { completedSent = true; router.refresh(); } }).catch(() => {});
    };
    const onLoaded = () => { if (startAt > 5) el.currentTime = startAt; };
    const onTime = () => {
      if (lastT >= 0 && el.currentTime > lastT && el.currentTime - lastT < 2) pending += el.currentTime - lastT;
      lastT = el.currentTime;
    };
    const onSeek = () => { lastT = el.currentTime; };
    const onPause = () => flush();
    const timer = setInterval(() => { if (pending >= 15) flush(); }, 5000);
    const onHide = () => flush(true);
    el.addEventListener("loadedmetadata", onLoaded); el.addEventListener("timeupdate", onTime); el.addEventListener("seeked", onSeek);
    el.addEventListener("pause", onPause); el.addEventListener("ended", onPause); window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(timer); window.removeEventListener("pagehide", onHide);
      el.removeEventListener("loadedmetadata", onLoaded); el.removeEventListener("timeupdate", onTime); el.removeEventListener("seeked", onSeek);
      el.removeEventListener("pause", onPause); el.removeEventListener("ended", onPause); flush(true);
    };
  }, [lessonId, startAt, track, router]);

  return <div><video ref={video} src={videoUrl} controls playsInline className="aspect-video w-full rounded-xl bg-black" />{nextHref && <a href={nextHref} className="mt-3 inline-block text-sm underline">Next lesson →</a>}</div>;
}

// Bunny Stream plays inside an iframe; its Player.js script lets us read the playback position the same way as for Vimeo.
type PlayerJs = { on(event: string, cb: (data?: { seconds: number; duration: number }) => void): void; setCurrentTime(seconds: number): void };
declare global { interface Window { playerjs?: { Player: new (el: HTMLIFrameElement) => PlayerJs } } }

let playerJsLoading: Promise<void> | null = null;
function loadPlayerJs(): Promise<void> {
  if (window.playerjs) return Promise.resolve();
  if (!playerJsLoading) {
    playerJsLoading = new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js";
      s.async = true; s.onload = () => resolve(); s.onerror = () => { playerJsLoading = null; reject(new Error("player.js failed to load")); };
      document.head.appendChild(s);
    });
  }
  return playerJsLoading;
}

function BunnyVideoPlayer({ lessonId, bunnyUrl, startAt, track, nextHref }: Props & { bunnyUrl: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    const sessionId = crypto.randomUUID();
    let pending = 0, lastT = -1, position = 0, duration = 0, completedSent = false;

    const flush = (keepalive = false) => {
      if (!track || (pending < 1 && position === 0)) return;
      const body = JSON.stringify({ lessonId, sessionId, seconds: Math.round(pending), position, duration });
      pending = 0;
      fetch("/api/progress", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive })
        .then((r) => r.json()).then((j) => { if (j.completed && !completedSent) { completedSent = true; router.refresh(); } }).catch(() => {});
    };

    loadPlayerJs().then(() => {
      if (cancelled || !frame.current || !window.playerjs) return;
      const player = new window.playerjs.Player(frame.current);
      player.on("ready", () => {
        if (startAt > 5) player.setCurrentTime(startAt);
        player.on("timeupdate", (d) => {
          if (!d) return;
          position = d.seconds; duration = d.duration;
          if (lastT >= 0 && d.seconds > lastT && d.seconds - lastT < 2) pending += d.seconds - lastT; // ignore seeks
          lastT = d.seconds;
        });
        player.on("seeked", (d) => { if (d) lastT = d.seconds; });
        player.on("pause", () => flush());
        player.on("ended", () => flush());
      });
    }).catch(() => {});

    const timer = setInterval(() => { if (pending >= 15) flush(); }, 5000);
    const onHide = () => flush(true);
    window.addEventListener("pagehide", onHide);
    return () => { cancelled = true; clearInterval(timer); window.removeEventListener("pagehide", onHide); flush(true); };
  }, [lessonId, bunnyUrl, startAt, track, router]);

  return (
    <div>
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe ref={frame} src={bunnyUrl} title="Lesson video" className="h-full w-full border-0"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      </div>
      {nextHref && <a href={nextHref} className="mt-3 inline-block text-sm underline">Next lesson →</a>}
    </div>
  );
}
