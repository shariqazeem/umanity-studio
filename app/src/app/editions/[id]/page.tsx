import { Suspense } from "react";
import { notFound } from "next/navigation";
import { EditionLive } from "@/components/EditionLive";
import { EDITIONS } from "@/lib/editions";

function resolve(param: string) {
  const bySlug = EDITIONS.find((e) => e.slug === param);
  if (bySlug) return bySlug.id;
  const n = Number(param);
  if (Number.isInteger(n) && n >= 0) return n;
  notFound();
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
