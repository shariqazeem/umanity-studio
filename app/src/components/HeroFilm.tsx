"use client";

import { useEffect, useRef, useState } from "react";

export type Mood = "asleep" | "stare" | "sideeye" | "away";

/** The moods whose entrance is filmed (`/films/bear-<mood>-in-*.mp4`). The others open on their loop. */
const ENTRANCE: ReadonlySet<Mood> = new Set<Mood>(["stare", "asleep"]);
const SIZES = "(min-width: 980px) 640px, 100vw";

/** Set once an entrance has played on this page load: coming back to the home page opens on the loop. A reload plays it again. */
let landed = false;

/**
 * How late the arrival may start, counted from the start of the page load. After that the bear, already standing
 * there, goes straight to its loop: someone who has been looking at the bear for seconds shouldn't see it vanish.
 */
const ARRIVAL_BY_MS = 2500;

/** The bear as a still: what the first paint shows, before the day is read and before any film has loaded. */
function Still({ mood }: { mood: Mood }) {
  const src = `/films/bear-${mood}`;
  return <img src={`${src}-1080.webp`} srcSet={`${src}-720.webp 720w, ${src}-1080.webp 1080w`} sizes={SIZES} alt="" fetchPriority="high" />;
}

/**
 * Today's bear, filmed, behind the home page's first screen. The bear is there from the first paint, as a still:
 * its everyday look while the day is read, then the day's reaction. If the arrival film is ready quickly it plays
 * over the still (the bear lands on the empty set, walks to its mark, reads the words and reacts), ending on the
 * first frame of the reaction's six-second loop, which takes over unseen. It plays once per page load. Films pause
 * while they're off screen. With reduced motion or data saver on, or if a film can't play, the still stays.
 */
export function HeroFilm({ mood }: { mood: Mood | null }) {
  if (!mood)
    return (
      <div className="hero-film" aria-hidden>
        <Still mood="stare" />
      </div>
    );
  return <Film key={mood} mood={mood} />;
}

function Film({ mood }: { mood: Mood }) {
  const entrance = useRef<HTMLVideoElement>(null);
  const loop = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);
  const [arrived, setArrived] = useState(false); // the entrance is on screen
  const [looping, setLooping] = useState(false); // the loop is on screen
  const [intro, setIntro] = useState(() => ENTRANCE.has(mood) && !landed); // this load's first look at the home page
  const arrivedRef = useRef(false);

  /** The film whose turn it is: the entrance until it has played through, then the loop. */
  const current = () => (entrance.current && !entrance.current.ended ? entrance.current : loop.current);
  const play = () => {
    const v = current();
    // if a film won't play (autoplay off, low power, a failed download), the bear still has to be there;
    // a pause before playback starts is the only rejection that isn't a failure
    v?.play().catch(() => {});
  };

  // An arrival that hasn't started in time is dropped: the bear is already there, so the loop takes over.
  useEffect(() => {
    if (!intro) return;
    const t = window.setTimeout(() => {
      if (arrivedRef.current) return;
      landed = true;
      setIntro(false);
    }, Math.max(0, ARRIVAL_BY_MS - performance.now()));
    return () => window.clearTimeout(t);
  }, [intro]);
  useEffect(() => {
    if (!intro && seen.current) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro]);

  useEffect(() => {
    const box = loop.current?.parentElement;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const io = new IntersectionObserver(([e]) => {
      if (calm || save) return;
      seen.current = e.isIntersecting;
      for (const v of [entrance.current, loop.current]) if (v) v.muted = true; // as a property too: some browsers need it for autoplay
      if (seen.current) play();
      else current()?.pause();
    });
    io.observe(box);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const src = `/films/bear-${mood}`;
  return (
    <div className="hero-film" aria-hidden>
      <Still mood={mood} />
      {/* the entrance stays after it ends, holding its last frame (the loop's first) under the loop, so there's
          never a frame between the two films without the bear */}
      {intro && (
        <video
          ref={entrance}
          className={arrived ? "on" : undefined}
          muted
          playsInline
          preload="auto"
          onPlaying={() => {
            arrivedRef.current = true;
            setArrived(true);
            if (loop.current) loop.current.preload = "auto"; // have the loop ready for the hand-over
          }}
          onEnded={() => {
            landed = true;
            if (seen.current) play();
          }}
        >
          <source src={`${src}-in-1080.mp4`} type="video/mp4" />
        </video>
      )}
      {/* after an arrival the loop appears at once, on the frame the arrival ended on; alone, it fades in over the still */}
      <video
        ref={loop}
        className={(intro ? "" : "fade") + (looping ? " on" : "")}
        muted
        loop
        playsInline
        preload="none"
        onPlaying={() => setLooping(true)}
      >
        <source src={`${src}-1080.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}
