import type { Metadata } from "next";
import { EditionPreview } from "@/components/EditionPreview";

export const metadata: Metadata = {
  title: "Edition 001 · The unimpressed bear · Umanity",
  description: "The bear as a real card: numbered, foil-stamped, in six colours, each with a matching card on Solana. A preview: pre-orders open soon, and nothing is made until enough people order one.",
};

export default function Page() {
  return <EditionPreview />;
}
