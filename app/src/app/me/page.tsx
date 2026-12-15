import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { MyBear } from "@/components/MyBear";
import { MyReceipts } from "@/components/MyReceipts";
import { latestDay } from "@/lib/day";
import { dailyState, yearView } from "@/lib/server/today";
import "./shelf.css";

export const metadata: Metadata = {
  title: "Your shelf · Umanity",
  description: "A place for every day written on Solana. The ones your bear collected are in theirs.",
};

export default function Page() {
  return (
    <div className="page shelf-page">
      <Suspense fallback={<p className="loading">Reading the shelf…</p>}>
        <Shelf />
      </Suspense>
    </div>
  );
}

/** The days written on Solana come from the same cached year the year page draws; the wallet's own bear is read in the browser. */
async function Shelf() {
  await connection();
  const latest = latestDay();
  const daily = await dailyState().catch(() => null);
  const days = daily ? await yearView(new Date().getUTCFullYear(), daily.firstDay).catch(() => []) : [];
  return (
    <MyBear latest={latest} days={days.filter((d) => d.record).map((d) => ({ index: d.index, date: d.date, reaction: d.reaction }))}>
      <section className="stack shelf-cards" style={{ gap: 24 }}>
        <p className="label">Your cards</p>
        <MyReceipts />
      </section>
    </MyBear>
  );
}
