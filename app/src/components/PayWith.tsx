"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import type { Holding } from "@/app/api/holdings/route";
import { HAS_FAUCET, IS_DEVNET, USDC_MINT } from "@/lib/env";
import { POLICY, type Verdict } from "@/lib/policy";
import { amount, compactUsd, pct, usd } from "@/lib/format";

export type Quote = {
  swap: true;
  quote: { inAmount: string; otherAmountThreshold: string; outAmount: string; priceImpactPct: string };
  verdict: Verdict;
  token: { symbol: string; decimals: number; liquidityUsd: number | null };
  prices: { inUsd: number | null; usdcUsd: number };
  safety: { gtScore: number | null; honeypot: string; holders: number | null } | null;
  pools: { name: string; liquidityUsd: number }[];
  route: string[];
};
type QuoteState = Quote | { swap: false } | { error: string };

const USDC = USDC_MINT.toBase58();

/**
 * What the connected wallet can pay `needBase` USDC with: its tokens priced by CoinGecko, the one picked, and for
 * anything but USDC a Jupiter route into exactly that much USDC, checked by the fair-price guard every 20 seconds.
 */
export function usePayWith(needBase: number, enabled = true) {
  const { publicKey } = useWallet();
  const owner = enabled ? (publicKey?.toBase58() ?? "") : "";
  const need = needBase / 1e6;
  const [nonce, setNonce] = useState(0);
  const [read, setRead] = useState<{ key: string; holdings: Holding[]; source: string } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [quoted, setQuoted] = useState<{ key: string; state: QuoteState } | null>(null);

  const holdingsKey = `${owner}:${need}:${nonce}`;
  useEffect(() => {
    if (!owner) return;
    let live = true;
    fetch(`/api/holdings?owner=${owner}&need=${need}`)
      .then((r) => r.json() as Promise<{ holdings?: Holding[]; source?: string }>)
      .then((d) => live && setRead({ key: holdingsKey, holdings: d.holdings ?? [], source: d.source ?? "" }))
      .catch(() => live && setRead({ key: holdingsKey, holdings: [], source: "" }));
    return () => {
      live = false;
    };
  }, [owner, need, holdingsKey]);

  const holdings = owner && read?.key === holdingsKey ? read.holdings : null;
  const payable = holdings?.filter((h) => h.payable) ?? [];
  const selected = payable.some((h) => h.mint === picked) ? picked : (payable[0]?.mint ?? null);
  const swapping = !!selected && selected !== USDC;

  const quoteKey = `${selected}:${needBase}`;
  useEffect(() => {
    if (!swapping) return;
    let live = true;
    const run = () =>
      fetch(`/api/quote?inputMint=${selected}&out=${needBase}`)
        .then((r) => r.json() as Promise<QuoteState>)
        .then((state) => live && setQuoted({ key: quoteKey, state }))
        .catch((e) => live && setQuoted({ key: quoteKey, state: { error: (e as Error).message } }));
    run();
    const t = setInterval(run, 20_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [swapping, selected, needBase, quoteKey]);

  const state = swapping && quoted?.key === quoteKey ? quoted.state : null;
  const quote = state && "swap" in state && state.swap ? state : null;
  return {
    need,
    holdings,
    payable,
    source: read?.source ?? "",
    selected,
    pick: setPicked,
    swapping,
    quoting: swapping && !state,
    quote,
    quoteError: state && "error" in state ? state.error : null,
    /** Ready to pay: USDC on hand, or a route the guard accepts. */
    ready: !!selected && (!swapping || (quote?.verdict.ok ?? false)),
    reload: () => setNonce((n) => n + 1),
  };
}

export type PayWithState = ReturnType<typeof usePayWith>;

/** The token list and, when swapping, the route and CoinGecko's check of it. */
export function PayWith({ pay, faucet, faucetLabel }: { pay: PayWithState; faucet?: () => void; faucetLabel?: string }) {
  const { holdings, payable, selected, need, quote: q } = pay;
  return (
    <>
      <div className="stack" style={{ gap: 10 }}>
        <p className="label">Pay with</p>
        {holdings === null ? (
          <p className="small muted">Reading your wallet…</p>
        ) : (
          <ul className="tokens" role="radiogroup" aria-label="Pay with">
            {payable.map((h) => (
              <li key={h.mint}>
                <button role="radio" aria-checked={selected === h.mint} className={`token ${selected === h.mint ? "on" : ""}`} onClick={() => pay.pick(h.mint)}>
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
              {holdings
                .filter((h) => !h.payable)
                .map((h) => (
                  <li key={h.mint}>
                    {h.symbol}: {h.why}
                  </li>
                ))}
            </ul>
            <p style={{ marginTop: 8 }}>
              A token is offered only if CoinGecko prices it, at least {compactUsd(POLICY.minLiquidityUsd)} of it can be traded (so the price is fair), and you hold enough of it.
            </p>
          </details>
        )}
        {HAS_FAUCET && faucet && (
          <button className="btn ghost sm" onClick={faucet} style={{ justifySelf: "start" }}>
            {faucetLabel ?? `Get 25 test USDC · ${IS_DEVNET ? "devnet" : "local chain"} only`}
          </button>
        )}
      </div>

      {pay.swapping && (
        <div className="quote" aria-live="polite">
          {pay.quoting && <p className="small muted">Finding a fair route…</p>}
          {pay.quoteError && <p className="small warn">{pay.quoteError}</p>}
          {q && (
            <>
              <p>
                You pay about <b className="mono">{amount(Number(q.quote.inAmount) / 10 ** q.token.decimals)} {q.token.symbol}</b>
                <span className="muted small"> · at most {amount(Number(q.quote.otherAmountThreshold) / 10 ** q.token.decimals)}</span>
              </p>
              <dl className="facts">
                <dt>Market value, by CoinGecko</dt>
                <dd className="mono">
                  {usd(q.verdict.marketValueUsd)} {q.prices.inUsd ? <span className="muted">({usd(q.prices.inUsd)} per {q.token.symbol})</span> : null}
                </dd>
                <dt>Over the market</dt>
                <dd className={q.verdict.ok ? "mono" : "mono warn"}>
                  {pct(q.verdict.premium)} <span className="muted">limit {pct(POLICY.maxPremium)}</span>
                </dd>
                <dt>Liquidity, by CoinGecko</dt>
                <dd className="mono">{q.token.liquidityUsd ? compactUsd(q.token.liquidityUsd) : "unknown"}</dd>
                <dt>Route</dt>
                <dd>
                  {q.route.join(" → ") || "direct"} <span className="muted small">via Jupiter</span>
                </dd>
              </dl>
              {!q.verdict.ok && <p className="small warn">{q.verdict.reason}</p>}
            </>
          )}
        </div>
      )}
    </>
  );
}
