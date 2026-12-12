import Link from "next/link";

export default function Home() {
  return (
    <div className="stack home">
      <p className="eyebrow">Umanity Studio</p>
      <h1>Limited editions, sold as pre-orders. A fixed share of every piece is held for one real delivery of help.</h1>
      <p className="lede">
        If an edition doesn&apos;t fill, every buyer gets everything back. The help share moves only when the delivery is proven on film,
        or it goes back to the buyers. A Solana program holds the money and enforces both. No key can send it anywhere else.
      </p>
      <div className="row">
        <Link className="btn" href="/editions/t1">Try the test edition: 1 USDC</Link>
      </div>
      <p className="small muted">Edition 001 is in design. It opens for pre-orders only after the press proof exists.</p>
    </div>
  );
}
