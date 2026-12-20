import { LOOK_PATHS, LOOK_VIEWBOX } from "@/lib/look";

const look = (fill: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOOK_VIEWBOX}">${LOOK_PATHS.map((d) => `<path d="${d}" fill="${fill}"/>`).join("")}</svg>`
  )}`;

/** The characters the logo needs from the font, for share images that cut their fonts to the text used. */
export const LOGO_TEXT = "Umanıty";

/**
 * The logo for share images (next/og): the bear's look over the name, its right eye where the i's dot would be.
 * The proportions are the site's own (`.logo` in globals.css). `size` is the word's font size in px.
 */
export function OgLogo({ size, colour = "#0e0e0f" }: { size: number; colour?: string }) {
  const w = 2.14 * size;
  const [, , vw, vh] = LOOK_VIEWBOX.split(" ").map(Number);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      <img src={look(colour)} width={w} height={(w * vh) / vw} alt="" style={{ marginLeft: 0.763 * size, marginBottom: -0.08 * size }} />
      <span style={{ fontSize: size, fontWeight: 600, letterSpacing: -0.025 * size, lineHeight: 1, color: colour }}>{LOGO_TEXT}</span>
    </div>
  );
}
