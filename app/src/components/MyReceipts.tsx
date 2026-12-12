"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { fetchReceiptsOf, type ReceiptView } from "@/lib/client/studio";
import { date, usdc } from "@/lib/format";
import { WalletButton } from "./WalletButton";

export function MyReceipts() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [list, setList] = useState<ReceiptView[] | null>(null);

  useEffect(() => {
    if (!publicKey) return setList(null);
    fetchReceiptsOf(connection, publicKey).then(setList).catch(() => setList([]));
  }, [connection, publicKey]);

  if (!publicKey) return <WalletButton label="Connect a wallet to see your receipts" />;
  if (list === null) return <p className="muted">Reading your receipts…</p>;
  if (list.length === 0) return <p className="muted">No receipts in this wallet yet.</p>;
  return (
    <ul className="list">
      {list.map((r) => (
        <li key={r.address}>
          <Link href={`/receipts/${r.address}`} className="row between">
            <span>No. {r.firstNumber}{r.pieces > 1 ? `–${r.firstNumber + r.pieces - 1}` : ""}</span>
            <span className="muted small">{usdc(r.paid)} · {date(r.reservedAt)}{r.refunded ? " · refunded" : ""}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
