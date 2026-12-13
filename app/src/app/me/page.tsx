import { MyBear } from "@/components/MyBear";
import { MyReceipts } from "@/components/MyReceipts";

export default function Page() {
  return (
    <div className="page">
      <header className="stack" style={{ gap: 20 }}>
        <p className="label">Your shelf</p>
        <h1 className="title">Every day you collected, and everything you&apos;ve pre-ordered.</h1>
        <p className="lede">All of it lives on Solana, in your wallet&apos;s name. Open a day to see its record, or a card to see where it is.</p>
      </header>
      <MyBear />
      <div className="stack" style={{ gap: 24 }}>
        <p className="label">Your cards</p>
        <MyReceipts />
      </div>
    </div>
  );
}
