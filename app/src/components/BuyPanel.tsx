"use client";

import Link from "next/link";
import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { EXPLORER } from "@/lib/env";
import { explain, payWithSwap, payWithUsdc } from "@/lib/client/send";
import type { EditionView } from "@/lib/client/studio";
import { useLocalPrice } from "@/lib/client/fiat";
import { useNow } from "@/lib/client/hooks";
import { pieceNo } from "@/lib/format";
import { PayWith, usePayWith } from "./PayWith";
import { WalletButton } from "./WalletButton";

type Status =
  | { kind: "idle" }
  | { kind: "working"; text: string }
  | { kind: "done"; receipt: string; signature: string; number: number }
  | { kind: "error"; text: string };

export function BuyPanel({ edition, onBought }: { edition: EditionView; onBought: () => void }) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const local = useLocalPrice();
  const now = useNow();
  const [pieces, setPieces] = useState(1);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const needBase = Math.round(edition.price * 1e6) * pieces;
  const pay = usePayWith(needBase);
  const need = pay.need;
  const left = edition.maxPieces - edition.sold;
  // Until the browser's clock is read, the deadline is left to the chain's own stage.
  const open = edition.stage === "open" && (!now || now / 1000 < edition.deadline) && left > 0;

  async function buy() {
    if (!wallet.publicKey || !pay.selected) return;
    try {
      setStatus({ kind: "working", text: "Approve it in your wallet…" });
      const result =
        pay.swapping && pay.quote
          ? await payWithSwap(connection, wallet, edition.id, pieces, pay.quote.quote)
          : await payWithUsdc(connection, wallet, edition.id, pieces);
      setStatus({ kind: "done", receipt: result.receipt, signature: result.signature, number: result.firstNumber });
      onBought();
      pay.reload();
    } catch (e) {
      setStatus({ kind: "error", text: explain((e as Error).message ?? String(e)) });
    }
  }

  async function faucet() {
    setStatus({ kind: "working", text: "Sending test USDC…" });
    await fetch("/api/faucet", { method: "POST", body: JSON.stringify({ to: wallet.publicKey?.toBase58() }) });
    setStatus({ kind: "idle" });
    pay.reload();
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

  const canPay = pay.ready && status.kind !== "working" && !pay.quoting;
  const fiat = local(need);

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
          <PayWith pay={pay} faucet={faucet} />

          <button className="btn wide" onClick={buy} disabled={!canPay}>
            {status.kind === "working"
              ? status.text
              : pay.swapping
                ? `Swap and pre-order ${pieceNo(edition.sold + 1, edition.maxPieces)}`
                : `Pre-order ${pieceNo(edition.sold + 1, edition.maxPieces)}`}
          </button>
          {status.kind === "error" && <p className="small warn" role="alert">{status.text}</p>}
          <p className="fine">
            If the edition doesn&apos;t fill by its deadline, you get everything back.{pay.source && <> Prices: {pay.source}.</>}
          </p>
        </>
      )}
    </section>
  );
}
