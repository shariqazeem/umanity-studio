import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { YearGrid } from "@/components/YearGrid";
import { REACTIONS, latestDay, longDate, mostlyOf } from "@/lib/day";
import { solNow } from "@/lib/server/now";
import { dailyState, yearView } from "@/lib/server/today";
import "./year.css";

const title = "The year in bears · Umanity";
const description = "Every day of the year as a bear, its mood set by how far SOL moved that day, from CoinGecko's history.";
const og = { url: "/api/og/year", width: 1200, height: 630 };
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, url: "/days", siteName: "Umanity", images: [og] },
  twitter: { card: "summary_large_image", title, description, images: [og.url] },
};

export default function Page() {
  return (
    <div className="page yr-page">
      <Suspense fallback={<p className="loading">Drawing the year…</p>}>
        <Year />
      </Suspense>
    </div>
  );
}

async function Year() {
  await connection();
  const year = new Date().getUTCFullYear();
  const [daily, live] = await Promise.all([dailyState().catch(() => null), solNow().catch(() => null)]);
  const days = await yearView(year, daily?.firstDay ?? null).catch(() => []);
  return (
    <>
      <YearGrid
        year={year}
        latest={latestDay()}
        live={live}
        days={days.map((d) => ({ index: d.index, date: d.date, reaction: d.reaction, solChange: d.solChange, close: d.sol.close, onChain: !!d.record }))}
      >
        <header className="yr-head">
          <p className="label">The year in bears · {year}</p>
          <h1 className="title">
            {days.length ? `${days.length} days.` : `${year}.`}
            <br />
            {mostlyOf(REACTIONS.map((_, i) => days.filter((d) => d.reaction === i).length))}
          </h1>
        </header>
      </YearGrid>
      <p className="fine yr-src">
        Every day of {year}, drawn by one rule from CoinGecko&apos;s daily SOL price: how far it moved from the day&apos;s open to its close.
        {daily ? ` From ${longDate(daily.firstDay)} on, each day is also saved on Solana.` : ""} Days run midnight to midnight, UTC.
      </p>
    </>
  );
}
