import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { YearGrid } from "@/components/YearGrid";
import { REACTIONS, longDate } from "@/lib/day";
import { dailyState, yearView } from "@/lib/server/today";

export const metadata: Metadata = {
  title: "The year in bears · Umanity",
  description: "Every day of the year, drawn by one rule from CoinGecko's history. The bear wasn't impressed once.",
};

export default function Page() {
  return (
    <div className="page">
      <Suspense fallback={<p className="loading">Drawing the year…</p>}>
        <Year />
      </Suspense>
    </div>
  );
}

async function Year() {
  await connection();
  const year = new Date().getUTCFullYear();
  const daily = await dailyState().catch(() => null);
  const days = await yearView(year, daily?.firstDay ?? null);
  const counts = REACTIONS.map((_, i) => days.filter((d) => d.reaction === i).length);
  return (
    <>
      <header className="stack" style={{ gap: 20 }}>
        <p className="label">The year in bears · {year}</p>
        <h1 className="title">
          {days.length} days.
          <br />
          Not impressed once.
        </h1>
        <p className="lede">
          Every day of {year}, drawn by the same rule from CoinGecko&apos;s history.
          {daily ? ` From ${longDate(daily.firstDay)} on, each day is also written on Solana.` : ""}
        </p>
        <ul className="year-counts">
          {REACTIONS.map((r, i) => (
            <li key={r.key}>
              <b className="tnum">{counts[i]}</b>
              <span>{r.name}</span>
              <span className="muted">{r.rule}</span>
            </li>
          ))}
        </ul>
      </header>
      <YearGrid
        days={days.map((d) => ({ index: d.index, date: d.date, reaction: d.reaction, solChange: d.solChange, onChain: !!d.record }))}
      />
    </>
  );
}
