import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { DayCard } from "@/components/DayCard";
import { VerifyHash } from "@/components/VerifyHash";
import { REACTIONS, cardDayOf, isoDate, latestDay, longDate, moveLine, numbersOf, parseDate, shortDate, signedPct, sourcesFor, weekdayOf } from "@/lib/day";
import { EXPLORER } from "@/lib/env";
import { compactUsd, date as when, short, usd } from "@/lib/format";

/** The whole market to two decimals, as the card shows it ($1.75T). */
const bigUsd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 }).format(n);
import { usdRatesAt } from "@/lib/server/days";
import { holderCard } from "@/lib/server/holder";
import { dailyState, dayView } from "@/lib/server/today";

type Props = { params: Promise<{ date: string }>; searchParams: Promise<{ b?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { date } = await params;
  const { b } = await searchParams;
  const index = parseDate(date);
  if (index === null) return { title: "Umanity Studio" };
  const og = `/api/og/day?d=${date}${b ? `&b=${encodeURIComponent(b)}` : ""}`;
  const title = `${longDate(index)} · Umanity`;
  const description = "Every day the market tries to impress the bear. It never does. One card a day, drawn from the day's real market.";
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

  return (
    <div className="rc">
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
          {index === latest && record && (
            <div className="row">
              <Link className="btn" href="/">
                Collect it today <span className="arrow">→</span>
              </Link>
            </div>
          )}
        </header>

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
                <dt>Account</dt>
                <dd>
                  <a className="mono" href={EXPLORER("address", record.address)} target="_blank" rel="noreferrer">
                    {short(record.address)}
                  </a>
                </dd>
                <dt>Written</dt>
                <dd>{when(record.postedAt)}</dd>
                <dt>Collected</dt>
                <dd className="mono">{record.collected}</dd>
                <dt>Foils</dt>
                <dd className="mono">{record.foils}</dd>
                <dt>Facts hash</dt>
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
                : "Not written yet. The scribe writes each day just after midnight UTC."}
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
          <p className="fine">SOL&apos;s move from the day&apos;s open to its close, in basis points, rounded down. The program on Solana applies the same rule.</p>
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
  );
}
