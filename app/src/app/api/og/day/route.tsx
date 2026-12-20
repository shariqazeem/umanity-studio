import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { REACTIONS, longDate, moveLine, parseDate, latestDay } from "@/lib/day";
import { colourOf } from "@/lib/editions";
import { LOGO_TEXT, OgLogo } from "@/lib/og-logo";
import { holderCard } from "@/lib/server/holder";
import { dailyState, dayView } from "@/lib/server/today";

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

/**
 * GET /api/og/day?d=YYYY-MM-DD[&b=<wallet>] — the share image of a day: the bear's reaction, the date and the move,
 * in the collector's colour with their bear's number when the wallet's bear holds the day on-chain.
 * With &home=1 it's the home page's picture instead: the same bear beside what Umanity is.
 */
const HOME = { title: ["A new bear every day.", "SOL\u2019s move sets its mood."], sub: "Free to collect today. Real numbered cards next." };
const ABOUT = "A new bear every day, free to collect.";
const FOOT = "umanity.studio · on Solana · Data: CoinGecko";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const index = parseDate(url.searchParams.get("d") ?? "");
  if (index === null || index > latestDay()) return new Response("Not found", { status: 404 });
  const [view, daily] = await Promise.all([dayView(index), dailyState().catch(() => null)]);
  if (!view) return new Response("Not found", { status: 404 });
  const holder = await holderCard(url.searchParams.get("b") ?? undefined, index, daily?.firstDay);
  const c = colourOf(holder?.colour ?? "cherry");
  const r = REACTIONS[view.reaction];
  // Read from disk (next.config traces public/days/og into this route): the renderer won't fetch its own host.
  const jpg = await fs.readFile(path.join(process.cwd(), "public", "days", "og", `${c.key}-${r.key}.jpg`));
  const art = `data:image/jpeg;base64,${jpg.toString("base64")}`;
  const date = longDate(index);
  const line = moveLine(view.solChange);
  const number = holder ? `No. ${String(holder.number).padStart(4, "0")}${holder.foil ? ` · Foil ${String(holder.foil).padStart(2, "0")}` : ""}` : "";
  const home = url.searchParams.get("home") === "1";
  const text = `${LOGO_TEXT}${date}${r.name}.${line}${r.why}${number}${HOME.title.join("")}${HOME.sub}${ABOUT}${FOOT}0123456789`;
  const [jost, jostBook, mono] = await Promise.all([font("Jost", 600, text), font("Jost", 400, text), font("DM+Mono", 400, text)]);
  const fonts = [
    ...(jost ? [{ name: "Jost", data: jost, weight: 600 as const }] : []),
    ...(jostBook ? [{ name: "Jost", data: jostBook, weight: 400 as const }] : []),
    ...(mono ? [{ name: "Mono", data: mono, weight: 400 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", background: "#ffffff", fontFamily: "Jost" }}>
        <div style={{ width: 630, height: 630, display: "flex", background: c.backdrop }}>
          <img src={art} width={630} height={630} alt="" />
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 60px 52px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <OgLogo size={38} />
            <span style={{ fontSize: 20, fontFamily: "Mono", color: "#8a8a90" }}>{home ? "" : date}</span>
          </div>
          {home ? (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {HOME.title.map((t) => (
                <span key={t} style={{ fontSize: 41, fontWeight: 600, letterSpacing: -1.5, lineHeight: 1.08, whiteSpace: "nowrap", color: "#0e0e0f" }}>
                  {t}
                </span>
              ))}
              <span style={{ marginTop: 22, fontSize: 25, fontWeight: 400, lineHeight: 1.35, color: "#3a3a3f" }}>{HOME.sub}</span>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: r.name.length > 10 ? 64 : 84, fontWeight: 600, letterSpacing: -2.6, lineHeight: 0.98, color: "#0e0e0f" }}>
                {r.name}.
              </span>
              <span style={{ marginTop: 24, fontSize: 27, fontWeight: 400, lineHeight: 1.35, color: "#3a3a3f", textWrap: "balance" }}>
                {line} {r.why}
              </span>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {!home && <span style={{ fontSize: 22, fontWeight: 400, color: "#3a3a3f", marginBottom: 10 }}>{number ? number : ABOUT}</span>}
            <span style={{ fontFamily: "Mono", fontSize: 17, color: "#8a8a90" }}>{FOOT}</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: fonts.length ? fonts : undefined }
  );
}
