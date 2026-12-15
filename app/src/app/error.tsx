"use client";

import Link from "next/link";
import { dayArt } from "@/lib/day";
import { colourOf } from "@/lib/editions";

/** Something failed while a page was drawn. Nothing on Solana is touched by this: the page just didn't load. */
export default function PageError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="lost">
      <span className="lost-art" style={{ background: colourOf("cherry").backdrop }}>
        <img src={dayArt("cherry", 3, 1000)} alt="The bear, turned away." loading="lazy" />
      </span>
      <div className="stack" style={{ gap: 18 }}>
        <p className="label">That didn&apos;t load</p>
        <h1 className="title">The bear turned away.</h1>
        <p className="lede">The page couldn&apos;t be drawn just now. Your bear, your cards and anything you paid are safe on Solana.</p>
        <div className="row" style={{ marginTop: 6 }}>
          <button className="btn" onClick={() => reset()}>
            Try again
          </button>
          <Link className="btn ghost" href="/">
            Today&apos;s card
          </Link>
        </div>
      </div>
    </section>
  );
}
