"use client";

import Link from "next/link";
import { useState } from "react";
import { BEAR, bearArt, bearSrcSet, colourOf } from "@/lib/editions";
import { Card } from "./Card";
import { IS_TEST_CHAIN } from "@/lib/env";

const HOW = [
  "Pick a colour and pre-order. Your number is yours straight away, and your money is held by code on Solana, not by us.",
  "If enough people pre-order by the deadline, we print the cards and ship them.",
  "If not, the code sends everyone their money back, in full.",
  "A fixed share of every card, named before pre-orders open, is set aside for one organisation and paid only on proof.",
];

/** A rendered shot of the printed card, in two widths. */
function Shot({ name, widths, ratio, caption, note, wide, alt }: { name: string; widths: [number, number]; ratio: string; caption: string; note?: string; wide?: boolean; alt: string }) {
  const [s, l] = widths;
  return (
    <figure className={`shot${wide ? " wide" : ""}`}>
      <div className="frame" style={{ aspectRatio: ratio }}>
        <img
          src={`/editions/001/card/${name}-${s}.webp`}
          srcSet={`/editions/001/card/${name}-${s}.webp ${s}w, /editions/001/card/${name}-${l}.webp ${l}w`}
          sizes={wide ? "(min-width: 760px) 92vw, 100vw" : "(min-width: 760px) 46vw, 100vw"}
          alt={alt}
          loading="lazy"
        />
      </div>
      <figcaption>
        {caption}
        {note && <span>{note}</span>}
      </figcaption>
    </figure>
  );
}

/** Edition 001 before it's on Solana: the art, the colours and the card, labelled as a preview. */
export function EditionPreview() {
  const [key, setKey] = useState("cherry");
  const c = colourOf(key);
  // the close-ups exist in cherry and in gold; other colours borrow cherry's and say so
  const alt = c.metal ? c : colourOf("cherry");
  const shownIn = alt.key === c.key ? undefined : `Shown in ${alt.name.toLowerCase()}`;

  return (
    <>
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
              <span className="label">Edition 001</span>
            </div>
            <h1 className="title">The unimpressed bear</h1>
            <p className="body">
              Round, chubby, hugging its belly, one brow up. It never smiles. A real card, numbered in foil, in six colours, each with a matching
              card on Solana.
            </p>
          </header>

          <section className="buy soon" aria-label="Pre-orders">
            <div className="stack" style={{ gap: 6 }}>
              <p className="h3">Pre-orders open soon</p>
              <p className="small ink2">Nothing to pay yet. Until then, today&apos;s card is free to collect until midnight UTC.</p>
            </div>
            <Link className="btn" href="/#collect" prefetch={false}>
              Collect today&apos;s card <span className="arrow">→</span>
            </Link>
          </section>

          <section className="block">
            <div className="block-head">
              <p className="label">Colour</p>
              <span className="small">{c.name}{c.metal ? " · the smallest run" : ""}</span>
            </div>
            <div className="swatches pick" role="radiogroup" aria-label="Colour">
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
                <dt>On Solana</dt>
                <dd>A matching card on Solana, in your name: your receipt</dd>
              </dl>
            </div>
            <p className="fine">
              An example. Numbers go out in the order pre-orders arrive. <a href="#made-title">See it printed</a>
            </p>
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
            {IS_TEST_CHAIN && (
              <Link className="btn" href="/editions/t1" style={{ justifySelf: "start" }}>
                Try the whole flow in the test run <span className="arrow">→</span>
              </Link>
            )}
          </section>
        </div>
      </div>

      <section className="made" aria-labelledby="made-title">
        <header className="made-head">
          <p className="label">The printed card</p>
          <h2 className="h2" id="made-title">What comes in the post.</h2>
          <p className="lede">
            Thick card with a soft-touch finish. The bear under spot gloss, your number stamped in foil, the edges painted in the bear&rsquo;s colour. It
            travels in a paper sleeve inside a rigid black mailer.
          </p>
        </header>
        <div className="made-grid">
          <Shot
            name={`hero-${c.key}`}
            widths={[800, 1600]}
            ratio="4 / 5"
            caption={`${c.name}, No. 042`}
            note="An example number"
            alt={`The ${c.name.toLowerCase()} card, number 042 in foil, lying on a ${c.name.toLowerCase()} ground.`}
          />
          <Shot
            name={`arrival-${c.key}`}
            widths={[800, 1600]}
            ratio="4 / 5"
            caption="In a paper sleeve, in a rigid mailer"
            alt={`The ${c.name.toLowerCase()} card resting on its opened black mailer, with its paper sleeve and a round ${c.name.toLowerCase()} seal.`}
          />
          <Shot
            name={`pair-${alt.key}`}
            widths={[1000, 2000]}
            ratio="10 / 7"
            caption="Front and back"
            note={shownIn}
            alt="The card's front and back side by side. The back names the edition, colour and number, with a code that opens its record."
          />
          <Shot
            name={`detail-${alt.key}`}
            widths={[800, 1600]}
            ratio="10 / 7"
            caption={alt.metal ? "The number, in gold foil" : "The number, in foil"}
            note={shownIn}
            alt="A close-up of the number 042 stamped in foil, the bear soft behind it."
          />
          <Shot
            name="row"
            widths={[1300, 2600]}
            ratio="2600 / 1100"
            wide
            caption="All six colours"
            note="Gold is the smallest run"
            alt="Six cards in a row: cherry, sky, butter, mint, caramel and gold."
          />
        </div>
        <p className="fine">Renders, shown as a preview. The real cards are made to this spec once enough people pre-order.</p>
      </section>
    </>
  );
}
