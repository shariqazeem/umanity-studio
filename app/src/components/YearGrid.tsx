"use client";

import Link from "next/link";
import { useState } from "react";
import { BEAR_COLOURS, REACTIONS, dayArt, dayStart, signedPct } from "@/lib/day";
import { BEAR, colourOf } from "@/lib/editions";

export type YearDay = { index: number; date: string; reaction: number; solChange: number; onChain: boolean };

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });

/** The year in bears: every day as a small still, by month, in a colour the reader picks. */
export function YearGrid({ days }: { days: YearDay[] }) {
  const [colour, setColour] = useState<string>("cherry");
  const c = colourOf(colour);
  const months = new Map<number, YearDay[]>();
  for (const d of days) {
    const m = new Date(dayStart(d.index)).getUTCMonth();
    months.set(m, [...(months.get(m) ?? []), d]);
  }
  return (
    <div className="year">
      <div className="row between year-bar">
        <div className="swatches" role="radiogroup" aria-label="Colour">
          {BEAR_COLOURS.map((k) => (
            <button
              key={k}
              className="swatch"
              role="radio"
              aria-checked={colour === k}
              aria-label={colourOf(k).name}
              title={colourOf(k).name}
              style={{ "--c": BEAR.find((b) => b.key === k)!.swatch } as React.CSSProperties}
              onClick={() => setColour(k)}
            />
          ))}
        </div>
        <p className="small muted">
          <i className="onchain-dot" /> written on Solana
        </p>
      </div>
      {[...months.entries()].reverse().map(([m, list]) => (
        <section key={m} className="month">
          <h2 className="h3">{MONTH.format(dayStart(list[0].index))}</h2>
          <ul className="month-grid">
            {list.map((d) => {
              const r = REACTIONS[d.reaction];
              return (
                <li key={d.index}>
                  <Link href={`/days/${d.date}`} className="cell" title={`${d.date}: ${r.name}, SOL ${signedPct(d.solChange)}`}>
                    <span className="cell-art" style={{ background: c.backdrop }}>
                      <img src={dayArt(c.key, d.reaction, 200)} alt={`${d.date}: ${r.name.toLowerCase()}`} loading="lazy" />
                    </span>
                    <span className="cell-day mono">
                      {Number(d.date.slice(8))}
                      {d.onChain && <i className="onchain-dot" />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
