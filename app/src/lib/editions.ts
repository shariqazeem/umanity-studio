/** What the chain doesn't hold: names, words, art and the published terms whose sha256 the program stores. */

/** One colourway of the bear. `swatch` and `backdrop` are sampled from the renders, so the page matches the photo. */
export type Colour = { key: string; name: string; swatch: string; backdrop: string; metal?: boolean };

export const BEAR: Colour[] = [
  { key: "cherry", name: "Cherry", swatch: "#DE5A5F", backdrop: "#D6BFBC" },
  { key: "sky", name: "Sky", swatch: "#9CC0E6", backdrop: "#C9CFD3" },
  { key: "butter", name: "Butter", swatch: "#F0DA8E", backdrop: "#D8D0C3" },
  { key: "mint", name: "Mint", swatch: "#A6DCC3", backdrop: "#CAD3CD" },
  { key: "caramel", name: "Caramel", swatch: "#B06E48", backdrop: "#D4CBC2" },
  { key: "gold", name: "Gold", swatch: "#C9A465", backdrop: "#CAC3BC", metal: true },
];

export const colourOf = (key: string) => BEAR.find((c) => c.key === key) ?? BEAR[0];

/** The bear photographed in one colour, at 600 or 1200 px wide (4:5). */
export const bearArt = (key: string, w: 600 | 1200 = 1200) => `/editions/001/${key}-${w}.webp`;
export const bearSrcSet = (key: string) => `${bearArt(key, 600)} 600w, ${bearArt(key, 1200)} 1200w`;

export type EditionMeta = {
  id: number;
  slug: string;
  name: string;
  /** What the piece is called on the page. */
  title: string;
  kind: "test" | "edition";
  colour: string;
  terms: string;
  line: string;
  delivery: string;
};

export const EDITIONS: EditionMeta[] = [
  {
    id: 0,
    slug: "t1",
    name: "Test edition T1",
    title: "Test run",
    kind: "test",
    colour: "cherry",
    terms: "/terms/test-1.md",
    line: "A 1 USDC run of the whole flow on a test chain: pay with what you hold, get a numbered receipt, and watch the help share wait for proof. Nothing is made or shipped.",
    delivery: "Named before the edition fills. If no delivery is proven by the deadline, each buyer's help share goes back to them.",
  },
];

export const editionMeta = (id: number) => EDITIONS.find((e) => e.id === id);
