"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { UnsafeBurnerWalletAdapter } from "@solana/wallet-adapter-unsafe-burner";
import { BROWSER_RPC_URL, IS_LOCALNET, IS_TEST_CHAIN } from "@/lib/env";

export function Providers({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => {
    if (IS_LOCALNET) return "http://127.0.0.1:8899";
    if (BROWSER_RPC_URL) return BROWSER_RPC_URL;
    const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    return `${origin}/api/rpc`;
  }, []);
  // Wallets that follow the Wallet Standard (Phantom, Solflare, Backpack…) register themselves.
  // The burner wallet exists only on test chains (local and devnet), for testing.
  const wallets = useMemo(() => (IS_TEST_CHAIN ? [new UnsafeBurnerWalletAdapter()] : []), []);
  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
