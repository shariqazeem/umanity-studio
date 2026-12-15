"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletButton } from "@/components/WalletButton";
import { BEAR_COLOURS, REACTIONS, dayArt, dayStart, isoDate, shortDate, viewOf } from "@/lib/day";
import { colourOf } from "@/lib/editions";
import { timeLeft } from "@/lib/format";
import { useNow } from "@/lib/client/hooks";
import { factsOfRecord, fetchBear, fetchDaily, fetchDayRecords, fetchFoilsOf, shelfDays, type BearView, type FoilView } from "@/lib/client/daily";

/** A day that has been written on Solana, so it has a place on every shelf. */
export type ShelfDay = { index: number; date: string; reaction: number };
type Read = { owner: string; bear: BearView | null; have: Set<number>; foils: Map<number, FoilView> };

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
const monthOf = (index: number) => {
  const d = new Date(dayStart(index));
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
};

/**
 * Your bear and its shelf, as an album: a place for every day written on Solana. The days your bear collected are
 * in their places in its colour, foils marked; the days it missed stay empty; today's is open until midnight UTC.
 * Without a wallet the album still shows, empty, with today's place open. `children` (your cards) show once a
 * wallet is connected.
 */
export function MyBear({ days: given, latest, children }: { days: ShelfDay[]; latest: number; children?: React.ReactNode }) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const now = useNow();

  // The written days come with the page. If they didn't (CoinGecko's history was away), read them from the chain.
  const [fetched, setFetched] = useState<ShelfDay[] | null>(null);
  useEffect(() => {
    if (given.length) return;
    let stop = false;
    (async () => {
      const daily = await fetchDaily(connection);
      if (!daily || latest < daily.firstDay) return;
      const records = await fetchDayRecords(connection, Math.max(daily.firstDay, latest - 61), latest);
      const list = [...records.values()].map((r) => viewOf(factsOfRecord(r))).sort((a, b) => a.index - b.index);
      if (!stop) setFetched(list.map((v) => ({ index: v.index, date: v.date, reaction: v.reaction })));
    })().catch(() => {});
    return () => {
      stop = true;
    };
  }, [connection, given.length, latest]);
  const days = given.length ? given : (fetched ?? []);

  const [read, setRead] = useState<Read | null>(null);
  useEffect(() => {
    if (!publicKey) return;
    let stop = false;
    const owner = publicKey.toBase58();
    (async () => {
      const [daily, bear, foils] = await Promise.all([fetchDaily(connection), fetchBear(connection, publicKey), fetchFoilsOf(connection, publicKey).catch(() => [])]);
      if (stop) return;
      setRead({
        owner,
        bear: daily ? bear : null,
        have: new Set(daily && bear ? shelfDays(bear, daily.firstDay) : []),
        foils: new Map(foils.map((f) => [f.day, f])),
      });
    })().catch(() => !stop && setRead({ owner, bear: null, have: new Set(), foils: new Map() }));
    return () => {
      stop = true;
    };
  }, [connection, publicKey]);
  const mine = publicKey && read?.owner === publicKey.toBase58() ? read : null;
  const reading = !!publicKey && !mine;
  const bear = mine?.bear ?? null;
  const c = colourOf(bear ? (BEAR_COLOURS[bear.colour] ?? "cherry") : "cherry");
  const have = mine?.have ?? new Set<number>();

  const todayOpen = days.some((d) => d.index === latest);
  const left = now && todayOpen ? timeLeft(dayStart(latest + 2) / 1000, now / 1000) : "";
  const closed = now > 0 && now >= dayStart(latest + 2);

  // The run: days in a row up to the newest one. Today's doesn't break it while it's still open.
  let run = 0;
  for (let i = have.has(latest) ? latest : latest - 1; have.has(i); i--) run++;

  // The album, newest month first; the running month shows its days still to come.
  const months = new Map<number, ShelfDay[]>();
  for (const d of days) months.set(monthOf(d.index), [...(months.get(monthOf(d.index)) ?? []), d]);
  const pages = [...months.entries()].sort((a, b) => b[0] - a[0]);

  return (
    <>
      {!publicKey ? (
        <header className="stack shelf-head">
          <p className="label">Your shelf</p>
          <h1 className="title">A shelf fills one day at a time.</h1>
          <p className="lede">Each day&apos;s card can be collected for 24 hours, free. Miss it and its place stays empty.</p>
          <div className="row shelf-actions">
            <WalletButton label="Connect to see yours" />
            {todayOpen && (
              <Link className="btn ghost" href="/">
                Collect today&apos;s card <span className="arrow">→</span>
              </Link>
            )}
          </div>
        </header>
      ) : reading ? (
        <header className="stack shelf-head">
          <p className="label">Your shelf</p>
          <p className="lede muted">Reading your shelf from Solana…</p>
        </header>
      ) : !bear ? (
        <header className="stack shelf-head">
          <p className="label">Your shelf</p>
          <h1 className="title">No bear in this wallet yet.</h1>
          <p className="lede">Your bear comes with the first card you collect: numbered, in the colour you pick, free.</p>
          <div className="row shelf-actions">
            <Link className="btn" href="/">
              Get your bear on today&apos;s card <span className="arrow">→</span>
            </Link>
          </div>
        </header>
      ) : (
        <header className="mybear-head shelf-bear">
          <span className="mybear-art" style={{ background: c.backdrop }}>
            <img src={dayArt(c.key, 1, 500)} alt={`Your bear, in ${c.name.toLowerCase()}`} />
          </span>
          <div className="stack" style={{ gap: 10 }}>
            <p className="label">Your bear · {c.name}</p>
            <h1 className="next-no">No. {String(bear.number).padStart(4, "0")}</h1>
            <ul className="shelf-stats">
              <li>
                <b className="tnum">{bear.collected}</b> {bear.collected === 1 ? "day" : "days"} of {days.length || bear.collected}
              </li>
              {run > 1 && (
                <li>
                  <b className="tnum">{run}</b> in a row
                </li>
              )}
              <li>
                <b className="tnum">{bear.foils}</b> {bear.foils === 1 ? "foil" : "foils"}
              </li>
            </ul>
            {todayOpen && !closed && !have.has(latest) && (
              <div className="row">
                <Link className="btn" href="/">
                  Collect today&apos;s card <span className="arrow">→</span>
                </Link>
              </div>
            )}
          </div>
        </header>
      )}

      {pages.map(([m, list]) => {
        const first = list[0].index;
        const at = new Date(dayStart(first));
        const start = Math.floor(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1) / 86_400_000);
        const length = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate();
        const running = m === monthOf(latest + 1);
        const byIndex = new Map(list.map((d) => [d.index, d]));
        const got = list.filter((d) => have.has(d.index)).length;
        // from the first written day of the month; the running month goes on to its last day
        const slots = Array.from({ length: (running ? start + length - 1 : list[list.length - 1].index) - first + 1 }, (_, k) => first + k);
        return (
          <section key={m} className="album">
            <div className="album-head">
              <h2 className="h3">{MONTH.format(at)}</h2>
              <p className="mono small muted">
                {bear ? `${got} of ${list.length}` : `${list.length} ${list.length === 1 ? "day" : "days"} so far`}
              </p>
            </div>
            <ul className="album-grid">
              {slots.map((i) => {
                const d = byIndex.get(i);
                const day = Number(isoDate(i).slice(8));
                if (!d)
                  return (
                    <li key={i} className="slot-day later" aria-label={`${shortDate(i)}: not yet`}>
                      <span className="slot-art" />
                      <span className="slot-cap mono">{day}</span>
                    </li>
                  );
                const r = REACTIONS[d.reaction];
                if (have.has(i)) {
                  const f = mine?.foils.get(i);
                  return (
                    <li key={i}>
                      <Link href={`/days/${d.date}?b=${mine!.owner}`} className={`slot-day have ${f ? "foil" : ""}`} aria-label={`${shortDate(i)}: ${r.name}${f ? `, foil ${f.number}` : ""}`}>
                        <span className="slot-art" style={{ background: c.backdrop }}>
                          <img src={dayArt(c.key, d.reaction, 200)} srcSet={`${dayArt(c.key, d.reaction, 200)} 200w, ${dayArt(c.key, d.reaction, 500)} 500w`} sizes="120px" alt="" loading="lazy" />
                        </span>
                        <span className="slot-cap mono">
                          {day}
                          {f && <b>Foil {String(f.number).padStart(2, "0")}</b>}
                        </span>
                      </Link>
                    </li>
                  );
                }
                if (i === latest && !closed)
                  return (
                    <li key={i}>
                      <Link href="/" className="slot-day open" aria-label={`${shortDate(i)}: open to collect${left ? ` for ${left}` : ""}`}>
                        <span className="slot-art" style={{ background: c.backdrop }}>
                          <img src={dayArt(c.key, d.reaction, 200)} srcSet={`${dayArt(c.key, d.reaction, 200)} 200w, ${dayArt(c.key, d.reaction, 500)} 500w`} sizes="120px" alt="" />
                        </span>
                        <span className="slot-cap mono">
                          {day}
                          <b>Collect</b>
                        </span>
                      </Link>
                    </li>
                  );
                return (
                  <li key={i}>
                    <Link href={`/days/${d.date}`} className="slot-day missed" aria-label={`${shortDate(i)}: ${r.name}, not on this shelf`}>
                      <span className="slot-art">
                        <img src={dayArt(c.key, d.reaction, 200)} alt="" loading="lazy" />
                      </span>
                      <span className="slot-cap mono">{day}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {days.length > 0 && (
        <p className="fine album-key">
          <span>
            <i className="k open" /> open now{left ? `, for ${left}` : ""}
          </span>
          <span>
            <i className="k missed" /> {bear ? "missed" : "closed"}
          </span>
          <span>
            <i className="k later" /> still to come
          </span>
        </p>
      )}

      {publicKey && children}
    </>
  );
}
