"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { EXPLORER } from "@/lib/env";
import { bearArt, bearSrcSet, colourOf, editionMeta } from "@/lib/editions";
import { fetchEdition, type EditionView } from "@/lib/client/studio";
import { date, short, timeLeft, usdc } from "@/lib/format";
import { BuyPanel } from "./BuyPanel";

const STAGE: Record<EditionView["stage"], string> = {
  open: "Taking pre-orders",
  failed: "Didn't fill · refunds open",
  inProduction: "Filled · in production",
  redeemable: "Made · redeemable",
  complete: "Complete",
};

const HELP: Record<EditionView["helpState"], { state: string; line: string }> = {
  locked: { state: "Held", line: "Locked in its own vault until proof is posted and stands. If that doesn't happen by the deadline, it goes back to the buyers." },
  proven: { state: "Proof posted", line: "The proof is public. The money moves only after the review window, so anyone can check it first." },
  released: { state: "Paid", line: "The proof stood through its review window, and the help share went to the named organisation." },
  returning: { state: "Going back to buyers", line: "No proof came by the deadline, so each buyer's help share is on its way back to them." },
};

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function EditionLive({ id }: { id: number }) {
  const { connection } = useConnection();
  const meta = editionMeta(id);
  const c = colourOf(meta?.colour ?? "cherry");
  const [edition, setEdition] = useState<EditionView | null | undefined>(undefined);
  const [termsOk, setTermsOk] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);

  // A failed read is asked again, and a refresh that still fails keeps what's already shown: only an answer from
  // Solana that the edition doesn't exist says so.
  const [unreachable, setUnreachable] = useState(false);
  const load = useCallback(async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        setEdition(await fetchEdition(connection, id));
        setUnreachable(false);
        return;
      } catch {
        if (attempt < 3) await new Promise((ok) => setTimeout(ok, 2000));
      }
    }
    setUnreachable(true);
  }, [connection, id]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      load();
      setNow(Date.now() / 1000);
    }, 15_000);
    return () => clearInterval(t);
  }, [load]);

  // The terms are checked once per hash. A file that can't be fetched shows nothing rather than a false mismatch.
  const termsHash = edition?.termsHash;
  useEffect(() => {
    if (!termsHash || !meta) return;
    fetch(meta.terms)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then(sha256Hex)
      .then((h) => setTermsOk(h === termsHash))
      .catch(() => setTermsOk(null));
  }, [termsHash, meta]);

  const art = (
    <div className="ed-art">
      <img src={bearArt(c.key)} srcSet={bearSrcSet(c.key)} sizes="(min-width: 980px) 55vw, 100vw" alt={`The unimpressed bear in ${c.name.toLowerCase()}.`} />
      <p className="tagline">{meta?.kind === "test" ? `Edition 001 in ${c.name.toLowerCase()}, shown for the test run · nothing is made` : `${c.name} · rendered preview`}</p>
    </div>
  );

  if (edition === undefined || edition === null) {
    return (
      <div className="ed" style={{ "--art-bg": c.backdrop } as React.CSSProperties}>
        {art}
        <div className="ed-info">
          <header className="ed-head">
            <p className="label">{meta?.kind === "test" ? "T1 · on a test chain" : "Edition"}</p>
            <h1 className="title">{meta?.title ?? `Edition ${id}`}</h1>
            <p className="muted" aria-live="polite">
              {edition === null ? "This edition isn't on this network yet." : unreachable ? "Solana didn't answer just now." : "Reading the edition from Solana…"}
            </p>
          </header>
          {unreachable && edition === undefined && (
            <button className="btn" style={{ justifySelf: "start" }} onClick={() => { setUnreachable(false); load(); }}>
              Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const width = String(edition.maxPieces).length;
  const pad = (n: number) => String(n).padStart(width, "0");
  const filledPct = Math.min(100, (edition.sold / edition.maxPieces) * 100);
  const minPct = (edition.minPieces / edition.maxPieces) * 100;
  const open = edition.stage === "open";
  const releasableAt = edition.proofPostedAt + edition.reviewSecs;
  const help = HELP[edition.helpState];

  return (
    <div className="ed" style={{ "--art-bg": c.backdrop } as React.CSSProperties}>
      {art}
      <div className="ed-info">
        <header className="ed-head">
          <div className="chips">
            {meta?.kind === "test" && <span className="chip solid">Test run</span>}
            <span className="chip">
              <i className={`dot ${open ? "live" : ""}`} /> {STAGE[edition.stage]}
            </span>
          </div>
          {meta?.kind === "test" && <p className="label">T1 · on a test chain</p>}
          <h1 className="title">{meta?.title ?? `Edition ${id}`}</h1>
          {meta && <p className="body">{meta.line}</p>}
        </header>

        <div className="next">
          <p className="label">{open ? "The next number" : "Reserved"}</p>
          <p className="next-no">
            {pad(open ? Math.min(edition.sold + 1, edition.maxPieces) : edition.sold)}
            <small>/ {edition.maxPieces}</small>
          </p>
        </div>

        <div className="progress">
          <div className="meter" aria-label={`${edition.sold} of ${edition.maxPieces} reserved; it needs ${edition.minPieces}`}>
            <div className="fill" style={{ width: `${filledPct}%` }} />
            <div className="min" style={{ left: `${minPct}%` }} />
          </div>
          <div className="progress-facts">
            <span>
              <b className="tnum">{edition.sold}</b> of {edition.maxPieces} reserved
              <span className="muted">
                {" · "}
                {edition.sold >= edition.minPieces ? `minimum of ${edition.minPieces} reached` : `needs ${edition.minPieces - edition.sold} more to go ahead`}
              </span>
            </span>
            {open && <span className="mono">{timeLeft(edition.deadline, now)} left</span>}
          </div>
        </div>

        <BuyPanel edition={edition} onBought={load} />

        <section className="block">
          <p className="label">Where each {usdc(edition.price)} goes</p>
          <div className="split-bar" aria-hidden>
            <i className="prod" style={{ flex: edition.production }} />
            <i className="help" style={{ flex: edition.help }} />
            <i className="res" style={{ flex: edition.reserve }} />
          </div>
          <div className="legend">
            <span><i className="prod" />Making it<b>{usdc(edition.production)}</b></span>
            <span><i className="help" />Help<b>{usdc(edition.help)}</b></span>
            <span><i className="res" />Reserve<b>{usdc(edition.reserve)}</b></span>
          </div>
          <p className="fine">Set in the code on Solana when the edition was made, with no way to edit it. The reserve covers damage, losses and refunds until every piece has shipped.</p>
        </section>

        <section className="block">
          <div className="block-head">
            <p className="label">The help share</p>
            <span className="chip">{help.state}</span>
          </div>
          <p className="held-amt">{usdc(edition.helpVaultBalance)}</p>
          <p className="small ink2">{help.line}</p>
          <dl className="facts">
            <dt>Paid only to</dt>
            <dd className="mono">
              <a href={EXPLORER("address", edition.deliveryPayee)} target="_blank" rel="noreferrer">{short(edition.deliveryPayee)}</a>
            </dd>
            <dt>Proof due by</dt>
            <dd>{date(edition.deliveryDeadline)}</dd>
            <dt>Review window</dt>
            <dd>{Math.round(edition.reviewSecs / 3600)} hours after the proof</dd>
            {edition.helpState === "proven" && (
              <>
                <dt>Proof</dt>
                <dd>
                  <a href={edition.proofUri} target="_blank" rel="noreferrer">See the proof</a> · releasable {date(releasableAt)}
                </dd>
              </>
            )}
          </dl>
          {meta && <p className="fine">{meta.delivery}</p>}
        </section>

        <section className="block">
          <p className="label">Terms and accounts</p>
          <dl className="facts">
            <dt>Terms</dt>
            <dd>
              <a href={meta?.terms} target="_blank" rel="noreferrer">Read them</a>
              {termsOk === true && <span className="muted"> · match the hash on Solana</span>}
              {termsOk === false && <span className="warn"> · don&apos;t match the hash on Solana</span>}
            </dd>
            <dt>Edition account</dt>
            <dd className="mono">
              <a href={EXPLORER("address", edition.address)} target="_blank" rel="noreferrer">{short(edition.address)}</a>
            </dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
