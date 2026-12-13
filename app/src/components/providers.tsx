"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { UnsafeBurnerWalletAdapter } from "@solana/wallet-adapter-unsafe-burner";
import { Keypair } from "@solana/web3.js";
import { BROWSER_RPC_URL, IS_LOCALNET, IS_TEST_CHAIN } from "@/lib/env";

// The stock burner makes a new keypair on every connect, so a reload would swap the test wallet and empty
// the shelf. This one keeps its test key in the browser. Test chains only: on mainnet there's no burner at all.
const TEST_KEY = "umanity:test-wallet";
class KeptBurnerWalletAdapter extends UnsafeBurnerWalletAdapter {
  async connect() {
    let keypair: Keypair;
    try {
      const saved = window.localStorage.getItem(TEST_KEY);
      keypair = saved ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(saved) as number[])) : Keypair.generate();
      if (!saved) window.localStorage.setItem(TEST_KEY, JSON.stringify(Array.from(keypair.secretKey)));
    } catch {
      keypair = Keypair.generate();
    }
    (this as unknown as { _keypair: Keypair })._keypair = keypair;
    this.emit("connect", keypair.publicKey);
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => {
    if (IS_LOCALNET) return "http://127.0.0.1:8899";
    if (BROWSER_RPC_URL) return BROWSER_RPC_URL;
    const origin = typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
    return `${origin}/api/rpc`;
  }, []);
  // Wallets that follow the Wallet Standard (Phantom, Solflare, Backpack…) register themselves.
  // The burner wallet exists only on test chains (local and devnet), for testing.
  const wallets = useMemo(() => (IS_TEST_CHAIN ? [new KeptBurnerWalletAdapter()] : []), []);
  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}
