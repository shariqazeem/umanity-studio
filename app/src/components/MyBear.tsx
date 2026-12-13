"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { BEAR_COLOURS, REACTIONS, cardDayOf, dayArt, isoDate, latestDay, shortDate, viewOf, type CardDay } from "@/lib/day";
import { colourOf } from "@/lib/editions";
import {
  factsOfRecord,
  fetchBear,
  fetchDaily,
  fetchDayRecords,
  fetchFoilsOf,
  recordOf,
  shelfDays,
  type BearView,
  type FoilView,
} from "@/lib/client/daily";

type Shelf = { bear: BearView; days: CardDay[]; foils: Map<number, FoilView>; firstDay: number };

/** Your bear and its shelf: every day it collected, newest first, foils marked. Read from the chain. */
export function MyBear() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [read, setRead] = useState<{ owner: string; shelf: Shelf | null } | null>(null);
  const shelf = publicKey && read?.owner === publicKey.toBase58() ? read.shelf : undefined;
  const setShelf = (s: Shelf | null) => publicKey && setRead({ owner: publicKey.toBase58(), shelf: s });

  useEffect(() => {
    if (!publicKey) return;
    (async () => {
      const [daily, bear, foils] = await Promise.all([
        fetchDaily(connection),
        fetchBear(connection, publicKey),
        fetchFoilsOf(connection, publicKey).catch(() => []),
      ]);
      if (!daily || !bear) return setShelf(null);
      const indexes = shelfDays(bear, daily.firstDay);
      const records = indexes.length ? await fetchDayRecords(connection, indexes[0], indexes[indexes.length - 1]) : new Map();
      const days = indexes
        .map((i) => records.get(i))
        .filter((r): r is NonNullable<typeof r> => !!r)
        .map((r) => cardDayOf(viewOf(factsOfRecord(r), recordOf(r))))
        .reverse();
      setShelf({ bear, days, foils: new Map(foils.map((f) => [f.day, f])), firstDay: daily.firstDay });
    })().catch(() => setShelf(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection, publicKey]);

  if (!publicKey || shelf === undefined) return null;
  if (shelf === null)
    return (
      <section className="mybear empty">
        <p className="lede">No bear in this wallet yet.</p>
        <Link className="btn" href="/">
          Get your bear on today&apos;s card <span className="arrow">→</span>
        </Link>
      </section>
    );

  const { bear, days, foils } = shelf;
  const c = colourOf(BEAR_COLOURS[bear.colour]);
  const missedToday = days[0]?.index !== latestDay();
  return (
    <section className="mybear">
      <div className="mybear-head">
        <span className="mybear-art" style={{ background: c.backdrop }}>
          <img src={dayArt(c.key, 1, 500)} alt={`Your bear, in ${c.name.toLowerCase()}`} />
        </span>
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Your bear</p>
          <p className="next-no">
            No. {String(bear.number).padStart(4, "0")}
          </p>
          <p className="small ink2">
            {c.name} · {bear.collected} {bear.collected === 1 ? "day" : "days"} collected · {bear.foils} {bear.foils === 1 ? "foil" : "foils"}
          </p>
          {missedToday && (
            <Link className="small" href="/">
              Today&apos;s card is still open <span className="arrow">→</span>
            </Link>
          )}
        </div>
      </div>
      <ul className="shelf">
        {days.map((d) => {
          const f = foils.get(d.index);
          return (
            <li key={d.index}>
              <Link href={`/days/${isoDate(d.index)}?b=${publicKey.toBase58()}`} className={`shelf-day ${f ? "foil" : ""}`}>
                <span className="cell-art" style={{ background: c.backdrop }}>
                  <img src={dayArt(c.key, d.reaction, 500)} alt="" loading="lazy" />
                </span>
                <span className="tile-meta">
                  <span>{shortDate(d.index)}</span>
                  <span className="muted">{f ? `Foil ${String(f.number).padStart(2, "0")}` : REACTIONS[d.reaction].name}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
