/** What the chain doesn't hold: names, words and the published terms whose sha256 the program stores. */
export type EditionMeta = {
  id: number;
  slug: string;
  name: string;
  kind: "test" | "edition";
  terms: string;
  line: string;
  delivery: string;
};

export const EDITIONS: EditionMeta[] = [
  {
    id: 0,
    slug: "t1",
    name: "Test edition T1",
    kind: "test",
    terms: "/terms/test-1.md",
    line: "A 1 USDC test of the whole flow on Solana: pay with what you hold, get a numbered receipt, and watch the help share wait for proof.",
    delivery: "Named before the edition fills. If no delivery is proven by the delivery deadline, each buyer's help share goes back to them.",
  },
];

export const editionMeta = (id: number) => EDITIONS.find((e) => e.id === id);
