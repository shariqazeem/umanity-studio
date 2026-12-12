import { MyReceipts } from "@/components/MyReceipts";

export default function Page() {
  return (
    <div className="page">
      <header className="stack" style={{ gap: 20 }}>
        <p className="label">Your cards</p>
        <h1 className="title">Everything you&apos;ve pre-ordered.</h1>
        <p className="lede">Each card is a receipt on Solana. Open one to see where it is, and where its help share is.</p>
      </header>
      <MyReceipts />
    </div>
  );
}
