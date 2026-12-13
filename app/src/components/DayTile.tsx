import Link from "next/link";
import { REACTIONS, dayArt, shortDate, signedPct, type DayView } from "@/lib/day";
import { colourOf } from "@/lib/editions";

/** A day, small: the bear's reaction, the date and SOL's move. Links to the day's record. */
export function DayTile({ day, colour = "cherry" }: { day: Pick<DayView, "index" | "date" | "reaction" | "solChange">; colour?: string }) {
  const c = colourOf(colour);
  const r = REACTIONS[day.reaction];
  return (
    <Link href={`/days/${day.date}`} className="tile">
      <span className="tile-art" style={{ background: c.backdrop }}>
        <img src={dayArt(c.key, day.reaction, 500)} alt={`${shortDate(day.index)}: ${r.name.toLowerCase()}`} loading="lazy" />
      </span>
      <span className="tile-meta">
        <span className="tile-date">{shortDate(day.index)}</span>
        <span className="mono tile-move">{signedPct(day.solChange)}</span>
      </span>
      <span className="tile-react">{r.name}</span>
    </Link>
  );
}
