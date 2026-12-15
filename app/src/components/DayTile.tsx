import Link from "next/link";
import { REACTIONS, dayArt, shortDate, signedPct, type DayView } from "@/lib/day";
import { colourOf } from "@/lib/editions";

/**
 * A day, small: the bear's reaction, the date and SOL's move. Links to the day's record.
 * `label` names why the day is shown ("Biggest fall"); `when` replaces the date ("3 Aug to 11 Aug").
 */
export function DayTile({
  day,
  colour = "cherry",
  label,
  when,
}: {
  day: Pick<DayView, "index" | "date" | "reaction" | "solChange">;
  colour?: string;
  label?: string;
  when?: string;
}) {
  const c = colourOf(colour);
  const r = REACTIONS[day.reaction];
  return (
    <Link href={`/days/${day.date}`} className="tile">
      <span className="tile-art" style={{ background: c.backdrop }}>
        <img src={dayArt(c.key, day.reaction, 500)} alt={`${shortDate(day.index)}: ${r.name.toLowerCase()}`} loading="lazy" />
      </span>
      {label && <span className="tile-label">{label}</span>}
      <span className="tile-meta">
        <span className="tile-date">{when ?? shortDate(day.index)}</span>
        {!when && <span className="mono tile-move">{signedPct(day.solChange)}</span>}
      </span>
      <span className="tile-react">{r.name}</span>
    </Link>
  );
}
