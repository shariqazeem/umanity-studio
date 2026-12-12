"use client";

import { useRef } from "react";
import { bearArt, colourOf } from "@/lib/editions";

/**
 * The piece's digital twin: the card the press prints, numbered in the margin like a limited-edition print, the number in foil.
 * It tilts under the pointer and the foil catches the light. Nothing on it mentions help: that lives in the record.
 */
export function Card({
  colour,
  number,
  of,
  edition,
  dim = false,
  tilt = true,
  priority = false,
  sizes = "(min-width: 980px) 440px, 60vw",
  note,
}: {
  colour: string;
  number: string;
  of?: string;
  edition: string;
  dim?: boolean;
  tilt?: boolean;
  priority?: boolean;
  sizes?: string;
  /** Replaces the colour name in the margin, e.g. "Test" on a test-run card, which sells no colour. */
  note?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const c = colourOf(colour);

  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || !tilt || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.classList.add("live");
    el.style.setProperty("--ry", `${(x - 0.5) * 14}deg`);
    el.style.setProperty("--rx", `${(0.5 - y) * 14}deg`);
    el.style.setProperty("--gx", `${x * 100}%`);
    el.style.setProperty("--gy", `${y * 100}%`);
    el.style.setProperty("--foil", `${x * 100}%`);
  }

  function leave() {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("live");
    for (const k of ["--rx", "--ry"]) el.style.setProperty(k, "0deg");
    el.style.setProperty("--foil", "50%");
  }

  return (
    <div className="card-wrap" onPointerMove={move} onPointerLeave={leave}>
      <div ref={ref} className={`card ${c.metal ? "gold" : ""} ${dim ? "dim" : ""}`} style={{ "--art-bg": c.backdrop } as React.CSSProperties}>
        <div className="card-face">
          <img
            src={bearArt(c.key, 600)}
            srcSet={`${bearArt(c.key, 600)} 600w, ${bearArt(c.key, 1200)} 1200w`}
            sizes={sizes}
            alt={`The unimpressed bear in ${c.name.toLowerCase()}`}
            loading={priority ? "eager" : "lazy"}
          />
          <div className="card-top">
            <span className="card-mark">Umanity</span>
            <span className="card-ed">{edition}</span>
          </div>
        </div>
        <div className="card-margin">
          <span className="card-no">
            {number}
            {of && <small>/{of}</small>}
          </span>
          <span className="card-colour">{note ?? c.name}</span>
        </div>
        <div className="card-glare" />
      </div>
    </div>
  );
}
