"use client";

import { useCallback, useEffect, useState } from "react";
import { useNow } from "@/lib/client/hooks";
import { useRouter } from "next/navigation";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { BEAR_COLOURS, REACTIONS, dayStart, isoDate, longDate, type CardDay } from "@/lib/day";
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
          sizes="(min-width: 980px) 400px, 82vw"
        />
      </figure>

      <div className="today-panel">
        <div className="stack" style={{ gap: 10 }}>
          <p className="label">{collected ? "On your shelf" : "Collect the day"}</p>
          <p className="today-status small ink2">
            {!daily
              ? "Collecting opens with the launch."
              : !written
                ? "The day is being written on Solana. It's there a few minutes after midnight UTC."
                : left === "closed"
                  ? "This day's 24 hours are over."
                  : left
                    ? `Free, on Solana, for ${left} more. Then it's gone.`
                    : "Free, on Solana, until midnight UTC. Then it's gone."}
          </p>
        </div>

        {open && !collected && (
          <>
            {!bear && (
              <div className="stack" style={{ gap: 12 }}>
                <p className="small">{bear === null ? "Pick your bear's colour. It's yours for good, numbered." : "Your bear's colour"}</p>
                <div className="swatches" role="radiogroup" aria-label="Your bear's colour">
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
              <button className="btn wide" onClick={collect} disabled={!!busy || bear === undefined || !wallet.signTransaction}>
                {busy === "collect" ? "Collecting…" : bear ? "Collect the day" : `Get your bear and collect the day`}
              </button>
            ) : (
              <WalletButton label="Connect a wallet to collect" />
            )}
            <p className="fine">
              {bear
                ? `Bear No. ${String(bear.number).padStart(4, "0")} · the studio pays the network fee.`
                : `${daily && daily.bears > 0 ? `${daily.bears} ${daily.bears === 1 ? "bear" : "bears"} so far. ` : ""}The bear is free: the studio pays its rent and the fee. No token, no points.`}
            </p>
          </>
        )}

        {collected && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="row">
              <button className="btn" onClick={share}>
                {shared ? "Link copied" : "Share the card"}
              </button>
              <a className="btn ghost" href={`/days/${isoDate(day.index)}`}>
                The day&apos;s record
              </a>
            </div>
            {foil === null && open && (
              <div className="foil-offer">
                <div className="stack" style={{ gap: 4 }}>
                  <p className="h3">Make it foil</p>
                  <p className="small ink2">
                    {FOILS_OPEN ? (
                      <>Numbered, sold only today. {foilPrice} USDC to the studio{SWAPS_ENABLED ? ", in USDC or any token CoinGecko can price" : ""}.</>
                    ) : (
                      <>Numbered, {foilPrice} USDC, sold only on its day. Foils open on mainnet.</>
                    )}
                  </p>
                </div>
                {FOILS_OPEN && !foiling && (
                  <button className="btn sm" onClick={() => setFoiling(true)} disabled={!!busy}>
                    Foil · {foilPrice} USDC
                  </button>
                )}
              </div>
            )}
            {foil === null && open && foiling && FOILS_OPEN && (
              <div className="foil-pay">
                <PayWith pay={pay} faucet={faucet} />
                <div className="row">
                  <button className="btn" onClick={buyFoil} disabled={!pay.ready || pay.quoting || !!busy}>
                    {busy === "foil" ? "Approve it in your wallet…" : busy === "faucet" ? "Sending test USDC…" : pay.swapping ? "Swap and make it foil" : `Pay ${foilPrice} USDC`}
                  </button>
                  <button className="btn ghost" onClick={() => setFoiling(false)} disabled={!!busy}>
                    Not now
                  </button>
                </div>
              </div>
            )}
            {foil !== null && <p className="small">Foil No. {String(foil).padStart(2, "0")} of the day is yours.</p>}
          </div>
        )}

        {error && <p className="small warn">{error}</p>}
      </div>
    </div>
  );
}
