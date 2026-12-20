import { LOOK_PATHS, LOOK_VIEWBOX } from "@/lib/look";

/**
 * The Umanity logo: the bear's look over the name, its right eye standing where the i's dot would be. Ink on white
 * or white on ink only; it takes the text colour. The word is read out as "Umanity".
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`logo ${className}`} role="img" aria-label="Umanity">
      <svg className="logo-look" viewBox={LOOK_VIEWBOX} aria-hidden focusable="false">
        {LOOK_PATHS.map((d, i) => (
          <path key={i} d={d} fill="currentColor" />
        ))}
      </svg>
      <span className="logo-word" aria-hidden>
        Uman<span className="logo-i">ı</span>ty
      </span>
    </span>
  );
}
