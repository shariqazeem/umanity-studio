"use client";

import Link from "next/link";
import { useState } from "react";
import { BEAR, bearArt, bearSrcSet, colourOf } from "@/lib/editions";
import { Card } from "./Card";

const HOW = [
  "Pick a colour and pre-order in your own money. Your number is yours straight away.",
  "If the run fills by its deadline, the family press prints the cards and ships them.",
  "If it doesn't fill, everyone gets everything back.",
  "A fixed share of every card waits for one real delivery of help, and is paid only on proof.",
];

/** Edition 001 before it's on Solana: the art, the colours and the card, labelled as a preview. */
export function EditionPreview() {
  const [key, setKey] = useState("cherry");
  const c = colourOf(key);

  return (
    <div className="ed" style={{ "--art-bg": c.backdrop } as React.CSSProperties}>
      <div className="ed-art">
        {BEAR.map((b) => (
          <img
            key={b.key}
            src={bearArt(b.key)}
            srcSet={bearSrcSet(b.key)}
            sizes="(min-width: 980px) 55vw, 100vw"
            alt={b.key === key ? `The unimpressed bear in ${b.name.toLowerCase()}.` : ""}
            aria-hidden={b.key !== key}
            style={{ opacity: b.key === key ? 1 : 0 }}
          />
        ))}
        <p className="tagline">{c.name} · rendered preview</p>
      </div>

      <div className="ed-info">
        <header className="ed-head">
          <div className="chips">
            <span className="chip solid">Preview</span>
            <span className="chip">Pre-orders open after the press proof</span>
          </div>
          <p className="label">Edition 001</p>
          <h1 className="title">The unimpressed bear</h1>
          <p className="body">
            Round, chubby, hugging its belly, one brow up. It never smiles. Numbered, foil-stamped cards in six colours, each with its twin on
            Solana.
          </p>
        </header>

        <section className="block">
          <div className="block-head">
            <p className="label">Colour</p>
            <span className="small">{c.name}{c.metal ? " · the smallest run" : ""}</span>
          </div>
          <div className="swatches" role="radiogroup" aria-label="Colour">
            {BEAR.map((b) => (
              <button
                key={b.key}
                role="radio"
                aria-checked={b.key === key}
                aria-label={b.name}
                title={b.name}
                className={`swatch ${b.metal ? "metal" : ""}`}
                style={{ "--c": b.swatch } as React.CSSProperties}
                onClick={() => setKey(b.key)}
              />
            ))}
          </div>
          <p className="fine">You choose your colour, and nothing is random. The gold is the smallest run and is sold in the open, like the rest.</p>
        </section>

        <section className="block">
          <p className="label">The card</p>
          <div className="preview-card">
            <Card colour={c.key} number="042" edition="Ed. 001" />
            <dl className="facts">
              <dt>Size</dt>
              <dd>63 × 88 mm</dd>
              <dt>Number</dt>
              <dd>Foil-stamped</dd>
              <dt>Back</dt>
              <dd>The edition, the number and a code that opens its record</dd>
              <dt>Twin</dt>
              <dd>A receipt on Solana, shown as this card</dd>
            </dl>
          </div>
          <p className="fine">An example. Numbers go out in the order pre-orders arrive.</p>
        </section>

        <section className="block">
          <p className="label">When pre-orders open</p>
          <ol className="how">
            {HOW.map((line, i) => (
              <li key={line}>
                <span className="rule-no">0{i + 1}</span>
                <p className="ink2">{line}</p>
              </li>
            ))}
          </ol>
          <Link className="btn" href="/editions/t1" style={{ justifySelf: "start" }}>
            Try the whole flow in the test run <span className="arrow">→</span>
          </Link>
        </section>
      </div>
    </div>
  );
}
