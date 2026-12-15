import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EditionLive } from "@/components/EditionLive";
import { EDITIONS, editionMeta } from "@/lib/editions";
import { IS_TEST_CHAIN } from "@/lib/env";

// Test runs live only on test chains: mainnet takes no money for an edition until it opens for pre-orders.
function resolve(param: string) {
  const bySlug = EDITIONS.find((e) => e.slug === param);
  const n = bySlug ? bySlug.id : Number(param);
  if (!Number.isInteger(n) || n < 0) notFound();
  if (editionMeta(n)?.kind === "test" && !IS_TEST_CHAIN) notFound();
  return n;
}

export default function Page({ params }: PageProps<"/editions/[id]">) {
  return (
    <Suspense fallback={<p className="loading">Reading the edition…</p>}>
      {params.then(({ id }) => (
        <EditionLive id={resolve(id)} />
      ))}
    </Suspense>
  );
}
