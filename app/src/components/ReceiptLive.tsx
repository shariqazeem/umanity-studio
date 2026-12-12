"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { EXPLORER } from "@/lib/env";
import { editionMeta } from "@/lib/editions";
import { explain, sendSimple } from "@/lib/client/send";
import { fetchEdition, fetchReceipt, refundInstruction, returnHelpInstruction, studioProgram, type EditionView, type ReceiptView } from "@/lib/client/studio";
import { date, pieceNo, short, usdc } from "@/lib/format";
import { WalletButton } from "./WalletButton";

function stateOf(r: ReceiptView, e: EditionView) {
  if (r.refunded) return { name: "Refunded", note: "The edition didn't fill. The full price went back to the buyer." };
  if (e.stage === "failed") return { name: "Refund due", note: "The edition didn't fill. Anyone can send this receipt its full refund." };
  if (e.stage === "open") return { name: "Reserved", note: "Your number is held. If the edition doesn't fill by its deadline, you get everything back." };
  if (e.stage === "inProduction") return { name: "In production", note: "The edition filled and is being made." };
  if (r.fulfilled) return { name: "Fulfilled", note: "This piece has been delivered." };
  return { name: "Redeemable", note: "The pieces are made and numbered." };
}

function helpOf(r: ReceiptView, e: EditionView) {
  const share = usdc(e.help * r.pieces);
  if (r.refunded) return `${share} came back with the refund.`;
  if (r.helpReturned) return `${share} went back to the buyer: no delivery was proven in time.`;
  if (e.helpState === "released") return `${share} went to the delivery, after its proof stood for the review window.`;
  if (e.helpState === "proven") return `${share} is held. Proof is posted and its review window is running.`;
  if (e.helpState === "returning") return `${share} is due back: no proof came by the deadline.`;
  return `${share} is held in the edition's help vault until a delivery is proven, or it comes back.`;
}

export function ReceiptLive({ address }: { address: string }) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [receipt, setReceipt] = useState<ReceiptView | null | undefined>(undefined);
  const [edition, setEdition] = useState<EditionView | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      new PublicKey(address);
      const r = await fetchReceipt(connection, address);
      setReceipt(r);
      if (r) {
        const e = await studioProgram(connection).account.edition.fetch(new PublicKey(r.edition));
        setEdition(await fetchEdition(connection, e.id.toNumber()));
      }
    } catch {
      setReceipt(null);
    }
  }, [connection, address]);

  useEffect(() => {
    load();
  }, [load]);

  if (receipt === undefined) return <p className="muted">Reading the receipt from Solana…</p>;
  if (receipt === null || !edition) return <p className="muted">No receipt at this address.</p>;

  const meta = editionMeta(edition.id);
  const state = stateOf(receipt, edition);
  const last = receipt.firstNumber + receipt.pieces - 1;
  const now = Date.now() / 1000;
  const canRefund = edition.stage === "failed" && !receipt.refunded;
  const canReturn =
    ["inProduction", "redeemable", "complete"].includes(edition.stage) &&
    (edition.helpState === "locked" || edition.helpState === "returning") &&
    now > edition.deliveryDeadline &&
    !receipt.helpReturned &&
    !receipt.refunded;

  async function act(kind: "refund" | "return") {
    setError("");
    setBusy(kind);
    try {
      const ix = kind === "refund" ? await refundInstruction(connection, receipt!) : await returnHelpInstruction(connection, receipt!);
      await sendSimple(connection, wallet, [ix]);
      await load();
    } catch (e) {
      setError(explain((e as Error).message));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="receipt stack">
      <p className="eyebrow">{meta?.name ?? `Edition ${edition.id}`} · receipt</p>
      <h1>
        {pieceNo(receipt.firstNumber, edition.maxPieces)}
        {receipt.pieces > 1 ? `–${String(last).padStart(String(edition.maxPieces).length, "0")}` : ""}
        <span className="muted"> / {edition.maxPieces}</span>
      </h1>
      <p className="tag">{state.name}</p>
      <p>{state.note}</p>
      <p>{helpOf(receipt, edition)}</p>
      <dl className="facts small">
        <dt>Paid</dt>
        <dd className="mono">{usdc(receipt.paid)}</dd>
        <dt>Reserved</dt>
        <dd>{date(receipt.reservedAt)}</dd>
        <dt>Holder</dt>
        <dd className="mono"><a href={EXPLORER("address", receipt.buyer)} target="_blank" rel="noreferrer">{short(receipt.buyer)}</a></dd>
        <dt>Receipt account</dt>
        <dd className="mono"><a href={EXPLORER("address", receipt.address)} target="_blank" rel="noreferrer">{short(receipt.address)}</a></dd>
      </dl>
      {(canRefund || canReturn) &&
        (wallet.publicKey ? (
          <div className="row">
            {canRefund && <button className="btn" disabled={!!busy} onClick={() => act("refund")}>{busy ? "Sending…" : `Send the refund of ${usdc(receipt.paid)}`}</button>}
            {canReturn && <button className="btn" disabled={!!busy} onClick={() => act("return")}>{busy ? "Sending…" : `Send back the help share`}</button>}
          </div>
        ) : (
          <WalletButton label="Connect a wallet to send it" />
        ))}
      {error && <p className="warn" role="alert">{error}</p>}
      <p className="small"><Link href={`/editions/${meta?.slug ?? edition.id}`}>Back to the edition</Link></p>
    </div>
  );
}
