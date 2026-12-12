"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { EXPLORER } from "@/lib/env";
import { editionMeta } from "@/lib/editions";
import { fetchEdition, type EditionView } from "@/lib/client/studio";
import { date, short, timeLeft, usdc } from "@/lib/format";
import { BuyPanel } from "./BuyPanel";

const STAGE: Record<EditionView["stage"], string> = {
  open: "Taking pre-orders",
  failed: "Didn't fill: refunds open",
  inProduction: "Filled: in production",
  redeemable: "Made: redeemable",
  complete: "Complete",
};

const HELP: Record<EditionView["helpState"], string> = {
  locked: "Held, waiting for proof",
  proven: "Proof posted, review window running",
  released: "Paid to the delivery",
  returning: "No proof by the deadline: going back to buyers",
};

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function EditionLive({ id }: { id: number }) {
  const { connection } = useConnection();
  const meta = editionMeta(id);
  const [edition, setEdition] = useState<EditionView | null | undefined>(undefined);
  const [termsOk, setTermsOk] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);

  const load = useCallback(async () => {
    try {
      setEdition(await fetchEdition(connection, id));
    } catch {
      setEdition(null);
    }
  }, [connection, id]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      load();
      setNow(Date.now() / 1000);
    }, 15_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!edition || !meta) return;
    fetch(meta.terms)
      .then((r) => r.text())
      .then(sha256Hex)
      .then((h) => setTermsOk(h === edition.termsHash))
      .catch(() => setTermsOk(false));
  }, [edition, meta]);

  if (edition === undefined) return <p className="muted">Reading the edition from Solana…</p>;
  if (edition === null) return <p className="muted">This edition isn&apos;t on this network yet.</p>;

  const filledPct = Math.min(100, (edition.sold / edition.maxPieces) * 100);
  const minPct = (edition.minPieces / edition.maxPieces) * 100;
  const releasableAt = edition.proofPostedAt + edition.reviewSecs;

  return (
    <div className="edition">
      <header className="stack">
        {meta?.kind === "test" && <p className="tag">Test edition</p>}
        <h1>{meta?.name ?? `Edition ${id}`}</h1>
        {meta && <p className="lede">{meta.line}</p>}
      </header>

      <div className="grid">
        <div className="stack">
          <section className="panel">
            <p className="eyebrow">{STAGE[edition.stage]}</p>
            <div className="meter" aria-label={`${edition.sold} of ${edition.maxPieces} reserved`}>
              <div className="fill" style={{ width: `${filledPct}%` }} />
              <div className="min" style={{ left: `${minPct}%` }} title={`Minimum: ${edition.minPieces}`} />
            </div>
            <p className="row between small">
              <span><b className="mono">{edition.sold}</b> of {edition.maxPieces} reserved · needs {edition.minPieces}</span>
              {edition.stage === "open" && <span className="mono">{timeLeft(edition.deadline, now)} left</span>}
            </p>
          </section>

          <section className="panel">
            <p className="eyebrow">Where each {usdc(edition.price)} goes</p>
            <div className="split">
              <span style={{ flex: edition.production }} className="prod">Production {usdc(edition.production)}</span>
              <span style={{ flex: edition.help }} className="help">Help {usdc(edition.help)}</span>
              <span style={{ flex: edition.reserve }} className="res">Reserve {usdc(edition.reserve)}</span>
            </div>
            <p className="small muted">Fixed in the program when the edition was made. Nobody can change it.</p>
          </section>

          <section className="panel">
            <p className="eyebrow">The help share</p>
            <p className="big mono">{usdc(edition.helpVaultBalance)}</p>
            <p>{HELP[edition.helpState]}</p>
            <dl className="facts small">
              <dt>Paid only to</dt>
              <dd className="mono"><a href={EXPLORER("address", edition.deliveryPayee)} target="_blank" rel="noreferrer">{short(edition.deliveryPayee)}</a></dd>
              <dt>Proof due by</dt>
              <dd>{date(edition.deliveryDeadline)}</dd>
              <dt>Review window</dt>
              <dd>{Math.round(edition.reviewSecs / 3600)} hours after proof is posted</dd>
              {edition.helpState === "proven" && (
                <>
                  <dt>Proof</dt>
                  <dd><a href={edition.proofUri} target="_blank" rel="noreferrer">The delivery film</a> · releasable {date(releasableAt)}</dd>
                </>
              )}
            </dl>
            {meta && <p className="small muted">{meta.delivery}</p>}
          </section>

          <section className="small muted stack">
            <p>
              Terms: <a href={meta?.terms} target="_blank" rel="noreferrer">read them</a>
              {termsOk === true && " · their sha256 matches the one stored on Solana"}
              {termsOk === false && " · warning: they don't match the hash on Solana"}
            </p>
            <p>
              Edition account <a className="mono" href={EXPLORER("address", edition.address)} target="_blank" rel="noreferrer">{short(edition.address)}</a>
            </p>
          </section>
        </div>

        <BuyPanel edition={edition} onBought={load} />
      </div>
    </div>
  );
}
