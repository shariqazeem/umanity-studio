import type { Metadata } from "next";
import Link from "next/link";
import { Providers } from "@/components/providers";
import { WalletButton } from "@/components/WalletButton";
import { EXPLORER, IS_DEVNET, IS_LOCALNET, PROGRAM_ID } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "Umanity Studio",
  description: "Limited editions of collectible art. A fixed share of every piece is held for one real delivery of help, and moves only on proof.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header className="top">
            <Link href="/" className="wordmark">Umanity Studio</Link>
            <nav className="row">
              <Link href="/editions/t1">Test edition</Link>
              <Link href="/me">Your receipts</Link>
              <WalletButton />
            </nav>
          </header>
          {IS_LOCALNET && <p className="banner">Local test chain. Nothing here is real money.</p>}
          {IS_DEVNET && <p className="banner">Solana devnet test. Nothing here is real money.</p>}
          <main className="wrap">{children}</main>
          <footer className="foot small muted">
            <p>
              Prices, liquidity and token data by{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">CoinGecko</a>. Swaps by{" "}
              <a href="https://jup.ag" target="_blank" rel="noreferrer">Jupiter</a>.
            </p>
            <p>
              The program on Solana:{" "}
              <a className="mono" href={EXPLORER("address", PROGRAM_ID.toBase58())} target="_blank" rel="noreferrer">{PROGRAM_ID.toBase58()}</a>
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
