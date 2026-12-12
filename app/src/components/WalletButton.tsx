"use client";

import { useEffect, useRef, useState } from "react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { short } from "@/lib/format";

export function WalletButton({ label = "Connect a wallet", compact = false }: { label?: string; compact?: boolean }) {
  const { wallets, select, disconnect, publicKey, connecting, wallet } = useWallet();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  if (publicKey) {
    return (
      <button className={`btn ghost ${compact ? "sm" : ""}`} onClick={() => disconnect()} title="Disconnect">
        {wallet?.adapter.icon ? <img src={wallet.adapter.icon} alt="" /> : null}
        <span className="mono">{short(publicKey.toBase58())}</span>
      </button>
    );
  }
  return (
    <div className="relative" ref={box}>
      <button className={`btn ${compact ? "sm" : "wide"}`} onClick={() => setOpen((o) => !o)} disabled={connecting} aria-expanded={open}>
        {connecting ? "Connecting…" : compact ? "Connect" : label}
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
              <img src={w.adapter.icon} alt="" />
              {w.adapter.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
