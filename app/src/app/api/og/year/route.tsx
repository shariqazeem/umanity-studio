import { ImageResponse } from "next/og";
import { LOGO_TEXT, OgLogo } from "@/lib/og-logo";
import { REACTIONS, mostlyOf } from "@/lib/day";
import { dailyState, yearView } from "@/lib/server/today";

/** Jost and DM Mono from Google Fonts, cut to the characters used; the renderer's own font if that fails. */
async function font(family: string, weight: number, text: string) {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

const SHADE = ["#eaeaea", "#bdbdbe", "#6d6d6e", "#0e0e0f"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * GET /api/og/year — the share image of the year page: every finished day of the year as one square, the darker
 * the further SOL moved, from the same cached history the page draws. Read-only.
 */
export async function GET() {
  const year = new Date().getUTCFullYear();
  const daily = await dailyState().catch(() => null);
  const days = await yearView(year, daily?.firstDay ?? null).catch(() => []);
  if (!days.length) return new Response("Not found", { status: 404 });
  const byIndex = new Map(days.map((d) => [d.index, d.reaction]));
  const counts = REACTIONS.map((_, i) => days.filter((d) => d.reaction === i).length);
  const line = REACTIONS.map((r, i) => `${counts[i]} ${r.name.toLowerCase()}`).join("  ·  ");
  const mostly = mostlyOf(counts);
  const about = `Every day of ${year}, by how far SOL moved`;
  const text = `${LOGO_TEXT}${about}umanity.studio · ${year}${days.length} days.${mostly}${line}${MONTHS.join("")}Data: CoinGecko0123456789`;
  const [jost, mono] = await Promise.all([font("Jost", 600, text), font("DM+Mono", 400, text)]);
  const fonts = [
    ...(jost ? [{ name: "Jost", data: jost, weight: 600 as const }] : []),
    ...(mono ? [{ name: "Mono", data: mono, weight: 400 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", fontFamily: "Jost", padding: "48px 56px 44px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <OgLogo size={34} />
            <span style={{ marginTop: 18, fontSize: 66, fontWeight: 600, letterSpacing: -2.4, lineHeight: 1, color: "#0e0e0f" }}>{days.length} days.</span>
            <span style={{ fontSize: 66, fontWeight: 600, letterSpacing: -2.4, lineHeight: 1, color: "#0e0e0f" }}>{mostly}</span>
          </div>
          <span style={{ fontSize: 19, fontFamily: "Mono", color: "#8a8a90", paddingBottom: 8 }}>{about}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {MONTHS.map((name, m) => {
            const first = Math.floor(Date.UTC(year, m, 1) / 86_400_000);
            const length = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
            return (
              <div key={name} style={{ display: "flex", alignItems: "center", height: 24 }}>
                <span style={{ width: 54, fontSize: 14, fontFamily: "Mono", color: "#8a8a90" }}>{name}</span>
                {Array.from({ length }, (_, k) => {
                  const r = byIndex.get(first + k);
                  return (
                    <div
                      key={k}
                      style={{
                        width: 29,
                        height: 18,
                        marginRight: 4,
                        borderRadius: 3,
                        background: r === undefined ? "#ffffff" : SHADE[r],
                        border: r === undefined ? "1px solid #e8e8e5" : "0",
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Mono", fontSize: 18, color: "#8a8a90" }}>
          <span>{line}</span>
          <span>umanity.studio · Data: CoinGecko</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: fonts.length ? fonts : undefined, headers: { "cache-control": "public, max-age=600, s-maxage=3600" } }
  );
}
