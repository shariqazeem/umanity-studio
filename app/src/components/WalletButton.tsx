"use client";

import { useState } from "react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { short } from "@/lib/format";

export function WalletButton({ label = "Connect a wallet" }: { label?: string }) {
  const { wallets, select, disconnect, publicKey, connecting, wallet } = useWallet();
  const [open, setOpen] = useState(false);
  const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);

  if (publicKey) {
    return (
      <button className="btn-quiet" onClick={() => disconnect()} title="Disconnect">
        {wallet?.adapter.icon ? <img src={wallet.adapter.icon} alt="" width={16} height={16} /> : null}
        <span className="mono">{short(publicKey.toBase58())}</span>
      </button>
    );
  }
  return (
    <div className="relative">
      <button className="btn" onClick={() => setOpen((o) => !o)} disabled={connecting}>
        {connecting ? "Connecting…" : label}
      </button>
      {open && (
        <div className="menu" role="menu">
          {ready.length === 0 && (
            <p className="menu-note">
              No Solana wallet found in this browser. <a href="https://phantom.com/download" target="_blank" rel="noreferrer">Get Phantom</a> or{" "}
              <a href="https://solflare.com/download" target="_blank" rel="noreferrer">Solflare</a>, or open this page inside your wallet app.
            </p>
          )}
          {ready.map((w) => (
            <button
              key={w.adapter.name}
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                // With autoConnect on, the provider connects as soon as a wallet is selected.
                select(w.adapter.name);
              }}
            >
              <img src={w.adapter.icon} alt="" width={20} height={20} />
              {w.adapter.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
