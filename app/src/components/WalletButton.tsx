"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { short } from "@/lib/format";

/** On a phone with no wallet in the browser, the page can be opened inside a wallet app's own browser. */
function openIn(app: "phantom" | "solflare") {
  const here = encodeURIComponent(window.location.href);
  const ref = encodeURIComponent(window.location.origin);
  return app === "phantom" ? `https://phantom.app/ul/browse/${here}?ref=${ref}` : `https://solflare.com/ul/v1/browse/${here}?ref=${ref}`;
}

export function WalletButton({ label = "Connect a wallet", compact = false }: { label?: string; compact?: boolean }) {
  const { wallets, select, disconnect, publicKey, connecting, wallet } = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (publicKey) {
    const address = publicKey.toBase58();
    return (
      <div className="relative" ref={box}>
        <button className={`btn ghost wallet ${compact ? "sm" : ""}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Wallet ${short(address)}`}>
          {wallet?.adapter.icon ? <img src={wallet.adapter.icon} alt="" /> : null}
          <span className="mono">{short(address)}</span>
        </button>
        {open && (
          <div className={`menu ${compact ? "" : "fill"}`} role="menu">
            <Link className="menu-item" role="menuitem" href="/me" onClick={() => setOpen(false)}>
              Your shelf
            </Link>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                navigator.clipboard?.writeText(address).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                });
              }}
            >
              {copied ? "Address copied" : "Copy address"}
            </button>
            <button
              className="menu-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                disconnect();
              }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  const onPhone = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return (
    <div className="relative" ref={box}>
      <button className={`btn ${compact ? "sm" : "wide"}`} onClick={() => setOpen((o) => !o)} disabled={connecting} aria-expanded={open}>
        {connecting ? "Connecting…" : compact ? "Connect" : label}
      </button>
      {open && (
        <div className={`menu ${compact ? "" : "fill"}`} role="menu">
          {ready.length === 0 && onPhone && (
            <>
              <p className="menu-note">A Solana wallet is a free app. Your cards are kept on Solana under it. Open this page inside your wallet app:</p>
              <a className="menu-item" role="menuitem" href={openIn("phantom")}>
                Open in Phantom <span className="arrow">→</span>
              </a>
              <a className="menu-item" role="menuitem" href={openIn("solflare")}>
                Open in Solflare <span className="arrow">→</span>
              </a>
            </>
          )}
          {ready.length === 0 && !onPhone && (
            <p className="menu-note">
              A Solana wallet is a free app. Your cards are kept on Solana under it. <a href="https://phantom.com/download" target="_blank" rel="noreferrer">Get Phantom</a> or{" "}
              <a href="https://solflare.com/download" target="_blank" rel="noreferrer">Solflare</a>, then reload this page.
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
