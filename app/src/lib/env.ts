import { PublicKey } from "@solana/web3.js";

export type Cluster = "mainnet" | "localnet";

export const CLUSTER: Cluster = process.env.NEXT_PUBLIC_CLUSTER === "localnet" ? "localnet" : "mainnet";
export const IS_LOCALNET = CLUSTER === "localnet";

/** Set to a browser-safe RPC URL (for example one locked to this domain). Otherwise the app's own /api/rpc proxy is used. */
export const BROWSER_RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID || "E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV"
);

export const MAINNET_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || MAINNET_USDC);
export const USDC_DECIMALS = 6;
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

/** Swaps need mainnet liquidity. On a local chain, only USDC pays. */
export const SWAPS_ENABLED = !IS_LOCALNET;

export const EXPLORER = (kind: "tx" | "address", id: string) =>
  IS_LOCALNET
    ? `https://explorer.solana.com/${kind}/${id}?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899`
    : `https://solscan.io/${kind === "tx" ? "tx" : "account"}/${id}`;

/** Optional address lookup table holding the studio's fixed accounts, which keeps swap transactions small. */
export const STUDIO_LOOKUP_TABLE = process.env.NEXT_PUBLIC_STUDIO_LOOKUP_TABLE || "";
