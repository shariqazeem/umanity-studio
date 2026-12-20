"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNow } from "@/lib/client/hooks";
import { useRouter } from "next/navigation";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { BEAR_COLOURS, REACTIONS, dayArt, dayStart, isoDate, longDate, type CardDay } from "@/lib/day";
import { BEAR, colourOf } from "@/lib/editions";
import { FOILS_OPEN, SWAPS_ENABLED } from "@/lib/env";
import { dailyPdas, fetchBear, onShelf, type BearView } from "@/lib/client/daily";
import { studioProgram } from "@/lib/client/studio";
import { confirm, explain, payFoil } from "@/lib/client/send";
import { DayCard } from "./DayCard";
import { PayWith, usePayWith } from "./PayWith";
import { WalletButton } from "./WalletButton";

export type DailyInfo = { firstDay: number; foilPrice: number; treasury: string; bears: number };

function useTimeLeft(until: number) {
  const now = useNow();
  if (!now) return "";
  const s = Math.max(0, Math.floor((until - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return s === 0 ? "closed" : h ? `${h} h ${m} min` : `${m} min`;
}

/**
 * Today on the home page: the card for the day that just ended, and getting it. A new collector picks a colour,
 * gets a bear and collects in one signature; the studio pays the rent and the fee. A foil is paid by the collector.
 */
export function TodayLive({
  day,
  rates,
  written,
  daily,
}: {
  day: CardDay;
  rates?: Record<string, number>;
  written: boolean;
  daily: DailyInfo | null;
}) {
  const router = useRouter();
  const { connection } = useConnection();
  const wallet = useWallet();
  const owner = wallet.publicKey;
  // What the chain says about the connected wallet, kept with the wallet it was read for.
  const [held, setHeld] = useState<{ owner: string; bear: BearView | null; foil: number | null } | null>(null);
  const mine = owner && held?.owner === owner.toBase58() ? held : null;
  const bear = mine ? mine.bear : undefined;
  const foil = mine ? mine.foil : null;
  const [chosen, setChosen] = useState(0);
  const picked = bear ? bear.colour : chosen;
  const setPicked = setChosen;
  const [busy, setBusy] = useState<"" | "collect" | "foil" | "faucet">("");
  const [error, setError] = useState("");
  const [shared, setShared] = useState(false);
  const [foiling, setFoiling] = useState(false);
  const foilPrice = daily?.foilPrice ?? 2;
  const pay = usePayWith(Math.round(foilPrice * 1e6), foiling);
  const left = useTimeLeft(dayStart(day.index + 2));

  const load = useCallback(async () => {
    if (!owner) return;
    const [b, f] = await Promise.all([
      fetchBear(connection, owner).catch(() => null),
      studioProgram(connection).account.foil.fetchNullable(dailyPdas.foil(day.index, owner)).catch(() => null),
    ]);
    setHeld({ owner: owner.toBase58(), bear: b, foil: f ? f.number : null });
  }, [connection, owner, day.index]);

  useEffect(() => {
    // load() sets state only once its reads come back.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const colour = BEAR_COLOURS[picked];
  const collected = !!(bear && daily && onShelf(bear, daily.firstDay, day.index));
  const r = REACTIONS[day.reaction];

  async function collect() {
    if (!owner || !wallet.signTransaction) return;
    setBusy("collect");
    setError("");
    try {
      const res = await fetch("/api/sponsor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ owner: owner.toBase58(), colour: picked, collect: true }),
      });
      const body = (await res.json()) as { transaction?: string; lastValidBlockHeight?: number; error?: string };
      if (!res.ok || !body.transaction) throw new Error(body.error || "Couldn't prepare it. Try again.");
      const tx = Transaction.from(Buffer.from(body.transaction, "base64"));
      const signed = await wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), { maxRetries: 3 });
      await confirm(connection, sig, body.lastValidBlockHeight!);
      await load();
      router.refresh();
    } catch (e) {
      setError(explain((e as Error).message));
    } finally {
      setBusy("");
    }
  }

  async function buyFoil() {
    if (!owner || !daily || !pay.ready) return;
    setBusy("foil");
    setError("");
    try {
      await payFoil(connection, wallet, day.index, new PublicKey(daily.treasury), pay.swapping ? pay.quote?.quote : undefined);
      setFoiling(false);
      await load();
      router.refresh();
    } catch (e) {
      setError(explain((e as Error).message));
    } finally {
      setBusy("");
    }
  }

  async function faucet() {
    if (!owner) return;
    setBusy("faucet");
    setError("");
    try {
      const res = await fetch("/api/faucet", { method: "POST", body: JSON.stringify({ to: owner.toBase58() }) });
      if (!res.ok) throw new Error("The test faucet isn't available here.");
      pay.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function share() {
    // The link names the wallet; the page reads the bear, its number and any foil from the chain.
    const url = `${location.origin}/days/${isoDate(day.index)}${owner ? `?b=${owner.toBase58()}` : ""}`;
    const text = `${longDate(day.index)}. The bear: ${r.name.toLowerCase()}.`;
    try {
      if (navigator.share) await navigator.share({ url, text });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2400);
      }
    } catch {}
  }

  const open = !!daily && written && left !== "closed";
  const no = (n: number) => String(n).padStart(4, "0");

  // On a phone the panel starts below the card. While it's off screen, a slim bar keeps it one tap away.
  // The bar is only a link to the panel: it never signs or sends anything.
  const panel = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = panel.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // Only once you've scrolled past it: above it, the first screen's own button already leads here.
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-64px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The other colours' cards are fetched ahead, so picking one swaps the bear without a blank frame.
  useEffect(() => {
    if (bear) return;
    const t = setTimeout(() => {
      for (const k of BEAR_COLOURS) new Image().src = dayArt(k, day.reaction, 500);
    }, 1200);
    return () => clearTimeout(t);
  }, [bear, day.reaction]);

  const status = !daily
    ? "Collecting opens with the launch."
    : !written
      ? "The day is being saved on Solana. It's there a few minutes after midnight UTC."
      : left === "closed"
        ? "This day's 24 hours are over. The next card arrives just after midnight UTC."
        : collected
          ? `${longDate(day.index)} is on your bear's shelf, for good.`
          : "Free until midnight UTC. Then it's gone.";

  return (
    <div className="today-grid">
      <figure className="today-card">
        <DayCard
          day={day}
          colour={colour}
          bearNumber={collected ? bear!.number : undefined}
          foilNumber={foil ?? undefined}
          rates={rates}
          priority
          sizes="(min-width: 900px) 440px, 78vw"
        />
      </figure>

      <div className="today-panel" id="collect" ref={panel}>
        <div className="stack" style={{ gap: 10 }}>
          <div className="collect-head">
            <p className="label">{collected ? "On your shelf" : "Collect the day"}</p>
            {open && left && !collected && (
              <p className="clock">
                <i className="live-dot" aria-hidden />
                {left} left
              </p>
            )}
            {collected && <p className="clock mono">Bear No. {no(bear!.number)}</p>}
          </div>
          <p className="today-status ink2">{status}</p>
        </div>

        {open && !collected && (
          <>
            {!bear && (
              <div className="stack" style={{ gap: 12 }}>
                <p className="small between row">
                  <span>{bear === null ? "Pick your bear's colour. It's numbered, and yours for good." : "Your bear's colour"}</span>
                  <span className="muted">{colourOf(colour).name}</span>
                </p>
                <div className="swatches pick" role="radiogroup" aria-label="Your bear's colour">
                  {BEAR_COLOURS.map((k, i) => (
                    <button
                      key={k}
                      className="swatch"
                      role="radio"
                      aria-checked={picked === i}
                      aria-label={colourOf(k).name}
                      title={colourOf(k).name}
                      style={{ "--c": BEAR.find((b) => b.key === k)!.swatch } as React.CSSProperties}
                      onClick={() => setPicked(i)}
                    />
                  ))}
                </div>
              </div>
            )}
            {owner ? (
              <button className="btn wide" onClick={collect} disabled={!!busy || bear === undefined || !wallet.signTransaction} aria-busy={busy === "collect"}>
                {busy === "collect" ? "Collecting…" : bear === undefined ? "Reading your wallet…" : bear ? "Collect the day" : "Get your bear and collect the day"}
              </button>
            ) : (
              <WalletButton label="Connect a wallet to collect" />
            )}
            {error && <p className="small warn" role="alert">{error}</p>}
            <p className="fine">
              {bear
                ? `Bear No. ${no(bear.number)} · one tap to approve in your wallet · we pay the fee.`
                : `${daily && daily.bears > 0 ? `${daily.bears} ${daily.bears === 1 ? "bear" : "bears"} so far. ` : ""}The bear is free. We pay the Solana fees, so your wallet can be empty.`}
            </p>
          </>
        )}

        {collected && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="pair">
              <button className="btn" onClick={share}>
                {shared ? "Link copied" : "Share the card"}
              </button>
              <Link className="btn ghost" href="/me">
                Your shelf <span className="arrow">→</span>
              </Link>
            </div>
            {foil === null && open && !(foiling && FOILS_OPEN) && (
              <div className="foil-offer">
                <div className="stack foil-words" style={{ gap: 4 }}>
                  <p className="h3">Make it foil</p>
                  <p className="small ink2">
                    {FOILS_OPEN ? (
                      <>A numbered version of today&apos;s card, sold only today. {foilPrice} USDC, about ${foilPrice}{SWAPS_ENABLED ? ", or the same in another token you hold" : ""}.</>
                    ) : (
                      <>A numbered version of the day&apos;s card, {foilPrice} USDC, sold only on its day. Foils are sold on the live site.</>
                    )}
                  </p>
                </div>
                {FOILS_OPEN && (
                  <button className="btn sm" onClick={() => setFoiling(true)} disabled={!!busy}>
                    Foil · {foilPrice} USDC
                  </button>
                )}
              </div>
            )}
            {foil === null && open && foiling && FOILS_OPEN && (
              <div className="foil-pay">
                <div className="row between">
                  <p className="h3">Make it foil</p>
                  <p className="mono">{foilPrice} USDC</p>
                </div>
                <PayWith pay={pay} faucet={faucet} />
                <div className="pair stackable">
                  <button className="btn" onClick={buyFoil} disabled={!pay.ready || pay.quoting || !!busy} aria-busy={busy === "foil"}>
                    {busy === "foil" ? "Approve it in your wallet…" : busy === "faucet" ? "Sending test USDC…" : pay.swapping ? "Swap and make it foil" : `Pay ${foilPrice} USDC`}
                  </button>
                  <button className="btn ghost" onClick={() => setFoiling(false)} disabled={!!busy}>
                    Not now
                  </button>
                </div>
                {error && <p className="small warn" role="alert">{error}</p>}
              </div>
            )}
            {foil !== null && (
              <p className="foil-owned">
                <span className="mono">Foil No. {String(foil).padStart(2, "0")}</span>
                <span className="small ink2">This day&apos;s numbered foil is yours.</span>
              </p>
            )}
            {!(foiling && FOILS_OPEN && foil === null && open) && error && <p className="small warn" role="alert">{error}</p>}
          </div>
        )}

        {!open && !collected && daily && written && (
          <Link className="btn ghost" href={`/days/${isoDate(day.index)}`} style={{ justifySelf: "start" }}>
            The day&apos;s record <span className="arrow">→</span>
          </Link>
        )}
      </div>

      {open && !collected && away && (
        <a
          className="collect-bar"
          href="#collect"
          onClick={(e) => {
            e.preventDefault();
            const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            panel.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
          }}
        >
          <span className="stack" style={{ gap: 0 }}>
            <b>Today&apos;s card is free</b>
            {left && <span className="muted tnum">{left} left</span>}
          </span>
          <span className="btn sm">Collect</span>
        </a>
      )}
    </div>
  );
}
