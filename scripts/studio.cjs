#!/usr/bin/env node
// Admin tool for Umanity Studio. Never prints a secret key.
//
//   node scripts/studio.cjs <command> [--cluster localnet|devnet|mainnet] [--keypair path]
//
// Commands:
//   setup-local                 fund the admin, make a test USDC mint, initialize, create the test edition
//   setup-devnet                the same on devnet, once the program is deployed there (the admin needs ~0.1 SOL)
//   init --mint <usdc>          initialize the config (upgrade authority only)
//   create-edition --file <edition.json>
//   status [--edition <id>]     print the config and editions
//   faucet --to <wallet> [--usdc 25]   test chains only: a little SOL and test USDC for a wallet
//   make-alt --edition <id>     a lookup table of the studio's and the daily's fixed accounts (keeps swap transactions small)
//   pause | unpause             the emergency stop: no new editions, pre-orders or payouts to the studio
//                               (refunds, returns and the help release keep working)
//   open-daily --scribe <pubkey> --treasury <pubkey> [--foil 2] [--first-day YYYY-MM-DD]
//                               open the daily, once: who writes the days, where foil money goes, the foil
//                               price in USDC, and the first day a shelf holds (it never changes)
//   set-daily --scribe <pubkey> --treasury <pubkey> [--foil 2]   change them later
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const anchor = require("@coral-xyz/anchor");
const { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } = require("@solana/web3.js");
const spl = require("@solana/spl-token");

const ROOT = path.resolve(__dirname, "..");
const IDL = JSON.parse(fs.readFileSync(path.join(ROOT, "target/idl/umanity_studio.json"), "utf8"));
const LOADER = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const RPC = {
  localnet: "http://127.0.0.1:8899",
  devnet: "https://api.devnet.solana.com",
  mainnet: process.env.MAINNET_RPC_URL || "https://api.mainnet-beta.solana.com",
};

function args() {
  const out = { _: [] };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith("--")) out[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true;
    else out._.push(a[i]);
  }
  return out;
}

function loadKeypair(p) {
  const file = p.replace(/^~/, os.homedir());
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
}

const u64 = (n) => new anchor.BN(n).toArrayLike(Buffer, "le", 8);
const pda = (programId, ...seeds) => PublicKey.findProgramAddressSync(seeds, programId)[0];

function client(opts) {
  const cluster = opts.cluster || "localnet";
  const connection = new Connection(RPC[cluster], "confirmed");
  const admin = loadKeypair(opts.keypair || "~/.config/umanity-studio/dev.json");
  const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(admin), { commitment: "confirmed" });
  const program = new anchor.Program(IDL, provider);
  const config = pda(program.programId, Buffer.from("config"));
  return { cluster, connection, admin, provider, program, config };
}

async function init(c, mint) {
  const programData = pda(LOADER, c.program.programId.toBuffer());
  await c.program.methods
    .initialize()
    .accountsPartial({ admin: c.admin.publicKey, config: c.config, usdcMint: new PublicKey(mint), program: c.program.programId, programData })
    .rpc();
  console.log("initialized config", c.config.toBase58(), "usdc", mint);
}

async function createEdition(c, spec) {
  const cfg = await c.program.account.config.fetch(c.config);
  const id = cfg.editionCount.toNumber();
  const edition = pda(c.program.programId, Buffer.from("edition"), u64(id));
  const now = Math.floor(Date.now() / 1000);
  const terms = fs.readFileSync(path.resolve(ROOT, spec.termsFile));
  const termsHash = Array.from(crypto.createHash("sha256").update(terms).digest());
  const usd = (x) => new anchor.BN(Math.round(x * 1_000_000));
  await c.program.methods
    .createEdition({
      studio: new PublicKey(spec.studio === "admin" ? c.admin.publicKey : spec.studio),
      deliveryPayee: new PublicKey(spec.deliveryPayee === "admin" ? c.admin.publicKey : spec.deliveryPayee),
      price: usd(spec.price),
      productionShare: usd(spec.production),
      helpShare: usd(spec.help),
      reserveShare: usd(spec.reserve),
      minPieces: spec.minPieces,
      maxPieces: spec.maxPieces,
      deadline: new anchor.BN(spec.deadline ? Math.floor(Date.parse(spec.deadline) / 1000) : now + spec.deadlineInDays * 86400),
      deliveryDeadline: new anchor.BN(
        spec.deliveryDeadline ? Math.floor(Date.parse(spec.deliveryDeadline) / 1000) : now + spec.deliveryInDays * 86400
      ),
      reviewSecs: spec.reviewHours * 3600,
      termsHash,
      uri: spec.uri,
    })
    .accountsPartial({
      admin: c.admin.publicKey,
      config: c.config,
      edition,
      vault: pda(c.program.programId, Buffer.from("vault"), edition.toBuffer()),
      helpVault: pda(c.program.programId, Buffer.from("help"), edition.toBuffer()),
      usdcMint: cfg.usdcMint,
      tokenProgram: spl.TOKEN_PROGRAM_ID,
    })
    .rpc();
  console.log(`created edition ${id}`, edition.toBase58(), "terms sha256", Buffer.from(termsHash).toString("hex"));
  return { id, edition };
}

async function status(c) {
  const cfg = await c.program.account.config.fetch(c.config);
  console.log("config", c.config.toBase58(), { admin: cfg.admin.toBase58(), usdcMint: cfg.usdcMint.toBase58(), paused: cfg.paused, editions: cfg.editionCount.toNumber() });
  for (let id = 0; id < cfg.editionCount.toNumber(); id++) {
    const key = pda(c.program.programId, Buffer.from("edition"), u64(id));
    const e = await c.program.account.edition.fetch(key);
    console.log(`edition ${id}`, key.toBase58(), {
      price: e.price.toNumber() / 1e6, sold: e.sold, min: e.minPieces, max: e.maxPieces,
      stage: Object.keys(e.stage)[0], help: Object.keys(e.help)[0],
      deadline: new Date(e.deadline.toNumber() * 1000).toISOString(),
    });
  }
  const d = await c.program.account.daily.fetchNullable(pda(c.program.programId, Buffer.from("daily")));
  if (d) console.log("daily", dailyLine(d));
}

const isoDay = (index) => new Date(index * 86_400_000).toISOString().slice(0, 10);
const dailyLine = (d) =>
  `scribe ${d.scribe.toBase58()}, treasury ${d.treasury.toBase58()}, foil ${d.foilPrice.toNumber() / 1e6} USDC, ` +
  `first day ${isoDay(d.firstDay)}, ${d.bears} bears`;

async function openDaily(c, o, first) {
  const daily = pda(c.program.programId, Buffer.from("daily"));
  if (!o.scribe || !o.treasury) throw new Error("--scribe and --treasury are needed");
  const args = {
    scribe: new PublicKey(o.scribe),
    treasury: new PublicKey(o.treasury),
    foilPrice: new anchor.BN(Math.round(Number(o.foil || 2) * 1e6)),
  };
  // Foil money goes to the treasury's USDC account, so it has to exist.
  const cfg = await c.program.account.config.fetch(c.config);
  await spl.getOrCreateAssociatedTokenAccount(c.connection, c.admin, cfg.usdcMint, args.treasury);
  const accounts = { admin: c.admin.publicKey, config: c.config, daily };
  if (first) {
    const day = o["first-day"] || new Date().toISOString().slice(0, 10);
    const index = Math.floor(Date.parse(day + "T00:00:00Z") / 86_400_000);
    if (!Number.isFinite(index)) throw new Error("--first-day must be YYYY-MM-DD");
    await c.program.methods.openDaily(args, index).accountsPartial(accounts).rpc();
  } else {
    await c.program.methods.setDaily(args).accountsPartial(accounts).rpc();
  }
  console.log(`${c.cluster}: the daily ${first ? "is open" : "is updated"}:`, dailyLine(await c.program.account.daily.fetch(daily)));
}

async function faucet(c, to, usdc) {
  if (c.cluster === "mainnet") throw new Error("the faucet only runs on test chains");
  const owner = new PublicKey(to);
  const cfg = await c.program.account.config.fetch(c.config);
  if (c.cluster === "localnet") {
    const sig = await c.connection.requestAirdrop(owner, 2 * LAMPORTS_PER_SOL);
    await c.connection.confirmTransaction(sig, "confirmed");
  } else if ((await c.connection.getBalance(owner)) < 0.01 * LAMPORTS_PER_SOL) {
    const { SystemProgram, Transaction, sendAndConfirmTransaction } = require("@solana/web3.js");
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: c.admin.publicKey, toPubkey: owner, lamports: 0.02 * LAMPORTS_PER_SOL }));
    await sendAndConfirmTransaction(c.connection, tx, [c.admin], { commitment: "confirmed" });
  }
  const ata = await spl.getOrCreateAssociatedTokenAccount(c.connection, c.admin, cfg.usdcMint, owner);
  await spl.mintTo(c.connection, c.admin, cfg.usdcMint, ata.address, c.admin, Math.round(usdc * 1e6));
  console.log(`sent ${usdc} test USDC (and SOL for fees if needed) to ${to}`);
}

async function setupLocal(c) {
  const sig = await c.connection.requestAirdrop(c.admin.publicKey, 100 * LAMPORTS_PER_SOL);
  await c.connection.confirmTransaction(sig, "confirmed");
  const mint = await spl.createMint(c.connection, c.admin, c.admin.publicKey, null, 6);
  await init(c, mint.toBase58());
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, "editions/test-edition.json"), "utf8"));
  spec.deadline = undefined;
  spec.deliveryDeadline = undefined;
  spec.deadlineInDays = 7;
  spec.deliveryInDays = 14;
  spec.studio = "admin";
  spec.deliveryPayee = "admin";
  await createEdition(c, spec);
  const env = [
    "# written by scripts/studio.cjs setup-local",
    "NEXT_PUBLIC_CLUSTER=localnet",
    "NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8899",
    `NEXT_PUBLIC_USDC_MINT=${mint.toBase58()}`,
    `NEXT_PUBLIC_PROGRAM_ID=${c.program.programId.toBase58()}`,
    "LOCAL_ADMIN_KEYPAIR=~/.config/umanity-studio/dev.json",
  ].join("\n");
  const envFile = path.join(ROOT, "app/.env.development.local");
  const keep = fs.existsSync(envFile)
    ? fs.readFileSync(envFile, "utf8").split("\n").filter((l) => l && !/^(#|NEXT_PUBLIC_|LOCAL_ADMIN_KEYPAIR)/.test(l))
    : [];
  fs.writeFileSync(envFile, [env, ...keep].join("\n") + "\n");
  console.log("wrote app/.env.development.local");
}

async function setupDevnet(c) {
  if (c.cluster !== "devnet") throw new Error("run with --cluster devnet");
  const balance = (await c.connection.getBalance(c.admin.publicKey)) / LAMPORTS_PER_SOL;
  if (balance < 0.1) throw new Error(`the admin has ${balance} SOL on devnet; it needs about 0.1`);
  const mint = await spl.createMint(c.connection, c.admin, c.admin.publicKey, null, 6);
  console.log("test USDC mint", mint.toBase58());
  await init(c, mint.toBase58());
  // The same terms and dates as the mainnet test edition; on devnet the studio key stands in for both payees.
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, "editions/test-edition.json"), "utf8"));
  spec.studio = "admin";
  spec.deliveryPayee = "admin";
  await createEdition(c, spec);
  await makeAlt(c, 0);
  console.log("Use these for the devnet app: NEXT_PUBLIC_CLUSTER=devnet, NEXT_PUBLIC_USDC_MINT=" + mint.toBase58() + ", and the lookup table above.");
}

async function setPaused(c, paused) {
  await c.program.methods.setPaused(paused).accountsPartial({ admin: c.admin.publicKey, config: c.config }).rpc();
  const cfg = await c.program.account.config.fetch(c.config);
  console.log(`${c.cluster}: the studio is ${cfg.paused ? "paused" : "running"}`);
}

async function makeAlt(c, id) {
  const { AddressLookupTableProgram, TransactionMessage, VersionedTransaction, SystemProgram } = require("@solana/web3.js");
  const cfg = await c.program.account.config.fetch(c.config);
  const edition = pda(c.program.programId, Buffer.from("edition"), u64(id));
  const addresses = [
    c.program.programId, c.config, edition,
    pda(c.program.programId, Buffer.from("vault"), edition.toBuffer()),
    pda(c.program.programId, Buffer.from("help"), edition.toBuffer()),
    cfg.usdcMint, spl.TOKEN_PROGRAM_ID, SystemProgram.programId,
  ];
  // The daily's fixed accounts too, so a foil bought through a swap still fits in one transaction.
  const daily = pda(c.program.programId, Buffer.from("daily"));
  const d = await c.program.account.daily.fetchNullable(daily);
  if (d) addresses.push(daily, spl.getAssociatedTokenAddressSync(cfg.usdcMint, d.treasury));
  else console.log("No daily yet: open it first to add its accounts, or run make-alt again after.");
  // The table's address comes from a recent slot, which must be in the SlotHashes sysvar when the transaction runs.
  // On a real cluster the finalized slot trails the tip, so it always is. A one-node local chain finalizes its tip
  // at once, so there the newest slot the sysvar already holds stands in.
  let slot = await c.connection.getSlot("finalized");
  const hashes = await c.connection.getAccountInfo(new PublicKey("SysvarS1otHashes111111111111111111111111111"), "confirmed");
  const recent = Array.from({ length: Number(hashes.data.readBigUInt64LE(0)) }, (_, i) => Number(hashes.data.readBigUInt64LE(8 + i * 40)));
  if (!recent.includes(slot)) slot = recent[0];
  const [create, table] = AddressLookupTableProgram.createLookupTable({ authority: c.admin.publicKey, payer: c.admin.publicKey, recentSlot: slot });
  const extend = AddressLookupTableProgram.extendLookupTable({ lookupTable: table, authority: c.admin.publicKey, payer: c.admin.publicKey, addresses });
  const { blockhash } = await c.connection.getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({ payerKey: c.admin.publicKey, recentBlockhash: blockhash, instructions: [create, extend] }).compileToV0Message();
  const tx = new VersionedTransaction(msg);
  tx.sign([c.admin]);
  const sig = await c.connection.sendTransaction(tx);
  await c.connection.confirmTransaction(sig, "confirmed");
  console.log("lookup table", table.toBase58(), "with", addresses.length, "addresses. Set NEXT_PUBLIC_STUDIO_LOOKUP_TABLE to it.");
}

(async () => {
  const o = args();
  const c = client(o);
  switch (o._[0]) {
    case "setup-local": return setupLocal(c);
    case "setup-devnet": return setupDevnet(c);
    case "init": return init(c, o.mint);
    case "create-edition": return createEdition(c, JSON.parse(fs.readFileSync(o.file, "utf8")));
    case "status": return status(c);
    case "faucet": return faucet(c, o.to, Number(o.usdc || 25));
    case "make-alt": return makeAlt(c, Number(o.edition || 0));
    case "pause": return setPaused(c, true);
    case "unpause": return setPaused(c, false);
    case "open-daily": return openDaily(c, o, true);
    case "set-daily": return openDaily(c, o, false);
    default: {
      const lines = fs.readFileSync(__filename, "utf8").split("\n").slice(1);
      console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith("//"))).join("\n"));
    }
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
