"use client";

import { useEffect, useState } from "react";

/** Region → currency for the currencies CoinGecko prices USDC in (lib/server/coingecko.ts FIATS). */
const REGION_CURRENCY: Record<string, string> = {
  US: "usd", GB: "gbp", JP: "jpy", CN: "cny", IN: "inr", ID: "idr", BR: "brl", MX: "mxn", NG: "ngn", TR: "try",
  PH: "php", VN: "vnd", KR: "krw", AU: "aud", CA: "cad", CH: "chf", SE: "sek", NO: "nok", DK: "dkk", PL: "pln",
  CZ: "czk", HU: "huf", ZA: "zar", AE: "aed", SA: "sar", SG: "sgd", MY: "myr", TH: "thb", HK: "hkd", TW: "twd",
  NZ: "nzd", IL: "ils", AR: "ars", CL: "clp", CO: "cop", EG: "egp", KE: "kes", UA: "uah", BD: "bdt", PK: "pkr",
  LK: "lkr",
};
const EURO = new Set(["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"]);

export function localCurrency(): string {
  if (typeof navigator === "undefined") return "usd";
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = new Intl.Locale(tag).maximize().region;
    if (!region) continue;
    if (EURO.has(region)) return "eur";
    if (REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return "usd";
}

/** One USDC in the buyer's own currency, by CoinGecko. Returns null for US dollars (nothing to add). */
export function useLocalPrice() {
  const [state, setState] = useState<{ currency: string; rate: number } | null>(null);
  useEffect(() => {
    const currency = localCurrency();
    if (currency === "usd") return;
    fetch("/api/fiat")
      .then((r) => r.json())
      .then((d: { rates?: Record<string, number> }) => {
        const rate = d.rates?.[currency];
        if (rate) setState({ currency, rate });
      })
      .catch(() => {});
  }, []);
  return (usdc: number) => {
    if (!state) return null;
    return new Intl.NumberFormat(undefined, { style: "currency", currency: state.currency.toUpperCase(), maximumFractionDigits: usdc * state.rate < 10 ? 2 : 0 }).format(usdc * state.rate);
  };
}
