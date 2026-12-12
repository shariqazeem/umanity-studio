export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export const usdc = (n: number) => `${n.toFixed(n % 1 === 0 ? 0 : 2)} USDC`;

export const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 1 ? 4 : 2 }).format(n);

export const compactUsd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(n);

export const amount = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumSignificantDigits: n < 1 ? 4 : 6 }).format(n);

export const pct = (n: number) => `${(n * 100).toFixed(Math.abs(n) < 0.01 ? 2 : 1)}%`;

export const pieceNo = (n: number, max: number) => `No. ${String(n).padStart(String(max).length, "0")}`;

export function timeLeft(unix: number, now = Date.now() / 1000) {
  const s = Math.max(0, unix - now);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (s === 0) return "closed";
  if (d > 0) return `${d} day${d === 1 ? "" : "s"} ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

export const date = (unix: number) =>
  `${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(unix * 1000))} UTC`;
