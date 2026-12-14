import "server-only";
import fs from "node:fs";
import os from "node:os";
import { Keypair } from "@solana/web3.js";

/**
 * A server key from the environment: the secret key as a JSON array (production), or a path to a keypair file
 * (development). Never logged, never sent anywhere.
 */
export function keyFrom(name: "SCRIBE_KEYPAIR" | "SPONSOR_KEYPAIR" | "FAUCET_KEYPAIR" | "LOCAL_ADMIN_KEYPAIR"): Keypair | null {
  const v = process.env[name]?.trim();
  if (!v) return null;
  const raw = v.startsWith("[") ? v : fs.readFileSync(v.replace(/^~/, os.homedir()), "utf8");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
}
