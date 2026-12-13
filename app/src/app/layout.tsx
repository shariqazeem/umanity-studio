import type { Metadata } from "next";
import Link from "next/link";
import { DM_Mono, Jost } from "next/font/google";
import { Providers } from "@/components/providers";
import { WalletButton } from "@/components/WalletButton";
import { EXPLORER, IS_DEVNET, IS_LOCALNET, PROGRAM_ID } from "@/lib/env";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Umanity Studio",
  description: "Every day the market tries to impress the bear. It never does. One card a day from the real market, collected on Solana, and limited editions made real.",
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
              Umanity <span>Studio</span>
            </Link>
            <nav className="nav" aria-label="Main">
              <Link href="/days">The year</Link>
              <Link href="/editions/001">Edition 001</Link>
              <Link href="/me" className="wide-only">Your shelf</Link>
              <WalletButton compact />
            </nav>
          </header>
          <main>{children}</main>
          <footer className="foot">
            <div className="stack">
              <Link href="/" className="wordmark">
                Umanity <span>Studio</span>
              </Link>
              <p>Limited editions, pre-ordered on Solana. Nothing gets made until it sells, and nothing gets paid until it&apos;s proven.</p>
            </div>
            <div className="stack">
              <p className="label">Data</p>
              <p>
                Every day&apos;s market, prices, liquidity and token safety by{" "}
                <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a>. Swaps by{" "}
                <a href="https://jup.ag" target="_blank" rel="noreferrer">Jupiter</a>.
              </p>
            </div>
            <div className="stack">
              <p className="label">The program</p>
              <a className="mono" href={EXPLORER("address", program)} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>
                {program}
              </a>
              <a href="https://x.com/umanity_xyz" target="_blank" rel="noreferrer">@umanity_xyz</a>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
