import Link from "next/link";
import { dayArt } from "@/lib/day";
import { colourOf } from "@/lib/editions";

export const metadata = { title: "Nothing here · Umanity" };

/** A wrong link: the bear, not looking up, and two ways back. */
export default function NotFound() {
  return (
    <section className="lost">
      <span className="lost-art" style={{ background: colourOf("cherry").backdrop }}>
        <img src={dayArt("cherry", 1, 1000)} alt="The bear, not looking up." loading="lazy" />
      </span>
      <div className="stack" style={{ gap: 18 }}>
        <p className="label">Nothing here</p>
        <h1 className="title">The bear didn&apos;t look up.</h1>
        <p className="lede">This page doesn&apos;t exist, or its day hasn&apos;t happened yet.</p>
        <div className="row" style={{ marginTop: 6 }}>
          <Link className="btn" href="/">
            Today&apos;s card
          </Link>
          <Link className="btn ghost" href="/days">
            The year in bears
          </Link>
        </div>
      </div>
    </section>
  );
}
