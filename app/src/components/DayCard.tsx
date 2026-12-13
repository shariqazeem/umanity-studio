"use client";

import { useRef } from "react";
import { REACTIONS, dayArt, shortDate, signedPct, dayStart, type CardDay } from "@/lib/day";
import { colourOf } from "@/lib/editions";
import { useCurrency, useLocale } from "@/lib/client/hooks";

const year = (index: number) => new Date(dayStart(index)).getUTCFullYear();

/** USD at the day's own rate into the reader's currency; US dollars when the rate isn't known. */
function useMoney(rates?: Record<string, number>) {
  const currency = useCurrency();
  const locale = useLocale();
  const rate = rates?.[currency];
  const code = rate ? currency : "usd";
  const k = rate ?? 1;
  return {
    price: (usd: number) =>
      new Intl.NumberFormat(locale, { style: "currency", currency: code.toUpperCase(), maximumFractionDigits: usd * k < 1000 ? 2 : 0 }).format(usd * k),
    big: (usd: number) =>
      new Intl.NumberFormat(locale, { style: "currency", currency: code.toUpperCase(), notation: "compact", maximumFractionDigits: 2 }).format(usd * k),
  };
}

/**
 * The day's card: the bear in your colour reacting to the day's market, drawn by the one rule from the record.
 * Collected cards carry your bear's number in the margin; a foil carries its own number, in foil.
 */
export function DayCard({
  day,
  colour = "cherry",
  bearNumber,
  foilNumber,
  rates,
  tilt = true,
  priority = false,
  sizes = "(min-width: 980px) 440px, 80vw",
}: {
  day: CardDay;
  colour?: string;
  bearNumber?: number;
  foilNumber?: number;
  rates?: Record<string, number>;
  tilt?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const c = colourOf(colour);
  const r = REACTIONS[day.reaction] ?? REACTIONS[1];
  const money = useMoney(rates);
  const foil = foilNumber !== undefined;

  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || !tilt || e.pointerType === "touch") return;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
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
      <div ref={ref} className={`card day-card ${foil ? "foil" : ""}`} style={{ "--art-bg": c.backdrop } as React.CSSProperties}>
        <div className="card-face">
          <img
            src={dayArt(c.key, day.reaction, 1000)}
            srcSet={`${dayArt(c.key, day.reaction, 500)} 500w, ${dayArt(c.key, day.reaction, 1000)} 1000w`}
            sizes={sizes}
            alt={`The bear in ${c.name.toLowerCase()}: ${r.name.toLowerCase()}`}
            loading={priority ? "eager" : "lazy"}
          />
          <div className="card-top">
            <span className="card-mark">Umanity</span>
            <span className="card-ed">
              {shortDate(day.index)} {year(day.index)}
            </span>
          </div>
          <dl className="card-facts">
            <div>
              <dt>SOL</dt>
              <dd>{money.price(day.solClose)}</dd>
              <dd>{signedPct(day.solChange)}</dd>
            </div>
            <div>
              <dt>Market</dt>
              <dd>{money.big(day.marketClose)}</dd>
              <dd>{signedPct(day.marketChange)}</dd>
            </div>
            <p className="card-src">Data: CoinGecko</p>
          </dl>
        </div>
        <div className="card-margin">
          <span className="card-react">{r.name}</span>
          <span className="card-colour">
            {foil ? `Foil ${String(foilNumber).padStart(2, "0")}` : bearNumber ? `No. ${String(bearNumber).padStart(4, "0")}` : c.name}
          </span>
        </div>
        <div className="card-glare" />
      </div>
    </div>
  );
}
