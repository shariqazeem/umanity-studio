"use client";

import { useEffect, useRef, useState } from "react";

export type Mood = "asleep" | "stare" | "sideeye" | "away";

/**
 * Today's bear, filmed: a six-second loop of the reaction the day drew, behind the home page's first screen.
 * Its first frame paints at once; the film fades in once it plays, and pauses while it's off screen. With reduced
 * motion or data saver on, the film is never fetched and the still stays.
 */
export function HeroFilm({ mood }: { mood: Mood | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v || typeof IntersectionObserver === "undefined") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (calm || save) return;
    v.muted = true; // set as a property too: some browsers only allow muted autoplay when it is
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
    io.observe(v);
    return () => io.disconnect();
  }, [mood]);

  if (!mood) return <div className="hero-film" aria-hidden />;
  const src = `/films/bear-${mood}`;
  return (
    <div className={playing ? "hero-film playing" : "hero-film"} aria-hidden>
      <img
        src={`${src}-1080.webp`}
        srcSet={`${src}-720.webp 720w, ${src}-1080.webp 1080w`}
        sizes="(min-width: 980px) 640px, 100vw"
        alt=""
        fetchPriority="high"
      />
      <video ref={video} muted loop playsInline preload="none" onPlaying={() => setPlaying(true)}>
        <source src={`${src}-1080.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}
