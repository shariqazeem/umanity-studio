import { PublicKey } from "@solana/web3.js";

export type Cluster = "mainnet" | "devnet" | "localnet";

const named = process.env.NEXT_PUBLIC_CLUSTER;
export const CLUSTER: Cluster = named === "localnet" || named === "devnet" ? named : "mainnet";
export const IS_LOCALNET = CLUSTER === "localnet";
export const IS_DEVNET = CLUSTER === "devnet";
/** Devnet and the local chain use the studio's own test USDC, which anyone can get from the faucet. */
export const IS_TEST_CHAIN = CLUSTER !== "mainnet";
/** The test faucet (see /api/faucet) runs in development, and on a deployed test chain only with
 *  NEXT_PUBLIC_TEST_FAUCET=1, so devnet can be tried end to end the way mainnet works. Never on mainnet. */
export const HAS_FAUCET =
  IS_TEST_CHAIN && (process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_FAUCET === "1");
/** Foils are sold on mainnet, and on a test chain only where the faucet can hand out test USDC. */
export const FOILS_OPEN = !IS_TEST_CHAIN || HAS_FAUCET;

/** Set to a browser-safe RPC URL (for example one locked to this domain). Otherwise the app's own /api/rpc proxy is used. */
export const BROWSER_RPC_URL = process.env.NEXT_PUBLIC_RPC_URL || "";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID || "E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV"
);

export const MAINNET_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_MINT = new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT || MAINNET_USDC);
export const USDC_DECIMALS = 6;
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

/** Swaps need mainnet liquidity. On a test chain, only (test) USDC pays. */
export const SWAPS_ENABLED = CLUSTER === "mainnet";

export const EXPLORER = (kind: "tx" | "address", id: string) =>
  IS_LOCALNET
    ? `https://explorer.solana.com/${kind}/${id}?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899`
    : `https://solscan.io/${kind === "tx" ? "tx" : "account"}/${id}${IS_DEVNET ? "?cluster=devnet" : ""}`;

/** Optional address lookup table holding the studio's fixed accounts, which keeps swap transactions small. */
export const STUDIO_LOOKUP_TABLE = process.env.NEXT_PUBLIC_STUDIO_LOOKUP_TABLE || "";
