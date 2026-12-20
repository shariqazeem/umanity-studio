"use client";

import { useEffect, useMemo, useState } from "react";
import { canonicalFacts, type DayNumbers } from "@/lib/day";

/** Rebuilds the day's facts text from the record's own numbers and checks its sha256 against the record, in the browser. */
export function VerifyHash({ index, numbers, hash }: { index: number; numbers: Record<keyof DayNumbers, string>; hash: string }) {
  const text = useMemo(
    () => canonicalFacts(index, Object.fromEntries(Object.entries(numbers).map(([k, v]) => [k, BigInt(v)])) as DayNumbers),
    [index, numbers]
  );
  const [checked, setChecked] = useState<{ text: string; match: boolean } | null>(null);
  useEffect(() => {
    crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(text))
      .then((d) => setChecked({ text, match: Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("") === hash }))
      .catch(() => {});
  }, [text, hash]);
  const match = checked?.text === text ? checked.match : null;
  return (
    <details className="verify">
      <summary className="small">
        {match === null ? "Checking the numbers…" : match ? "These numbers match the record on Solana. Checked in your browser" : "These numbers don't match the record on Solana"}
      </summary>
      <pre className="mono tiny">{JSON.stringify(JSON.parse(text), null, 2)}</pre>
    </details>
  );
}
