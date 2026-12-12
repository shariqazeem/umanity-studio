"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import type { Holding } from "@/app/api/holdings/route";
import { EXPLORER, IS_DEVNET, IS_TEST_CHAIN, USDC_MINT } from "@/lib/env";
import { POLICY, type Verdict } from "@/lib/policy";
import { explain, payWithSwap, payWithUsdc } from "@/lib/client/send";
import type { EditionView } from "@/lib/client/studio";
import { useLocalPrice } from "@/lib/client/fiat";
import { amount, compactUsd, pct, pieceNo, usd } from "@/lib/format";
import { WalletButton } from "./WalletButton";

type Quote = {
  swap: true;
  quote: { inAmount: string; otherAmountThreshold: string; outAmount: string; priceImpactPct: string };
  verdict: Verdict;
  token: { symbol: string; decimals: number; liquidityUsd: number | null };
  prices: { inUsd: number | null; usdcUsd: number };
  safety: { gtScore: number | null; honeypot: string; holders: number | null } | null;
  pools: { name: string; liquidityUsd: number }[];
  route: string[];
};
type QuoteState = Quote | { swap: false } | { error: string } | null;

type Status =
  | { kind: "idle" }
  | { kind: "working"; text: string }
  | { kind: "done"; receipt: string; signature: string; number: number }
  | { kind: "error"; text: string };

export function BuyPanel({ edition, onBought }: { edition: EditionView; onBought: () => void }) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const local = useLocalPrice();
  const [pieces, setPieces] = useState(1);
  const [holdings, setHoldings] = useState<Holding[] | null>(null);
  const [source, setSource] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteState>(null);
  const [quoting, setQuoting] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const usdcMint = USDC_MINT.toBase58();
  const needBase = Math.round(edition.price * 1e6) * pieces;
  const need = needBase / 1e6;
  const left = edition.maxPieces - edition.sold;
  const open = edition.stage === "open" && Date.now() / 1000 < edition.deadline && left > 0;
  const owner = wallet.publicKey?.toBase58();

  const loadHoldings = useCallback(async () => {
    if (!owner) return setHoldings(null);
    const r = await fetch(`/api/holdings?owner=${owner}&need=${need}`);
    const d = (await r.json()) as { holdings?: Holding[]; source?: string };
    setHoldings(d.holdings ?? []);
    setSource(d.source ?? "");
  }, [owner, need]);

  useEffect(() => {
    loadHoldings();
  }, [loadHoldings]);

  useEffect(() => {
    if (!holdings) return;
    const still = holdings.find((h) => h.mint === selected && h.payable);
    if (!still) setSelected(holdings.find((h) => h.payable)?.mint ?? null);
  }, [holdings, selected]);

  useEffect(() => {
    if (!selected || selected === usdcMint) return setQuote(null);
    let live = true;
    const run = async () => {
      setQuoting(true);
      try {
        const r = await fetch(`/api/quote?inputMint=${selected}&out=${needBase}`);
        const d = (await r.json()) as QuoteState;
        if (live) setQuote(d);
      } catch (e) {
        if (live) setQuote({ error: (e as Error).message });
      } finally {
        if (live) setQuoting(false);
      }
    };
    run();
    const t = setInterval(run, 20_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [selected, needBase, usdcMint]);

  async function pay() {
    if (!wallet.publicKey || !selected) return;
    try {
      setStatus({ kind: "working", text: "Approve it in your wallet…" });
      const result =
        selected === usdcMint
          ? await payWithUsdc(connection, wallet, edition.id, pieces)
          : await payWithSwap(connection, wallet, edition.id, pieces, (quote as Quote).quote);
      setStatus({ kind: "done", receipt: result.receipt, signature: result.signature, number: result.firstNumber });
      onBought();
      loadHoldings();
    } catch (e) {
      setStatus({ kind: "error", text: explain((e as Error).message ?? String(e)) });
    }
  }

  async function faucet() {
    setStatus({ kind: "working", text: "Sending test USDC…" });
    await fetch("/api/faucet", { method: "POST", body: JSON.stringify({ to: owner }) });
    setStatus({ kind: "idle" });
    loadHoldings();
  }

  if (!open) {
    return (
      <section className="buy">
        <p className="ink2">{edition.stage === "open" && left <= 0 ? "Every piece is reserved." : "Pre-orders have closed."}</p>
      </section>
    );
  }

  if (status.kind === "done") {
    return (
      <section className="buy" aria-live="polite">
        <p className="label">Reserved</p>
        <p className="h2">
          {pieceNo(status.number, edition.maxPieces)}
          {pieces > 1 ? `–${status.number + pieces - 1}` : ""} is yours.
        </p>
        <p className="small ink2">Your receipt is on Solana. If the edition doesn&apos;t fill, you can take your money back in full.</p>
        <div className="row">
          <Link className="btn" href={`/receipts/${status.receipt}`}>
            See your card <span className="arrow">→</span>
          </Link>
          <a className="btn ghost" href={EXPLORER("tx", status.signature)} target="_blank" rel="noreferrer">Transaction</a>
        </div>
      </section>
    );
  }

  const chosen = holdings?.find((h) => h.mint === selected);
  const q = quote && "swap" in quote && quote.swap ? quote : null;
  const quoteError = quote && "error" in quote ? quote.error : null;
  const canPay = !!chosen && (selected === usdcMint || (q?.verdict.ok ?? false)) && status.kind !== "working" && !quoting;
  const fiat = local(need);
  const payable = holdings?.filter((h) => h.payable) ?? [];

  return (
    <section className="buy" aria-label="Pre-order">
      <div className="row between">
        <div className="price">
          <b>{need} USDC</b>
          {fiat && <span>≈ {fiat}</span>}
        </div>
        <div className="stepper" aria-label="Pieces">
          <button onClick={() => setPieces((p) => Math.max(1, p - 1))} disabled={pieces <= 1} aria-label="One fewer">−</button>
          <span>{pieces}</span>
          <button onClick={() => setPieces((p) => Math.min(Math.min(5, left), p + 1))} disabled={pieces >= Math.min(5, left)} aria-label="One more">+</button>
        </div>
      </div>

      {!wallet.publicKey ? (
        <>
          <p className="small ink2">Pay in USDC, or with a token you already hold. Any swap happens in the same transaction, so the edition only ever receives USDC.</p>
          <WalletButton label="Connect a wallet to pre-order" />
        </>
      ) : (
        <>
          <div className="stack" style={{ gap: 10 }}>
            <p className="label">Pay with</p>
            {holdings === null ? (
              <p className="small muted">Reading your wallet…</p>
            ) : (
              <ul className="tokens" role="radiogroup" aria-label="Pay with">
                {payable.map((h) => (
                  <li key={h.mint}>
                    <button role="radio" aria-checked={selected === h.mint} className={`token ${selected === h.mint ? "on" : ""}`} onClick={() => setSelected(h.mint)}>
                      {h.imageUrl ? <img src={h.imageUrl} alt="" width={28} height={28} /> : <span className="coin" />}
                      <span className="sym">{h.symbol}</span>
                      <span className="val">
                        <span className="mono">{amount(h.uiAmount)}</span>
                        {h.valueUsd !== null && <span className="mono muted tiny">{usd(h.valueUsd)}</span>}
                      </span>
                    </button>
                  </li>
                ))}
                {payable.length === 0 && <li className="small ink2">Nothing in this wallet can pay {need} USDC yet.</li>}
              </ul>
            )}
            {holdings && holdings.some((h) => !h.payable) && (
              <details className="fine">
                <summary>Why some tokens aren&apos;t offered</summary>
                <ul className="stack" style={{ gap: 4, marginTop: 8 }}>
                  {holdings.filter((h) => !h.payable).map((h) => (
                    <li key={h.mint}>{h.symbol}: {h.why}</li>
                  ))}
                </ul>
                <p style={{ marginTop: 8 }}>
                  A token is offered only if CoinGecko prices it, it has at least {compactUsd(POLICY.minLiquidityUsd)} of liquidity, and you hold enough of it.
                </p>
              </details>
            )}
            {IS_TEST_CHAIN && (
              <button className="btn ghost sm" onClick={faucet} style={{ justifySelf: "start" }}>
                Get 25 test USDC · {IS_DEVNET ? "devnet" : "local chain"} only
              </button>
            )}
          </div>

          {selected && selected !== usdcMint && (
            <div className="quote" aria-live="polite">
              {quoting && !q && <p className="small muted">Finding a fair route…</p>}
              {quoteError && <p className="small warn">{quoteError}</p>}
              {q && (
                <>
                  <p>
                    You pay about <b className="mono">{amount(Number(q.quote.inAmount) / 10 ** q.token.decimals)} {q.token.symbol}</b>
                    <span className="muted small"> · at most {amount(Number(q.quote.otherAmountThreshold) / 10 ** q.token.decimals)}</span>
                  </p>
                  <dl className="facts">
                    <dt>Market value, by CoinGecko</dt>
                    <dd className="mono">{usd(q.verdict.marketValueUsd)} {q.prices.inUsd ? <span className="muted">({usd(q.prices.inUsd)} per {q.token.symbol})</span> : null}</dd>
                    <dt>Over the market</dt>
                    <dd className={q.verdict.ok ? "mono" : "mono warn"}>{pct(q.verdict.premium)} <span className="muted">limit {pct(POLICY.maxPremium)}</span></dd>
                    <dt>Liquidity, by CoinGecko</dt>
                    <dd className="mono">{q.token.liquidityUsd ? compactUsd(q.token.liquidityUsd) : "unknown"}</dd>
                    <dt>Route</dt>
                    <dd>{q.route.join(" → ") || "direct"} <span className="muted small">via Jupiter</span></dd>
                  </dl>
                  {!q.verdict.ok && <p className="small warn">{q.verdict.reason}</p>}
                </>
              )}
            </div>
          )}

          <button className="btn wide" onClick={pay} disabled={!canPay}>
            {status.kind === "working"
              ? status.text
              : selected && selected !== usdcMint
                ? `Swap and pre-order ${pieceNo(edition.sold + 1, edition.maxPieces)}`
                : `Pre-order ${pieceNo(edition.sold + 1, edition.maxPieces)}`}
          </button>
          {status.kind === "error" && <p className="small warn" role="alert">{status.text}</p>}
          <p className="fine">
            If the edition doesn&apos;t fill by its deadline, you get everything back.{source && <> Prices: {source}.</>}
          </p>
        </>
      )}
    </section>
  );
}
