"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { EXPLORER } from "@/lib/env";
import { colourOf, editionMeta } from "@/lib/editions";
import { explain, sendSimple } from "@/lib/client/send";
import { fetchEdition, fetchReceipt, refundInstruction, returnHelpInstruction, studioProgram, type EditionView, type ReceiptView } from "@/lib/client/studio";
import { date, short, usdc } from "@/lib/format";
import { Card } from "./Card";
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
  if (r.helpReturned) return `${share} went back to the buyer: no proof stood in time.`;
  if (e.helpState === "released") return `${share} went to the named organisation, after its proof stood for the review window.`;
  if (e.helpState === "proven") return `${share} is held. Proof is posted and its review window is running.`;
  if (e.helpState === "returning") return `${share} is due back: no proof came by the deadline.`;
  return `${share} is held in the edition's help vault until its proof stands, or it comes back.`;
}

export function ReceiptLive({ address }: { address: string }) {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [receipt, setReceipt] = useState<ReceiptView | null>(null);
  const [edition, setEdition] = useState<EditionView | null>(null);
  const [status, setStatus] = useState<"reading" | "ready" | "missing" | "unreachable">("reading");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  // The receipt and its edition arrive together, so the page never shows one without the other. A receipt made
  // seconds ago can lag on the node that answers, so a miss is asked again before the page says there's none.
  // A refresh that fails keeps what's already shown.
  const load = useCallback(async () => {
    try {
      new PublicKey(address);
    } catch {
      setStatus("missing");
      return;
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetchReceipt(connection, address);
        if (r) {
          const e = await studioProgram(connection).account.edition.fetch(new PublicKey(r.edition));
          const view = await fetchEdition(connection, e.id.toNumber());
          if (view) {
            setReceipt(r);
            setEdition(view);
            setStatus("ready");
            return;
          }
        }
        if (attempt === 3) setStatus((s) => (s === "ready" ? s : "missing"));
      } catch {
        if (attempt === 3) setStatus((s) => (s === "ready" ? s : "unreachable"));
      }
      if (attempt < 3) await new Promise((ok) => setTimeout(ok, 2000));
    }
  }, [connection, address]);

  useEffect(() => {
    load();
  }, [load]);

  if (status === "reading")
    return (
      <div className="rc" aria-busy="true">
        <div className="rc-card">
          <div className="slot" />
        </div>
        <div className="rc-info">
          <p className="label">Receipt</p>
          <p className="muted">Reading the receipt from Solana…</p>
        </div>
      </div>
    );
  if (status === "missing")
    return (
      <div className="page" style={{ maxWidth: 640 }}>
        <div className="stack">
          <p className="label">Receipt</p>
          <h1 className="h2">No receipt at this address.</h1>
          <p className="ink2">Check the link. A receipt made seconds ago can take a moment to show: reload to look again.</p>
        </div>
        <div className="row">
          <Link className="btn" href="/me">
            Your shelf
          </Link>
          <Link className="btn ghost" href="/editions/001">
            Edition 001
          </Link>
        </div>
      </div>
    );
  if (status === "unreachable" || !receipt || !edition)
    return (
      <div className="page" style={{ maxWidth: 640 }}>
        <div className="stack">
          <p className="label">Receipt</p>
          <h1 className="h2">Solana didn&apos;t answer just now.</h1>
          <p className="ink2">The receipt is safe on Solana. This page just couldn&apos;t read it.</p>
        </div>
        <button
          className="btn"
          style={{ justifySelf: "start" }}
          onClick={() => {
            setStatus("reading");
            load();
          }}
        >
          Try again
        </button>
      </div>
    );

  const meta = editionMeta(edition.id);
  const colour = colourOf(meta?.colour ?? "cherry");
  const state = stateOf(receipt, edition);
  const last = receipt.firstNumber + receipt.pieces - 1;
  const width = String(edition.maxPieces).length;
  const pad = (n: number) => String(n).padStart(width, "0");
  const now = Date.now() / 1000;
  const canRefund = edition.stage === "failed" && !receipt.refunded;
  const canReturn =
    ["inProduction", "redeemable", "complete"].includes(edition.stage) &&
    (edition.helpState === "locked" || edition.helpState === "returning") &&
    now > edition.deliveryDeadline &&
    !receipt.helpReturned &&
    !receipt.refunded;
  const failedPath = receipt.refunded || edition.stage === "failed";
  const steps = failedPath ? ["Reserved", "Didn't fill", "Refunded"] : ["Reserved", "In production", "Redeemable", "Fulfilled"];
  const at = failedPath
    ? receipt.refunded ? 2 : 1
    : receipt.fulfilled ? 3 : edition.stage === "open" ? 0 : edition.stage === "inProduction" ? 1 : 2;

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
    <div className="rc">
      <div className="rc-card">
        <Card colour={colour.key} number={pad(receipt.firstNumber)} of={String(edition.maxPieces)} edition={meta?.kind === "test" ? "T1 · test" : `Ed. ${pad(edition.id)}`} note={meta?.kind === "test" ? "Test" : undefined} dim={receipt.refunded} priority />
      </div>
      <div className="rc-info">
        <header className="stack" style={{ gap: 16 }}>
          <div className="row">
            {meta?.kind === "test" && <span className="chip solid">Test run</span>}
            <span className="chip">{state.name}</span>
          </div>
          <p className="label">{meta?.kind === "test" ? "T1 · test run · nothing is made" : `${meta?.title ?? `Edition ${edition.id}`} · ${colour.name}`}</p>
          <h1 className="next-no">
            {pad(receipt.firstNumber)}
            {receipt.pieces > 1 ? `–${pad(last)}` : ""}
            <small>/ {edition.maxPieces}</small>
          </h1>
          <p className="lede">{state.note}</p>
        </header>

        <ol className="steps" aria-label="Where this piece is">
          {steps.map((name, i) => (
            <li key={name} className={`step ${i < at ? "done" : i === at ? "now" : ""}`}>
              <i />
              <p>{name}</p>
            </li>
          ))}
        </ol>

        <section className="block">
          <p className="label">Its help share</p>
          <p className="ink2">{helpOf(receipt, edition)}</p>
        </section>

        {(canRefund || canReturn) && (
          <section className="block">
            {wallet.publicKey ? (
              <div className="row">
                {canRefund && <button className="btn" disabled={!!busy} onClick={() => act("refund")}>{busy ? "Sending…" : `Send the refund of ${usdc(receipt.paid)}`}</button>}
                {canReturn && <button className="btn" disabled={!!busy} onClick={() => act("return")}>{busy ? "Sending…" : "Send back the help share"}</button>}
              </div>
            ) : (
              <WalletButton label="Connect a wallet to send it" />
            )}
            {error && <p className="small warn" role="alert">{error}</p>}
          </section>
        )}

        <section className="block">
          <p className="label">The record</p>
          <dl className="facts">
            <dt>Paid</dt>
            <dd className="mono">{usdc(receipt.paid)}</dd>
            <dt>Reserved</dt>
            <dd>{date(receipt.reservedAt)}</dd>
            <dt>Holder</dt>
            <dd className="mono"><a href={EXPLORER("address", receipt.buyer)} target="_blank" rel="noreferrer">{short(receipt.buyer)}</a></dd>
            <dt>Receipt account</dt>
            <dd className="mono"><a href={EXPLORER("address", receipt.address)} target="_blank" rel="noreferrer">{short(receipt.address)}</a></dd>
          </dl>
        </section>

        <p className="small">
          <Link href={`/editions/${meta?.slug ?? edition.id}`}>
            <span className="arrow">←</span> Back to the edition
          </Link>
        </p>
      </div>
    </div>
  );
}
