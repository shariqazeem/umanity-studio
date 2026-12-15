"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { DayTile } from "@/components/DayTile";
import { SendDay } from "@/components/SendDay";
import { fetchBear, fetchDaily, shelfDays } from "@/lib/client/daily";
import { useNow } from "@/lib/client/hooks";
import { BEAR_COLOURS, REACTIONS, dayArt, dayStart, isoDate, micro, reactionFor, shortDate, signedPct, weekdayOf } from "@/lib/day";
import { BEAR, colourOf } from "@/lib/editions";
import { timeLeft } from "@/lib/format";

export type YearDay = { index: number; date: string; reaction: number; solChange: number; close: number; onChain: boolean };
export type SolNow = { price: number; at: number };

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** The rule, short enough to sit under a number. */
const SHORT_RULE = ["under 2%", "2 to 5%", "5 to 10%", "10% or more"];
/** What the bear is doing while a day is still running. */
const SO_FAR = ["It's asleep", "It isn't looking up", "It's giving a side-eye", "It has turned away"];
/** The days of one reaction, as a heading. */
const THE_DAYS = [
  (n: number) => `The ${n} days it slept through`,
  (n: number) => `The ${n} days it didn't look up`,
  (n: number) => `The ${n} days it gave a side-eye`,
  (n: number) => `The ${n} days it turned away`,
];
const TICKS = [1, 5, 10, 15, 20, 25, 30];
const CAP = 24;

/**
 * The year in bears: every day of the year as one small square, the darker the further SOL moved, and one bear
 * beside them reacting to the day in hand. Tap, drag or use the arrow keys to move through the year.
 */
export function YearGrid({
  year,
  days,
  latest,
  live: firstLive,
  children,
}: {
  year: number;
  days: YearDay[];
  latest: number;
  live: SolNow | null;
  /** The page's heading; today so far sits beside it. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const now = useNow();
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const byIndex = useMemo(() => new Map(days.map((d) => [d.index, d])), [days]);
  const last = days[days.length - 1];
  const today = latest + 1;
  const firstOfYear = Math.floor(Date.UTC(year, 0, 1) / 86_400_000);
  const todayInYear = new Date(dayStart(today)).getUTCFullYear() === year;

  // ---- today so far: SOL now against the last close, refreshed once a minute while the page is in view
  const [live, setLive] = useState<SolNow | null>(firstLive);
  useEffect(() => {
    let stop = false;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/now")
        .then((r) => (r.ok ? r.json() : null))
        .then((j: SolNow | null) => {
          if (!stop && j && typeof j.price === "number") setLive(j);
        })
        .catch(() => {});
    };
    const t = setInterval(read, 60_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);
  const open = byIndex.get(latest)?.close;
  const soFar = useMemo(() => {
    if (!live || !open || !todayInYear) return null;
    return { change: ((live.price - open) / open) * 100, reaction: reactionFor(micro(open), micro(live.price)), at: live.at };
  }, [live, open, todayInYear]);
  const settles = now ? timeLeft(dayStart(today + 1) / 1000, now / 1000) : "";
  const dayOver = now > 0 && now >= dayStart(today + 1);

  // ---- the reader's own bear, if a wallet is connected: its colour, and the days on its shelf
  const [mine, setMine] = useState<{ owner: string; colour: string; days: Set<number> } | null>(null);
  useEffect(() => {
    if (!publicKey) return;
    let stop = false;
    (async () => {
      const [daily, bear] = await Promise.all([fetchDaily(connection), fetchBear(connection, publicKey)]);
      if (stop || !daily || !bear) return;
      setMine({ owner: publicKey.toBase58(), colour: BEAR_COLOURS[bear.colour] ?? "cherry", days: new Set(shelfDays(bear, daily.firstDay)) });
    })().catch(() => {});
    return () => {
      stop = true;
    };
  }, [connection, publicKey]);
  const shelf = publicKey && mine?.owner === publicKey.toBase58() ? mine : null;

  const [chosen, setColour] = useState<string | null>(null);
  const colour = chosen ?? shelf?.colour ?? "cherry";
  const c = colourOf(colour);

  const [picked, setPicked] = useState<number>(last?.index ?? latest);
  const [peek, setPeek] = useState<number | null>(null);
  const [filter, setFilter] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const dragging = useRef(false);

  const canPick = (i: number) => byIndex.has(i) || (i === today && !!soFar);
  const shownIndex = peek !== null && canPick(peek) ? peek : picked;
  const isToday = shownIndex === today && !!soFar;
  const shown = byIndex.get(shownIndex);
  const reaction = isToday ? soFar!.reaction : (shown?.reaction ?? 0);
  const r = REACTIONS[reaction];

  // a day on the reader's shelf opens, and is sent, as their own card: their colour and their bear's number
  const mineQuery = shelf?.days.has(shownIndex) ? `?b=${shelf.owner}` : "";

  const counts = REACTIONS.map((_, i) => days.filter((d) => d.reaction === i).length);

  // ---- the days worth opening, or the days of the reaction picked
  const records = useMemo(() => {
    if (!days.length) return [];
    const out: { day: YearDay; label: string; when?: string }[] = [];
    const add = (day: YearDay | undefined, label: string, when?: string) => {
      if (day && !out.some((o) => o.day.index === day.index)) out.push({ day, label, when });
    };
    add(days.reduce((a, b) => (b.solChange < a.solChange ? b : a)), "Biggest fall");
    add(days.reduce((a, b) => (b.solChange > a.solChange ? b : a)), "Biggest rise");
    let best: YearDay[] = [];
    let run: YearDay[] = [];
    for (const d of days) {
      run = d.reaction === 0 && run.length && run[run.length - 1].index === d.index - 1 ? [...run, d] : d.reaction === 0 ? [d] : [];
      if (run.length > best.length) best = run;
    }
    if (best.length > 1) add(best[best.length - 1], `Longest sleep, ${best.length} days`, `${shortDate(best[0].index)} to ${shortDate(best[best.length - 1].index)}`);
    add(days.reduce((a, b) => (Math.abs(b.solChange) < Math.abs(a.solChange) ? b : a)), "Quietest day");
    add(days.find((d) => d.onChain), "First on Solana");
    return out;
  }, [days, last]);
  const filtered = useMemo(() => {
    if (filter === null) return [];
    const list = days.filter((d) => d.reaction === filter);
    return list.sort((a, b) => (filter === 0 ? Math.abs(a.solChange) - Math.abs(b.solChange) : Math.abs(b.solChange) - Math.abs(a.solChange)));
  }, [days, filter]);

  // ---- moving through the year
  const cellAt = (e: React.PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-i]");
    const i = el ? Number(el.getAttribute("data-i")) : NaN;
    return Number.isFinite(i) && canPick(i) ? i : null;
  };
  const maxPick = soFar ? today : (last?.index ?? latest);
  const minPick = days[0]?.index ?? latest;
  const step = (from: number, by: number) => {
    let i = from + by;
    while (i >= minPick && i <= maxPick && !canPick(i)) i += Math.sign(by);
    return i >= minPick && i <= maxPick ? i : from;
  };
  const monthStep = (from: number, by: number) => {
    const d = new Date(dayStart(from));
    const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, 1));
    const len = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    const i = Math.floor(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), len)) / 86_400_000);
    return canPick(i) ? i : from;
  };
  function key(e: React.KeyboardEvent) {
    const moves: Record<string, () => number> = {
      ArrowLeft: () => step(picked, -1),
      ArrowRight: () => step(picked, 1),
      ArrowUp: () => monthStep(picked, -1),
      ArrowDown: () => monthStep(picked, 1),
      Home: () => minPick,
      End: () => maxPick,
    };
    if (moves[e.key]) {
      e.preventDefault();
      setPeek(null);
      setPicked(moves[e.key]());
    } else if (e.key === "Enter" && byIndex.has(picked)) router.push(`/days/${isoDate(picked)}`);
  }

  const months = Array.from({ length: 12 }, (_, m) => {
    const len = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const first = Math.floor(Date.UTC(year, m, 1) / 86_400_000);
    return { m, name: MONTH.format(Date.UTC(year, m, 1)), cells: Array.from({ length: len }, (_, k) => first + k) };
  });
  const daysLeft = Math.max(0, Math.floor(Date.UTC(year + 1, 0, 1) / 86_400_000) - today - 1);

  if (!days.length)
    return (
      <div className="yr">
        {children}
        <p className="lede">CoinGecko&apos;s history isn&apos;t answering right now. The year will be back in a minute.</p>
      </div>
    );

  return (
    <div className="yr">
      <div className="yr-top">
        {children}
      {soFar && !dayOver && (
          <button type="button" className="yr-live" onClick={() => { setPeek(null); setPicked(today); }} aria-label="Show today so far">
            <span className="chip">
              <i className="dot live" />
              Today so far
            </span>
            <span className="mono yr-live-move">SOL {signedPct(soFar.change)}</span>
            <span className="yr-live-mood">{SO_FAR[soFar.reaction]}.</span>
            <span className="muted yr-live-when">{settles ? `Settles in ${settles}` : "Settles at 00:00 UTC"}</span>
          </button>
        )}
      </div>

      <div className="yr-stage">
        {/* the day in hand */}
        <section className="yr-view" aria-live="polite" aria-atomic="true">
          <div className="yr-art" style={{ background: c.backdrop }}>
            {REACTIONS.map((x, i) => (
              <img
                key={x.key}
                className={i === reaction ? "on" : ""}
                src={dayArt(c.key, i, 500)}
                srcSet={`${dayArt(c.key, i, 500)} 500w, ${dayArt(c.key, i, 1000)} 1000w`}
                sizes="(min-width: 900px) 400px, 150px"
                alt={i === reaction ? `The bear, ${x.name.toLowerCase()}` : ""}
              />
            ))}
          </div>
          <div className="yr-meta">
            <p className="label">
              {isToday ? "Today" : weekdayOf(shownIndex)} · {DAY_MONTH.format(dayStart(shownIndex))}
            </p>
            <p className="yr-name">{isToday ? `${r.name}, so far.` : `${r.name}.`}</p>
            <p className="yr-move">
              <span className="mono">SOL {signedPct(isToday ? soFar!.change : (shown?.solChange ?? 0))}</span>
              <span className="muted">
                {isToday
                  ? `since 00:00 UTC, by CoinGecko at ${CLOCK.format(soFar!.at * 1000)}`
                  : shelf?.days.has(shownIndex)
                    ? "on your shelf"
                    : shownIndex === latest && settles
                      ? `open to collect for ${settles}`
                      : shown?.onChain
                        ? "written on Solana"
                        : "open to close"}
              </span>
            </p>
          </div>
          <div className="yr-actions">
            {isToday ? (
              <Link className="btn" href="/">
                Collect yesterday&apos;s card <span className="arrow">→</span>
              </Link>
            ) : shownIndex === latest && !shelf?.days.has(shownIndex) ? (
              <>
                <Link className="btn" href="/">
                  Collect it <span className="arrow">→</span>
                </Link>
                <Link className="btn ghost" href={`/days/${isoDate(shownIndex)}`}>
                  Its record
                </Link>
              </>
            ) : (
              <>
                <Link className="btn" href={`/days/${isoDate(shownIndex)}${mineQuery}`}>
                  Open the day <span className="arrow">→</span>
                </Link>
                <SendDay
                  path={`/days/${isoDate(shownIndex)}${mineQuery}`}
                  text={`${DAY_MONTH.format(dayStart(shownIndex))} ${year}: SOL ${signedPct(shown?.solChange ?? 0)}. The bear: ${r.name.toLowerCase()}.`}
                />
              </>
            )}
            <span className="yr-steps">
              <button type="button" aria-label="The day before" disabled={step(shownIndex, -1) === shownIndex} onClick={() => { setPeek(null); setPicked(step(shownIndex, -1)); }}>
                ←
              </button>
              <button type="button" aria-label="The day after" disabled={step(shownIndex, 1) === shownIndex} onClick={() => { setPeek(null); setPicked(step(shownIndex, 1)); }}>
                →
              </button>
            </span>
          </div>
        </section>

        {/* the year */}
        <section className="yr-side">
          <ul className="yr-counts">
            {REACTIONS.map((x, i) => (
              <li key={x.key}>
                <button
                  type="button"
                  aria-pressed={filter === i}
                  className={filter !== null && filter !== i ? "off" : ""}
                  onClick={() => { setFilter(filter === i ? null : i); setAll(false); }}
                >
                  <b className="tnum">{counts[i]}</b>
                  <span className="yr-count-name">
                    <i className={`yr-key r${i}`} />
                    {x.name}
                  </span>
                  <span className="muted">{SHORT_RULE[i]}</span>
                </button>
              </li>
            ))}
          </ul>

          <div
            className={`yr-grid ${filter !== null ? "filtered" : ""}`}
            role="group"
            tabIndex={0}
            aria-label={`The days of ${year}. Arrow keys move through them; Enter opens the day.`}
            onKeyDown={key}
            onPointerDown={(e) => {
              const i = cellAt(e);
              if (i === null) return;
              dragging.current = true;
              setPeek(null);
              setPicked(i);
            }}
            onPointerMove={(e) => {
              if (dragging.current) {
                const i = cellAt(e);
                if (i !== null && i !== picked) setPicked(i);
              } else if (e.pointerType === "mouse") {
                const i = cellAt(e);
                if (i !== peek) setPeek(i);
              }
            }}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
            onPointerLeave={() => {
              dragging.current = false;
              setPeek(null);
            }}
            onDoubleClick={() => byIndex.has(picked) && router.push(`/days/${isoDate(picked)}`)}
          >
            <div className="yr-row yr-ticks" aria-hidden>
              <span className="yr-m" />
              <div className="yr-cells">
                {TICKS.map((t) => (
                  <span key={t} style={{ gridColumn: t }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
            {months.map(({ m, name, cells }) => (
              <div className="yr-row" key={m}>
                <span className="yr-m">{name}</span>
                <div className="yr-cells">
                  {cells.map((i) => {
                    const d = byIndex.get(i);
                    const cls = d
                      ? `r${d.reaction}${d.onChain ? " chain" : ""}${filter === null ? "" : filter === d.reaction ? " hit" : " dim"}`
                      : i === today && soFar
                        ? "now"
                        : i >= firstOfYear && i < today
                          ? "gap"
                          : "later";
                    return (
                      <span
                        key={i}
                        data-i={canPick(i) ? i : undefined}
                        className={`yr-c ${cls}${i === shownIndex ? " sel" : ""}${i === picked && i !== shownIndex ? " pin" : ""}`}
                      >
                        {shelf?.days.has(i) && <i className="yr-mine" />}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="yr-foot">
            <label className="yr-find">
              <span>Find a day</span>
              <input
                type="date"
                min={days[0].date}
                max={last.date}
                value={byIndex.get(picked)?.date ?? last.date}
                onChange={(e) => {
                  const hit = days.find((d) => d.date === e.target.value);
                  if (hit) {
                    setPeek(null);
                    setPicked(hit.index);
                  }
                }}
              />
            </label>
            <div className="swatches" role="radiogroup" aria-label="The bear's colour">
              {BEAR_COLOURS.map((k) => (
                <button
                  key={k}
                  type="button"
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
          </div>
          <p className="fine yr-legend">
            <span>
              <i className="yr-key r0" />
              <i className="yr-key r1" />
              <i className="yr-key r2" />
              <i className="yr-key r3" /> the darker, the further SOL moved
            </span>
            <span>
              <i className="yr-key chain" /> written on Solana
            </span>
            {shelf && (
              <span>
                <i className="yr-key r2 has-mine">
                  <i className="yr-mine" />
                </i>{" "}
                on your shelf
              </span>
            )}
            {todayInYear && daysLeft > 0 && (
              <span>
                <i className="yr-key later" /> {daysLeft} {daysLeft === 1 ? "day" : "days"} of {year} still to come
              </span>
            )}
          </p>
        </section>
      </div>

      <section className="yr-days">
        <div className="yr-days-head">
          <h2 className="h3">{filter === null ? "Worth opening" : THE_DAYS[filter](filtered.length)}</h2>
          {filter !== null && (
            <button type="button" className="yr-clear small" onClick={() => setFilter(null)}>
              The whole year
            </button>
          )}
        </div>
        {filter === null ? (
          <ul className="yr-tiles">
            {records.map(({ day, label, when }, k) => (
              <li key={day.index} onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(day.index)} onPointerLeave={() => setPeek(null)}>
                {/* one of each colour, starting from the one picked: the family, not five of the same bear */}
                <DayTile day={day} colour={BEAR_COLOURS[(BEAR_COLOURS.indexOf(c.key as (typeof BEAR_COLOURS)[number]) + k) % BEAR_COLOURS.length]} label={label} when={when} />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="yr-list">
            {(all ? filtered : filtered.slice(0, CAP)).map((day) => (
              <li key={day.index}>
                <Link
                  href={`/days/${day.date}`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(day.index)}
                  onPointerLeave={() => setPeek(null)}
                  onFocus={() => setPicked(day.index)}
                >
                  <span>{shortDate(day.index)}</span>
                  <span className="mono">{signedPct(day.solChange)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {filter !== null && !all && filtered.length > CAP && (
          <button type="button" className="btn ghost sm yr-more" onClick={() => setAll(true)}>
            Show all {filtered.length}
          </button>
        )}
      </section>
    </div>
  );
}
