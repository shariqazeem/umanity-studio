import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { DayCard } from "@/components/DayCard";
import { DayKeys } from "@/components/DayKeys";
import { SendDay } from "@/components/SendDay";
import { VerifyHash } from "@/components/VerifyHash";
import { REACTIONS, cardDayOf, dayStart, isoDate, latestDay, longDate, moveLine, numbersOf, parseDate, shortDate, signedPct, sourcesFor, weekdayOf } from "@/lib/day";
import { EXPLORER } from "@/lib/env";
import { compactUsd, date as when, short, usd } from "@/lib/format";

/** The whole market to two decimals, as the card shows it ($1.75T). */
const bigUsd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(n);
import { usdRatesAt } from "@/lib/server/days";
import { holderCard } from "@/lib/server/holder";
import { dailyState, dayView, yearView } from "@/lib/server/today";
import "../year.css";
import "./day.css";

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" });
/** Where a day stands among the year's days of the same reaction. */
const ONE_OF = [
  (n: number, y: number) => `One of ${n} days it slept through in ${y}.`,
  (n: number, y: number) => `One of ${n} days it didn't look up in ${y}.`,
  (n: number, y: number) => `One of ${n} days it gave a side-eye in ${y}.`,
  (n: number, y: number) => `One of only ${n} days it turned away in ${y}.`,
];

type Props = { params: Promise<{ date: string }>; searchParams: Promise<{ b?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { date } = await params;
  const { b } = await searchParams;
  const index = parseDate(date);
  if (index === null) return { title: "Umanity" };
  const og = `/api/og/day?d=${date}${b ? `&b=${encodeURIComponent(b)}` : ""}`;
  const title = `${longDate(index)} · Umanity`;
  const description = "A new bear every day, its mood set by SOL's move from CoinGecko's numbers, and written on Solana.";
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="loading">Reading the day…</p>}>
      <Day {...props} />
    </Suspense>
  );
}

async function Day({ params, searchParams }: Props) {
  await connection();
  const { date } = await params;
  const { b } = await searchParams;
  const index = parseDate(date);
  const latest = latestDay();
  if (index === null || index > latest) notFound();
  const [view, rates, daily] = await Promise.all([dayView(index), usdRatesAt(index).catch(() => undefined), dailyState().catch(() => null)]);
  if (!view) notFound();
  const holder = await holderCard(b, index, daily?.firstDay);
  const r = REACTIONS[view.reaction];
  const n = numbersOf(view);
  const record = view.record;

  // The day's place in its year, from the same cached history the year page draws. Only for the running year.
  const at = new Date(dayStart(index));
  const year = at.getUTCFullYear();
  const yearDays = year === new Date().getUTCFullYear() ? await yearView(year, daily?.firstDay ?? null).catch(() => []) : [];
  const same = yearDays.filter((d) => d.reaction === view.reaction).length;
  const fall = yearDays.length ? yearDays.reduce((a, d) => (d.solChange < a.solChange ? d : a)) : null;
  const rise = yearDays.length ? yearDays.reduce((a, d) => (d.solChange > a.solChange ? d : a)) : null;
  const standing =
    fall?.index === index ? `The biggest fall of ${year} so far.` : rise?.index === index ? `The biggest rise of ${year} so far.` : same > 1 ? ONE_OF[view.reaction](same, year) : "";
  const monthFirst = Math.floor(Date.UTC(year, at.getUTCMonth(), 1) / 86_400_000);
  const monthLen = new Date(Date.UTC(year, at.getUTCMonth() + 1, 0)).getUTCDate();
  const byIndex = new Map(yearDays.map((d) => [d.index, d]));
  const prev = `/days/${isoDate(index - 1)}`;
  const next = index < latest ? `/days/${isoDate(index + 1)}` : undefined;
  const closes = `${shortDate(index + 2)}, 00:00 UTC`;

  return (
    <>
    <DayKeys prev={prev} next={next} />
    <nav className="day-top" aria-label="Days">
      <Link href={prev}>
        <span className="arrow back">←</span> {shortDate(index - 1)}
      </Link>
      <Link href="/days" className="muted">The year</Link>
      {next ? (
        <Link href={next}>
          {shortDate(index + 1)} <span className="arrow">→</span>
        </Link>
      ) : (
        <Link href="/">
          Collect it <span className="arrow">→</span>
        </Link>
      )}
    </nav>
    <div className="rc day-rc">
      <div className="rc-card">
        <DayCard day={cardDayOf(view)} colour={holder?.colour} bearNumber={holder?.number} foilNumber={holder?.foil} rates={rates} priority />
      </div>
      <div className="rc-info">
        <header className="stack" style={{ gap: 18 }}>
          <p className="label">
            {weekdayOf(index)} · {longDate(index)}
          </p>
          <h1 className="title">{r.name}.</h1>
          <p className="lede">
            {moveLine(view.solChange)} {r.why}
          </p>
          {holder && (
            <p className="small ink2">
              On the shelf of bear No. {String(holder.number).padStart(4, "0")}
              {holder.foil ? `, in foil: No. ${String(holder.foil).padStart(2, "0")} of the day` : ""}.
            </p>
          )}
          {standing && <p className="small ink2 day-standing">{standing}</p>}
          <div className="row day-actions">
            {index === latest && record && (
              <Link className="btn" href="/">
                Collect it today <span className="arrow">→</span>
              </Link>
            )}
            <SendDay
              path={`/days/${date}${holder ? `?b=${holder.owner}` : ""}`}
              text={`${longDate(index)}: SOL ${signedPct(view.solChange)}. The bear: ${r.name.toLowerCase()}.`}
              label="Send this day"
              className={index === latest && record ? "btn ghost" : "btn"}
            />
            {!(index === latest && record) && (
              <Link className="btn ghost" href="/">
                Today&apos;s card
              </Link>
            )}
          </div>
          {record && (
            <p className="fine">
              {index === latest ? `Open to collect, free, until ${closes}.` : `Its 24 hours to collect ended on ${closes}.`}
            </p>
          )}
        </header>

        {yearDays.length > 0 && (
          <section className="block day-month">
            <div className="block-head">
              <h2 className="h3">{MONTH.format(at)}</h2>
              <Link className="small" href="/days">
                The whole year <span className="arrow">→</span>
              </Link>
            </div>
            <div className="yr-cells" role="list">
              {Array.from({ length: monthLen }, (_, k) => {
                const i = monthFirst + k;
                const d = byIndex.get(i);
                return d ? (
                  <Link
                    key={i}
                    role="listitem"
                    href={`/days/${d.date}`}
                    className={`yr-c r${d.reaction}${d.record ? " chain" : ""}${i === index ? " sel" : ""}`}
                    title={`${shortDate(i)}: ${REACTIONS[d.reaction].name}, SOL ${signedPct(d.solChange)}`}
                    aria-label={`${shortDate(i)}: ${REACTIONS[d.reaction].name}, SOL ${signedPct(d.solChange)}`}
                    aria-current={i === index ? "page" : undefined}
                  />
                ) : (
                  <span key={i} role="listitem" className="yr-c later" />
                );
              })}
            </div>
          </section>
        )}

        <section className="block">
          <div className="block-head">
            <h2 className="h3">The day, from CoinGecko</h2>
            <span className="small muted">US dollars</span>
          </div>
          <dl className="facts">
            <dt>SOL at the open</dt>
            <dd className="mono">{usd(view.sol.open)}</dd>
            <dt>SOL at the close</dt>
            <dd className="mono">
              {usd(view.sol.close)} · {signedPct(view.solChange)}
            </dd>
            <dt>Low to high</dt>
            <dd className="mono">
              {usd(view.sol.low)} – {usd(view.sol.high)}
            </dd>
            {view.sol.volume > 0 && (
              <>
                <dt>SOL traded</dt>
                <dd className="mono">{compactUsd(view.sol.volume)}</dd>
              </>
            )}
            <dt>The whole market</dt>
            <dd className="mono">
              {bigUsd(view.market.open)} → {bigUsd(view.market.close)} · {signedPct(view.marketChange)}
            </dd>
          </dl>
        </section>

        <section className="block">
          <div className="block-head">
            <h2 className="h3">The record on Solana</h2>
          </div>
          {record ? (
            <>
              <dl className="facts">
                <dt>Address on Solana</dt>
                <dd>
                  <a className="mono" href={EXPLORER("address", record.address)} target="_blank" rel="noreferrer">
                    {short(record.address)}
                  </a>
                </dd>
                <dt>Saved</dt>
                <dd>{when(record.postedAt)}</dd>
                <dt>Collected</dt>
                <dd className="mono">{record.collected}</dd>
                <dt>Foils</dt>
                <dd className="mono">{record.foils}</dd>
                <dt>Fingerprint (sha256)</dt>
                <dd className="mono">{record.factsHash.slice(0, 16)}…</dd>
              </dl>
              <VerifyHash
                index={index}
                numbers={Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v.toString()])) as Record<keyof typeof n, string>}
                hash={record.factsHash}
              />
            </>
          ) : (
            <p className="small ink2">
              {daily && index < daily.firstDay
                ? "This day came before the daily began, so it's drawn from CoinGecko's history by the same rule and isn't on Solana."
                : "Not saved yet. Each day is saved on Solana just after midnight UTC."}
            </p>
          )}
        </section>

        <section className="block">
          <h2 className="h3">The rule</h2>
          <ol className="rule-table">
            {REACTIONS.map((x, i) => (
              <li key={x.key} className={i === view.reaction ? "on" : ""}>
                <span>{x.name}</span>
                <span className="mono small">{x.rule}</span>
              </li>
            ))}
          </ol>
          <p className="fine">SOL&apos;s move from the day&apos;s open to its close, in hundredths of a percent, rounded down. The code on Solana works out the reaction by the same rule.</p>
        </section>

        <section className="block">
          <h2 className="h3">Sources</h2>
          <ul className="fine stack" style={{ gap: 6 }}>
            {sourcesFor(index).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <nav className="row between day-nav" aria-label="Days">
          <Link href={`/days/${isoDate(index - 1)}`}>← {shortDate(index - 1)}</Link>
          <Link href="/days">The year</Link>
          {index < latest ? <Link href={`/days/${isoDate(index + 1)}`}>{shortDate(index + 1)} →</Link> : <span />}
        </nav>
      </div>
    </div>
    </>
  );
}
