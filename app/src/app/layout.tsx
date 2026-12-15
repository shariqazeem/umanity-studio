import type { Metadata } from "next";
import Link from "next/link";
import { DM_Mono, Jost } from "next/font/google";
import { Providers } from "@/components/providers";
import { TopNav } from "@/components/TopNav";
import { EXPLORER, IS_DEVNET, IS_LOCALNET, PROGRAM_ID } from "@/lib/env";
import { short } from "@/lib/format";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Umanity",
  description: "A new bear every day, its mood set by SOL's move. Collect it free on Solana for 24 hours, make the big days foil, and pre-order the bear as a printed card.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const program = PROGRAM_ID.toBase58();
  return (
    <html lang="en" className={`${jost.variable} ${mono.variable}`}>
      <body>
        <Providers>
          {IS_LOCALNET && <p className="bar">Local test chain · nothing here is real money</p>}
          {IS_DEVNET && <p className="bar">Solana devnet · nothing here is real money</p>}
          <header className="top">
            <Link href="/" className="wordmark top-mark">
              Umanity
            </Link>
            <TopNav />
          </header>
          <main>{children}</main>
          <footer className="foot">
            <div className="stack foot-about">
              <Link href="/" className="wordmark">
                Umanity
              </Link>
              <p>One card a day from the real market, collected on Solana. Limited editions you pre-order, made only once they sell.</p>
            </div>
            <nav className="stack foot-list" aria-label="Pages">
              <p className="label">Pages</p>
              <Link href="/">Today&apos;s card</Link>
              <Link href="/days">The year in bears</Link>
              <Link href="/editions/001">Edition 001</Link>
              <Link href="/me">Your shelf</Link>
            </nav>
            <div className="stack foot-list">
              <p className="label">Data</p>
              <p>
                Every day&apos;s market, prices, liquidity and token safety by{" "}
                <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a>. Swaps by{" "}
                <a href="https://jup.ag" target="_blank" rel="noreferrer">Jupiter</a>.
              </p>
            </div>
            <div className="stack foot-list">
              <p className="label">On Solana</p>
              <a href={EXPLORER("address", program)} target="_blank" rel="noreferrer" title={program}>
                The program <span className="mono">{short(program)}</span>
              </a>
              <a href="https://x.com/umanity_xyz" target="_blank" rel="noreferrer">@umanity_xyz</a>
            </div>
            <p className="foot-end muted">Every time on this site is UTC.</p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
