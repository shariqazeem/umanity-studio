import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { DayTile } from "@/components/DayTile";
import { HeroFilm, type Mood } from "@/components/HeroFilm";
import { TodayLive } from "@/components/TodayLive";
import { REACTIONS, cardDayOf, dayArt, isoDate, latestDay, longDate, micro, moveLine, reactionFor, signedPct, weekdayOf } from "@/lib/day";
import { BEAR, bearArt, colourOf } from "@/lib/editions";
import { usdRatesAt } from "@/lib/server/days";
import { dailyState, dayView, yearView } from "@/lib/server/today";
import { solNow } from "@/lib/server/now";
import { IS_TEST_CHAIN } from "@/lib/env";

// A link to the home page shows today's card, the same picture a day's own page shares.
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const og = `/api/og/day?d=${isoDate(latestDay())}`;
  const title = "Umanity";
  const description = "A new bear every day, its mood set by SOL's move. Collect it free on Solana for 24 hours, and make the big days foil.";
  return {
    title,
    description,
    openGraph: { title, description, url: "/", siteName: "Umanity", images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

const DAILY_RULES = [
  {
    title: "Written on Solana by a key that can do nothing else.",
    body: "Just after midnight UTC the day's facts from CoinGecko are frozen and written on-chain with their hash. The card is drawn from that record, so it can't be changed afterwards, by us or anyone.",
  },
  {
    title: "Collect it while it's new.",
    body: "Each day can be collected for 24 hours, free, onto your bear's shelf. Then it's gone. Foils are numbered and sold only that day.",
  },
  {
    title: "Your shelf keeps every day.",
    body: "Every card you collect is kept on your bear's shelf on Solana, with your run and your foils. A day you miss keeps its empty place.",
  },
];

const RULES = [
  {
    title: "Pay in your own money.",
    body: "USDC, or a token you already hold. CoinGecko prices it and any swap happens in the same transaction, so the edition only ever receives USDC.",
  },
  {
    title: "Doesn't sell? Everyone's refunded.",
    body: "Every edition has a minimum and a deadline. If it doesn't fill in time, anyone can send each buyer their full refund.",
  },
  {
    title: "Help, locked in.",
    body: "A fixed share of every piece sits in its own vault for one organisation, named before the edition opens. It's paid only after proof is posted and stands through a review window, or it goes back to the buyers.",
  },
  {
    title: "No key can move it anywhere else.",
    body: "Not even ours. The help share can go to the named organisation or back to the people who paid, and nowhere else, because a Solana program says so.",
  },
];

/** SOL's move for each reaction, as short as a card's margin. */
const RULE_SHORT = ["SOL under 2%", "2% to 5%", "5% to 10%", "10% or more"];

/**
 * Today so far: SOL now against the last close, and the reaction it would draw as it stands. It streams in after
 * the card, and shows nothing if CoinGecko's live price can't be read.
 */
async function SoFar({ lastClose }: { lastClose: number }) {
  const live = await solNow().catch(() => null);
  if (!live || !(lastClose > 0)) return null;
  const change = ((live.price - lastClose) / lastClose) * 100;
  const reaction = reactionFor(micro(lastClose), micro(live.price));
  const at = new Date(live.at * 1000).toISOString().slice(11, 16);
  return (
    <Link href="/days" className="sofar">
      <span className="sofar-art" style={{ background: colourOf("cherry").backdrop }}>
        <img src={dayArt("cherry", reaction, 200)} alt="" />
      </span>
      <span className="sofar-text">
        <span className="label">Today so far</span>
        <span className="sofar-line">
          SOL <span className="tnum">{signedPct(change)}</span> since 00:00 UTC. As it stands, tomorrow&apos;s card: <b>{REACTIONS[reaction].name}</b>.
        </span>
        <span className="small muted">CoinGecko&apos;s price at {at} UTC. The card is drawn just after midnight UTC.</span>
      </span>
      <span className="arrow sofar-go">→</span>
    </Link>
  );
}

const FILMS: Mood[] = ["asleep", "stare", "sideeye", "away"];
const HERO_NOW = ["Not enough to wake the bear.", "The bear didn't look up.", "The bear gave it side-eye.", "The bear turned away."];

/**
 * The first screen: today's bear, filmed, and what Umanity is in plain words. Without a day yet (while it's read),
 * the same words stand on the empty set, so nothing moves when the bear arrives.
 */
function Hero({ reaction, change }: { reaction?: number; change?: number }) {
  const day = reaction !== undefined && change !== undefined;
  return (
    <section className="hero">
      <HeroFilm mood={day ? FILMS[reaction] : null} />
      <div className="hero-text">
        <p className="label">{IS_TEST_CHAIN ? "Edition 001 · On a Solana test chain" : "Edition 001 · Live on Solana"}</p>
        <h1 className="hero-title">
          <span>A new bear every day.</span> <span>SOL&apos;s move sets its mood.</span>
        </h1>
        <p className="lede">
          Today&apos;s card is free to collect for 24 hours, and you don&apos;t need any SOL: we pay the fee. Keep the days you were there, and
          make the big ones foil.
        </p>
        <div className="hero-actions">
          <a className="btn" href="#today">
            Collect today&apos;s card <span className="arrow">↓</span>
          </a>
          <a className="btn ghost" href="#how">
            How it works
          </a>
        </div>
        <p className="hero-now" aria-live="polite">
          {day ? (
            <>
              <b>
                Yesterday SOL {change < 0 ? "fell" : "rose"} {Math.abs(change).toFixed(Math.abs(change) < 1 ? 2 : 1)}%.
              </b>{" "}
              {HERO_NOW[reaction]}
            </>
          ) : (
            <>&nbsp;</>
          )}
        </p>
      </div>
    </section>
  );
}

/** Today's card heading: the day it comes from. */
function TodayHead({ index }: { index?: number }) {
  return (
    <div className="today-head">
      <p className="label">Today&apos;s card</p>
      <h2 className="h2">{index === undefined ? <span className="skel" style={{ display: "inline-block", width: "9em" }}>&nbsp;</span> : `${weekdayOf(index)}, ${longDate(index)}`}</h2>
    </div>
  );
}

/** The hero's shape while the day is read, so nothing jumps when it arrives. */
function TodayLoading() {
  return (
    <>
    <Hero />
    <section className="today home" id="today" aria-busy="true">
      <TodayHead />
      <div className="today-grid">
        <div className="today-card">
          <div className="card-wrap">
            <div className="slot" />
          </div>
        </div>
        <div className="today-panel">
          <p className="label">Collect the day</p>
          <p className="small muted">Reading the day from Solana…</p>
        </div>
      </div>
    </section>
    </>
  );
}

/** The day that just ended, collectable until midnight UTC. Rendered per request: the day turns at midnight. */
async function Today() {
  await connection();
  const index = latestDay();
  const [daily, view, rates] = await Promise.all([
    dailyState().catch(() => null),
    dayView(index),
    usdRatesAt(index).catch(() => undefined),
  ]);
  const days = await yearView(new Date().getUTCFullYear(), daily?.firstDay ?? null).catch(() => []);
  const recent = days.filter((d) => d.index < index).slice(-12).reverse();
  if (!view) return null;
  const r = REACTIONS[view.reaction];
  const year = new Date().getUTCFullYear();
  const cherry = colourOf("cherry");
  return (
    <>
      <Hero reaction={view.reaction} change={view.solChange} />
      <section className="today home" id="today">
        <TodayHead index={index} />
        <TodayLive
          day={cardDayOf(view)}
          rates={rates}
          written={!!view.record}
          daily={daily ? { firstDay: daily.firstDay, foilPrice: daily.foilPrice, treasury: daily.treasury, bears: daily.bears } : null}
        />
        <p className="today-why small ink2">
          <b>{r.name}.</b> {moveLine(view.solChange)} {r.why}{" "}
          <Link href={`/days/${view.date}`} className="nowrap">
            The day&apos;s record <span className="arrow">→</span>
          </Link>
        </p>
      </section>
      <Suspense fallback={null}>
        <SoFar lastClose={view.sol.close} />
      </Suspense>
      {recent.length > 0 && (
        <section className="strip">
          <div className="strip-head">
            <p className="label">The days before</p>
            <Link href="/days" className="small">
              Every day of {year} <span className="arrow">→</span>
            </Link>
          </div>
          <ul className="strip-row">
            {recent.map((d) => (
              <li key={d.index}>
                <DayTile day={d} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="section" id="how">
        <div className="section-head">
          <p className="label">How it works</p>
          <h2 className="h2">Every midnight UTC, the bear reacts to SOL&apos;s day.</h2>
          <p className="ink2">
            We take SOL&apos;s move from the day&apos;s open to its close, from CoinGecko. The bigger the move, the harder the bear ignores it.
            Then the day is written on Solana, so nobody can change it, us included.
          </p>
        </div>
        <ol className="reacts">
          {REACTIONS.map((x, i) => {
            const n = days.filter((d) => d.reaction === i).length;
            return (
              <li key={x.key} className={i === view.reaction ? "react on" : "react"}>
                <span className="react-art" style={{ background: cherry.backdrop }}>
                  <img src={dayArt("cherry", i, 200)} alt={`The bear: ${x.name.toLowerCase()}`} loading="lazy" />
                </span>
                <span className="react-text">
                  <span className="react-name">{x.name}</span>
                  <span className="mono react-rule">{RULE_SHORT[i]}</span>
                  <span className="small muted">
                    {n > 0 && `${n} ${n === 1 ? "day" : "days"} of ${year}`}
                    {i === view.reaction && <b className="react-today">{n > 0 && " · "}today&apos;s card</b>}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        <ol className="rules">
          {DAILY_RULES.map((x, i) => (
            <li key={x.title}>
              <details className="rule fold">
                <summary>
                  <span className="rule-no">0{i + 1}</span>
                  <h3 className="rule-title">{x.title}</h3>
                </summary>
                <p className="ink2">{x.body}</p>
              </details>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default function Home() {
  const cherry = colourOf("cherry");
  return (
    <>
      <Suspense fallback={<TodayLoading />}>
        <Today />
      </Suspense>

      <figure className="family">
        <ul className="family-grid">
          {BEAR.map((b) => (
            <li key={b.key} style={{ background: b.backdrop }}>
              <img src={bearArt(b.key, 600)} alt={`The bear in ${b.name.toLowerCase()}`} loading="lazy" />
              <span>{b.name}</span>
            </li>
          ))}
        </ul>
        <img
          className="family-wide"
          src="/editions/001/family-2400.webp"
          srcSet="/editions/001/family-1200.webp 1200w, /editions/001/family-2400.webp 2400w"
          sizes="100vw"
          alt="The unimpressed bear in six colours: cherry, sky, butter, mint, caramel and gold."
        />
      </figure>
      <div className="caption">
        <span>Edition 001 · The unimpressed bear</span>
        <span className="muted">
          <span className="phone-hide">{BEAR.map((c) => c.name).join(" · ")} · </span>renders, shown as a preview
        </span>
      </div>

      <section className="section">
        <div className="section-head">
          <p className="label">Editions · Printed cards</p>
          <h2 className="title">The bear, printed and numbered.</h2>
          <p className="lede">
            Edition 001 is a foil-stamped card of the bear in six colours, numbered one by one. Pre-order with USDC or any token you hold.
            Nothing is printed until the edition fills, and if it doesn&apos;t, everyone is refunded.
          </p>
        </div>
        <div className="catalogue">
          <Link href="/editions/001" className="lot">
            <div className="lot-img" style={{ background: cherry.backdrop }}>
              <img src={bearArt("cherry", 600)} alt="" />
            </div>
            <span className="lot-noCol">001</span>
            <div className="lot-main">
              <span className="lot-no wide-hide">001</span>
              <span className="lot-title">The unimpressed bear</span>
              <span className="small ink2">Numbered, foil-stamped cards in six colours. The gold is the smallest run.</span>
            </div>
            <div className="lot-side">
              <span className="chip">Preview</span>
              <span className="small muted">Pre-orders open soon</span>
            </div>
            <span className="lot-go arrow">→</span>
          </Link>
          {IS_TEST_CHAIN && (
            <Link href="/editions/t1" className="lot">
              <div className="lot-img lot-test" aria-hidden>
                <span>T1</span>
              </div>
              <span className="lot-noCol">T1</span>
              <div className="lot-main">
                <span className="lot-no wide-hide">T1</span>
                <span className="lot-title">Test run</span>
                <span className="small ink2">The whole flow for 1 USDC on a test chain: pay, get a numbered receipt, watch the rules work.</span>
              </div>
              <div className="lot-side">
                <span className="chip">
                  <i className="dot live" /> Live
                </span>
                <span className="small muted">Nothing is made or shipped</span>
              </div>
              <span className="lot-go arrow">→</span>
            </Link>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <p className="label">Edition rules</p>
          <h2 className="h2">Written into a Solana program. Nobody can change them, us included.</h2>
        </div>
        <ol className="rules">
          {RULES.map((r, i) => (
            <li key={r.title}>
              <details className="rule fold">
                <summary>
                  <span className="rule-no">0{i + 1}</span>
                  <h3 className="rule-title">{r.title}</h3>
                </summary>
                <p className="ink2">{r.body}</p>
              </details>
            </li>
          ))}
        </ol>
      </section>

      <section className="believe">
        <div className="believe-art" style={{ background: cherry.backdrop }}>
          <img
            src="/editions/001/face-cherry-1600.webp"
            srcSet="/editions/001/face-cherry-900.webp 900w, /editions/001/face-cherry-1600.webp 1600w"
            sizes="(min-width: 900px) 50vw, 100vw"
            alt="The bear's face: half-closed eyes, one brow up, a smirk."
          />
        </div>
        <div className="believe-text">
          <p className="label">The studio</p>
          <h2 className="title">Umanity makes collectibles on Solana.</h2>
          <p className="lede">
            The unimpressed bear is our first character: round, glossy, and unmoved by every pump and dump. We&apos;re a small studio building
            in the open, and we&apos;ll keep trying things on-chain that haven&apos;t been done before.
          </p>
          <p>
            <a className="btn ghost" href="https://x.com/umanity_xyz" target="_blank" rel="noreferrer">
              Follow @umanity_xyz on X <span className="arrow">→</span>
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
