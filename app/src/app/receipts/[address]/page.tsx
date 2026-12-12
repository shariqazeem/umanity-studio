import { Suspense } from "react";
import { ReceiptLive } from "@/components/ReceiptLive";

export default function Page({ params }: PageProps<"/receipts/[address]">) {
  return (
    <Suspense fallback={<p className="loading">Reading the receipt…</p>}>
      {params.then(({ address }) => (
        <ReceiptLive address={address} />
      ))}
    </Suspense>
  );
}
