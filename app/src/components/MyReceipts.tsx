"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { editionMeta } from "@/lib/editions";
import { fetchReceiptsOf, studioProgram, type ReceiptView } from "@/lib/client/studio";
import { date, usdc } from "@/lib/format";
import { Card } from "./Card";
import { WalletButton } from "./WalletButton";
import { IS_TEST_CHAIN } from "@/lib/env";

type Row = ReceiptView & { editionId: number; maxPieces: number };

/** Empty places in the binder, so an empty page still looks like a collection waiting to start. */
function Slots() {
  return (
    <ul className="cards" aria-hidden>
      {["001", "002", "003", "004"].map((n) => (
        <li key={n} className="slot">
          <span>{n}</span>
        </li>
      ))}
    </ul>
  );
}

export function MyReceipts() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [list, setList] = useState<Row[] | null>(null);

  useEffect(() => {
    if (!publicKey) return setList(null);
    (async () => {
      const receipts = await fetchReceiptsOf(connection, publicKey);
      const program = studioProgram(connection);
      const editions = new Map<string, { id: number; maxPieces: number }>();
      for (const a of new Set(receipts.map((r) => r.edition))) {
        const e = await program.account.edition.fetch(new PublicKey(a));
        editions.set(a, { id: e.id.toNumber(), maxPieces: e.maxPieces });
      }
      setList(
        receipts
          .map((r) => ({ ...r, editionId: editions.get(r.edition)!.id, maxPieces: editions.get(r.edition)!.maxPieces }))
          .sort((a, b) => b.reservedAt - a.reservedAt),
      );
    })().catch(() => setList([]));
  }, [connection, publicKey]);

  if (!publicKey) {
    return (
      <div className="stack" style={{ gap: 40 }}>
        <div style={{ maxWidth: 360 }}>
          <WalletButton label="Connect a wallet to see your cards" />
        </div>
        <Slots />
      </div>
    );
  }
  if (list === null) return <p className="muted">Reading your cards from Solana…</p>;
  if (list.length === 0) {
    return (
      <div className="stack" style={{ gap: 40 }}>
        <div className="stack">
          <p className="ink2">No cards in this wallet yet.</p>
          {IS_TEST_CHAIN && (
            <Link className="btn" href="/editions/t1" style={{ justifySelf: "start" }}>
              Try the test run <span className="arrow">→</span>
            </Link>
          )}
        </div>
        <Slots />
      </div>
    );
  }

  return (
    <ul className="cards">
      {list.map((r) => {
        const meta = editionMeta(r.editionId);
        const pad = (n: number) => String(n).padStart(String(r.maxPieces).length, "0");
        return (
          <li key={r.address}>
            <Link href={`/receipts/${r.address}`}>
              <Card
                colour={meta?.colour ?? "cherry"}
                number={pad(r.firstNumber)}
                of={String(r.maxPieces)}
                edition={meta?.kind === "test" ? "T1 · test" : `Ed. ${pad(r.editionId)}`}
                note={meta?.kind === "test" ? "Test" : undefined}
                dim={r.refunded}
              />
              <div className="stack" style={{ gap: 2 }}>
                <p className="small">
                  {meta?.name ?? `Edition ${r.editionId}`}
                  {r.pieces > 1 ? ` · ${r.pieces} pieces` : ""}
                </p>
                <p className="tiny muted">
                  {usdc(r.paid)} · {date(r.reservedAt)}
                  {r.refunded ? " · refunded" : ""}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
