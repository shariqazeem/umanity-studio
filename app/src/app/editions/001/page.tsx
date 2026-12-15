import type { Metadata } from "next";
import { EditionPreview } from "@/components/EditionPreview";

export const metadata: Metadata = {
  title: "Edition 001 · The unimpressed bear · Umanity",
  description: "Numbered, foil-stamped cards in six colours, each with its twin on Solana. A preview: pre-orders open soon, and nothing is made until they fill.",
};

export default function Page() {
  return <EditionPreview />;
}
