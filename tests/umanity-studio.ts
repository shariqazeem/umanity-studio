import * as anchor from "@coral-xyz/anchor";
import { BN, Program } from "@coral-xyz/anchor";
import {
  createMint,
  getAccount,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { assert } from "chai";
import { createHash } from "crypto";
import { UmanityStudio } from "../target/types/umanity_studio";

const USDC = 1_000_000; // 6 decimals
const PRICE = 35 * USDC;
const PRODUCTION = 20 * USDC;
const HELP = 10 * USDC;
const RESERVE = 5 * USDC;
const MAINNET_GENESIS = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

describe("umanity-studio", () => {
  // "confirmed", not Anchor's default "processed": on a shared chain a transaction built on a processed blockhash can
  // land on a fork that's then dropped. And wait out a blockhash's whole life (~60-90 s), not 30 s, for busy RPCs.
  const env = anchor.AnchorProvider.env();
  const provider = new anchor.AnchorProvider(
    new Connection(env.connection.rpcEndpoint, { commitment: "confirmed", confirmTransactionInitialTimeout: 90_000 }),
    env.wallet,
    { commitment: "confirmed", preflightCommitment: "confirmed" }
  );
  anchor.setProvider(provider);
  const program = anchor.workspace.UmanityStudio as Program<UmanityStudio>;
  const connection = provider.connection;
  const admin = (provider.wallet as anchor.Wallet).payer;

  // A local validator confirms in well under a second; devnet takes seconds. So on a shared chain every window the
  // tests race against (sale deadline, delivery deadline, review window) is ten times longer.
  const local = /localhost|127\.0\.0\.1/.test(connection.rpcEndpoint);
  const PACE = local ? 1 : 10;

  const studio = Keypair.generate();
  const deliveryPayee = Keypair.generate();
  const buyer1 = Keypair.generate();
  const buyer2 = Keypair.generate();
  const stranger = Keypair.generate();

  let usdcMint: PublicKey;
  const tokenOf = new Map<string, PublicKey>();

  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], program.programId);
  const [programData] = PublicKey.findProgramAddressSync(
    [program.programId.toBuffer()],
    new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111")
  );

  const u64 = (n: number | BN) => new BN(n).toArrayLike(Buffer, "le", 8);
  const u32 = (n: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32LE(n);
    return b;
  };
  const editionPda = (id: number) =>
    PublicKey.findProgramAddressSync([Buffer.from("edition"), u64(id)], program.programId)[0];
  const vaultPda = (edition: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from("vault"), edition.toBuffer()], program.programId)[0];
  const helpPda = (edition: PublicKey) =>
    PublicKey.findProgramAddressSync([Buffer.from("help"), edition.toBuffer()], program.programId)[0];
  const receiptPda = (edition: PublicKey, firstNumber: number) =>
    PublicKey.findProgramAddressSync(
      [Buffer.from("receipt"), edition.toBuffer(), u32(firstNumber)],
      program.programId
    )[0];

  const sha256 = (s: string) => Array.from(createHash("sha256").update(s).digest());
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function chainTime(): Promise<number> {
    const slot = await connection.getSlot("confirmed");
    return (await connection.getBlockTime(slot)) ?? Math.floor(Date.now() / 1000);
  }

  /** Waits until the chain's clock is past `t`. */
  async function waitPast(t: number) {
    while ((await chainTime()) <= t) await sleep(400);
  }

  async function balance(owner: PublicKey): Promise<number> {
    return Number((await getAccount(connection, tokenOf.get(owner.toBase58())!)).amount);
  }

  async function vaultBalance(account: PublicKey): Promise<number> {
    return Number((await getAccount(connection, account)).amount);
  }

  async function expectError(promise: Promise<unknown>, code: string) {
    try {
      await promise;
    } catch (e: any) {
      const got = e?.error?.errorCode?.code ?? e?.message ?? String(e);
      assert.include(String(got) + " " + String(e?.message ?? ""), code, `expected ${code}, got ${got}`);
      return;
    }
    assert.fail(`expected ${code}, but it succeeded`);
  }

  let nextEditionId = 0;
  let configExisted = false;

  async function createEdition(opts: {
    min: number;
    max: number;
    deadlineIn: number;
    deliveryIn: number;
    reviewSecs: number;
    split?: [number, number, number];
    price?: number;
  }) {
    const id = nextEditionId;
    const edition = editionPda(id);
    const now = await chainTime();
    const [production, help, reserve] = opts.split ?? [PRODUCTION, HELP, RESERVE];
    await program.methods
      .createEdition({
        studio: studio.publicKey,
        deliveryPayee: deliveryPayee.publicKey,
        price: new BN(opts.price ?? PRICE),
        productionShare: new BN(production),
        helpShare: new BN(help),
        reserveShare: new BN(reserve),
        minPieces: opts.min,
        maxPieces: opts.max,
        deadline: new BN(now + opts.deadlineIn * PACE),
        deliveryDeadline: new BN(now + opts.deliveryIn * PACE),
        reviewSecs: opts.reviewSecs * PACE,
        termsHash: sha256(`edition-${id}-terms`),
        uri: `https://umanity.gives/editions/${id}.json`,
      })
      .accountsPartial({
        admin: admin.publicKey,
        config: configPda,
        edition,
        vault: vaultPda(edition),
        helpVault: helpPda(edition),
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    nextEditionId += 1;
    return edition;
  }

  async function preorder(buyer: Keypair, edition: PublicKey, pieces: number) {
    const state = await program.account.edition.fetch(edition);
    const receipt = receiptPda(edition, state.sold + 1);
    await program.methods
      .preorder(pieces)
      .accountsPartial({
        buyer: buyer.publicKey,
        config: configPda,
        edition,
        receipt,
        buyerToken: tokenOf.get(buyer.publicKey.toBase58())!,
        vault: vaultPda(edition),
        helpVault: helpPda(edition),
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();
    return receipt;
  }

  const settle = (edition: PublicKey) =>
    program.methods
      .settle()
      .accountsPartial({
        config: configPda,
        edition,
        vault: vaultPda(edition),
        studioToken: tokenOf.get(studio.publicKey.toBase58())!,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

  const refund = (edition: PublicKey, receipt: PublicKey, buyer: Keypair) =>
    program.methods
      .refund()
      .accountsPartial({
        config: configPda,
        edition,
        receipt,
        buyerToken: tokenOf.get(buyer.publicKey.toBase58())!,
        vault: vaultPda(edition),
        helpVault: helpPda(edition),
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

  const postProof = (edition: PublicKey, signer: Keypair = admin) =>
    program.methods
      .postProof(sha256("delivery-film.mp4"), "https://umanity.gives/proof/film.mp4")
      .accountsPartial({ admin: signer.publicKey, config: configPda, edition })
      .signers(signer === admin ? [] : [signer])
      .rpc();

  const releaseHelp = (edition: PublicKey) =>
    program.methods
      .releaseHelp()
      .accountsPartial({
        config: configPda,
        edition,
        helpVault: helpPda(edition),
        payeeToken: tokenOf.get(deliveryPayee.publicKey.toBase58())!,
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

  const returnHelp = (edition: PublicKey, receipt: PublicKey, buyer: Keypair) =>
    program.methods
      .returnHelp()
      .accountsPartial({
        config: configPda,
        edition,
        receipt,
        buyerToken: tokenOf.get(buyer.publicKey.toBase58())!,
        helpVault: helpPda(edition),
        usdcMint,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

  const setPaused = (paused: boolean) =>
    program.methods.setPaused(paused).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc();

  before(async () => {
    // The tests mint their own test USDC and pay SOL from the admin's wallet: never on mainnet.
    if ((await connection.getGenesisHash()) === MAINNET_GENESIS) throw new Error("These tests never run on mainnet.");
    // A local validator airdrops freely. Devnet's faucet is rate-limited, so there the admin pays a little SOL
    // to each test wallet in one transaction, enough for its fees and receipt rent.
    const wallets = [studio, deliveryPayee, buyer1, buyer2, stranger];
    if (local) {
      for (const kp of wallets) {
        const sig = await connection.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL);
        await connection.confirmTransaction(sig, "confirmed");
      }
    } else {
      await provider.sendAndConfirm(
        new Transaction().add(
          ...wallets.map((kp) =>
            SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: kp.publicKey, lamports: LAMPORTS_PER_SOL / 20 })
          )
        )
      );
    }
    // On a shared chain (devnet after `studio.cjs setup-devnet`) the config already exists: reuse its test USDC,
    // whose mint authority is the same admin, and number new editions after the ones already there.
    const existing = await program.account.config.fetchNullable(configPda);
    if (existing) {
      if (existing.paused) {
        throw new Error("The studio on this chain is paused. Unpause it first: node scripts/studio.cjs unpause --cluster devnet");
      }
      configExisted = true;
      usdcMint = existing.usdcMint;
      nextEditionId = existing.editionCount.toNumber();
    } else {
      usdcMint = await createMint(connection, admin, admin.publicKey, null, 6);
    }
    for (const kp of [studio, deliveryPayee, buyer1, buyer2, stranger]) {
      const ata = await getOrCreateAssociatedTokenAccount(connection, admin, usdcMint, kp.publicKey);
      tokenOf.set(kp.publicKey.toBase58(), ata.address);
    }
    for (const kp of [buyer1, buyer2]) {
      await mintTo(connection, admin, usdcMint, tokenOf.get(kp.publicKey.toBase58())!, admin, 1_000 * USDC);
    }
  });

  // A failing test must never leave a shared chain (devnet) paused, or run by a throwaway admin.
  afterEach(async () => {
    const config = await program.account.config.fetchNullable(configPda);
    if (!config) return;
    if (config.admin.equals(stranger.publicKey)) {
      await program.methods
        .proposeAdmin(admin.publicKey)
        .accountsPartial({ admin: stranger.publicKey, config: configPda })
        .signers([stranger])
        .rpc();
      await program.methods.acceptAdmin().accountsPartial({ newAdmin: admin.publicKey, config: configPda }).rpc();
    }
    if (config.paused) await setPaused(false);
  });

  it("only the upgrade authority can initialize", async function () {
    if (configExisted) this.skip(); // already initialized on this chain; the account itself now blocks a second init
    await expectError(
      program.methods
        .initialize()
        .accountsPartial({
          admin: stranger.publicKey,
          config: configPda,
          usdcMint,
          program: program.programId,
          programData,
        })
        .signers([stranger])
        .rpc(),
      "NotUpgradeAuthority"
    );

    await program.methods
      .initialize()
      .accountsPartial({ admin: admin.publicKey, config: configPda, usdcMint, program: program.programId, programData })
      .rpc();
    const config = await program.account.config.fetch(configPda);
    assert.ok(config.admin.equals(admin.publicKey));
    assert.ok(config.usdcMint.equals(usdcMint));
    assert.isFalse(config.paused);
  });

  it("refuses editions without a help share, or whose shares don't add up", async () => {
    await expectError(
      createEdition({ min: 1, max: 2, deadlineIn: 60, deliveryIn: 120, reviewSecs: 1, split: [30 * USDC, 0, 5 * USDC] }),
      "NoHelpShare"
    );
    await expectError(
      createEdition({ min: 1, max: 2, deadlineIn: 60, deliveryIn: 120, reviewSecs: 1, split: [20 * USDC, 10 * USDC, 4 * USDC] }),
      "BadSplit"
    );
    await expectError(createEdition({ min: 3, max: 2, deadlineIn: 60, deliveryIn: 120, reviewSecs: 1 }), "BadPieces");
    await expectError(createEdition({ min: 1, max: 2, deadlineIn: 60, deliveryIn: 30, reviewSecs: 1 }), "BadDeadlines");
  });

  describe("an edition that fills, and its delivery is proven", () => {
    let edition: PublicKey;
    let r1: PublicKey;

    it("takes pre-orders and splits the money as it comes in", async () => {
      edition = await createEdition({ min: 2, max: 4, deadlineIn: 60, deliveryIn: 120, reviewSecs: 2 });
      r1 = await preorder(buyer1, edition, 1);
      const r2 = await preorder(buyer2, edition, 2);

      const receipt2 = await program.account.receipt.fetch(r2);
      assert.equal(receipt2.firstNumber, 2);
      assert.equal(receipt2.pieces, 2);
      assert.equal(receipt2.paid.toNumber(), 2 * PRICE);
      assert.equal(await vaultBalance(vaultPda(edition)), 3 * (PRODUCTION + RESERVE));
      assert.equal(await vaultBalance(helpPda(edition)), 3 * HELP);
    });

    it("won't sell past the cap, or settle while still open", async () => {
      await expectError(preorder(buyer2, edition, 2), "NotEnoughPieces");
      await expectError(settle(edition), "StillOpen");
    });

    it("settles as soon as the last piece sells, paying production only", async () => {
      await preorder(buyer1, edition, 1);
      const before = await balance(studio.publicKey);
      await settle(edition);
      const state = await program.account.edition.fetch(edition);
      assert.deepEqual(state.stage, { inProduction: {} });
      assert.equal((await balance(studio.publicKey)) - before, 4 * PRODUCTION);
      assert.equal(await vaultBalance(vaultPda(edition)), 4 * RESERVE);
      assert.equal(await vaultBalance(helpPda(edition)), 4 * HELP);
    });

    it("only the admin can post proof, and release waits for the review window", async () => {
      await expectError(postProof(edition, stranger), "ConstraintHasOne");
      await postProof(edition);
      await expectError(releaseHelp(edition), "ReviewWindowOpen");
    });

    it("releases the whole help share to the named delivery after review", async () => {
      const state = await program.account.edition.fetch(edition);
      await waitPast(state.proofPostedAt.toNumber() + state.reviewSecs);
      const before = await balance(deliveryPayee.publicKey);
      await setPaused(true); // a pause can't hold the help share back
      await releaseHelp(edition);
      await setPaused(false);
      assert.equal((await balance(deliveryPayee.publicKey)) - before, 4 * HELP);
      assert.deepEqual((await program.account.edition.fetch(edition)).help, { released: {} });
      await expectError(returnHelp(edition, r1, buyer1), "HelpSettled");
    });

    it("moves through production, then releases the reserve to the studio", async () => {
      const adminEdition = { admin: admin.publicKey, config: configPda, edition };
      await program.methods.advanceStage().accountsPartial(adminEdition).rpc();
      await program.methods
        .markFulfilled()
        .accountsPartial({ ...adminEdition, receipt: r1 })
        .rpc();
      assert.isTrue((await program.account.receipt.fetch(r1)).fulfilled);
      await program.methods.advanceStage().accountsPartial(adminEdition).rpc();

      const before = await balance(studio.publicKey);
      await program.methods
        .releaseReserve()
        .accountsPartial({
          ...adminEdition,
          vault: vaultPda(edition),
          studioToken: tokenOf.get(studio.publicKey.toBase58())!,
          usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      assert.equal((await balance(studio.publicKey)) - before, 4 * RESERVE);
    });
  });

  describe("an edition that doesn't fill", () => {
    it("refunds every buyer in full, once, even while paused", async () => {
      const edition = await createEdition({ min: 3, max: 5, deadlineIn: 4, deliveryIn: 60, reviewSecs: 1 });
      const before = await balance(buyer1.publicKey);
      const receipt = await preorder(buyer1, edition, 1);
      const deadline = (await program.account.edition.fetch(edition)).deadline.toNumber();

      await setPaused(true);
      await waitPast(deadline);
      await expectError(preorder(buyer2, edition, 1), "Paused");
      await settle(edition);
      assert.deepEqual((await program.account.edition.fetch(edition)).stage, { failed: {} });

      await refund(edition, receipt, buyer1);
      assert.equal(await balance(buyer1.publicKey), before);
      await expectError(refund(edition, receipt, buyer1), "AlreadyRefunded");
      await setPaused(false);
      await expectError(preorder(buyer2, edition, 1), "PreordersClosed");
    });
  });

  describe("an edition whose delivery is never proven", () => {
    it("sends each buyer's help share back after the delivery deadline", async () => {
      const edition = await createEdition({ min: 1, max: 2, deadlineIn: 4, deliveryIn: 8, reviewSecs: 1 });
      const receipt = await preorder(buyer2, edition, 1);
      const state = await program.account.edition.fetch(edition);
      await waitPast(state.deadline.toNumber());
      await settle(edition);

      await expectError(returnHelp(edition, receipt, buyer2), "DeliveryDeadlineNotPassed");
      await waitPast(state.deliveryDeadline.toNumber());
      await expectError(postProof(edition), "DeliveryDeadlinePassed");

      const before = await balance(buyer2.publicKey);
      await returnHelp(edition, receipt, buyer2);
      assert.equal((await balance(buyer2.publicKey)) - before, HELP);
      assert.deepEqual((await program.account.edition.fetch(edition)).help, { returning: {} });
      await expectError(returnHelp(edition, receipt, buyer2), "AlreadyReturned");
      await expectError(releaseHelp(edition), "NoProof");
    });
  });

  describe("a pause can't trap buyers", () => {
    it("holds a filled edition's production money, then opens refunds after the delivery deadline", async () => {
      const edition = await createEdition({ min: 1, max: 3, deadlineIn: 4, deliveryIn: 8, reviewSecs: 1 });
      const before = await balance(buyer1.publicKey);
      const receipt = await preorder(buyer1, edition, 1);
      const state = await program.account.edition.fetch(edition);
      await setPaused(true);
      await waitPast(state.deadline.toNumber());
      await expectError(settle(edition), "Paused");
      await waitPast(state.deliveryDeadline.toNumber());
      await settle(edition);
      assert.deepEqual((await program.account.edition.fetch(edition)).stage, { failed: {} });
      await refund(edition, receipt, buyer1);
      assert.equal(await balance(buyer1.publicKey), before);
      await setPaused(false);
    });
  });

  describe("proof and the reserve", () => {
    it("a withdrawn proof can't release anything, and the reserve only pays a receipt's own buyer", async () => {
      const edition = await createEdition({ min: 1, max: 2, deadlineIn: 4, deliveryIn: 60, reviewSecs: 1 });
      const receipt = await preorder(buyer2, edition, 1);
      await waitPast((await program.account.edition.fetch(edition)).deadline.toNumber());
      await settle(edition);
      await expectError(settle(edition), "WrongStage");

      await postProof(edition);
      await program.methods.rejectProof().accountsPartial({ admin: admin.publicKey, config: configPda, edition }).rpc();
      const after = await program.account.edition.fetch(edition);
      assert.deepEqual(after.help, { locked: {} });
      // Even after the withdrawn proof's review window would have closed, nothing can be released.
      await waitPast((await chainTime()) + after.reviewSecs);
      await expectError(releaseHelp(edition), "NoProof");

      const payReserve = (to: Keypair) =>
        program.methods
          .payFromReserve(new BN(RESERVE))
          .accountsPartial({
            admin: admin.publicKey,
            config: configPda,
            edition,
            receipt,
            buyerToken: tokenOf.get(to.publicKey.toBase58())!,
            vault: vaultPda(edition),
            usdcMint,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();
      await expectError(payReserve(stranger), "WrongOwner");
      const before = await balance(buyer2.publicKey);
      await payReserve(buyer2);
      assert.equal((await balance(buyer2.publicKey)) - before, RESERVE);
    });
  });

  describe("admin handover", () => {
    it("takes two steps, and the old admin loses control", async () => {
      await program.methods
        .proposeAdmin(stranger.publicKey)
        .accountsPartial({ admin: admin.publicKey, config: configPda })
        .rpc();
      await expectError(
        program.methods
          .acceptAdmin()
          .accountsPartial({ newAdmin: buyer1.publicKey, config: configPda })
          .signers([buyer1])
          .rpc(),
        "NoPendingAdmin"
      );
      await program.methods
        .acceptAdmin()
        .accountsPartial({ newAdmin: stranger.publicKey, config: configPda })
        .signers([stranger])
        .rpc();
      await expectError(setPaused(true), "ConstraintHasOne");
      assert.ok((await program.account.config.fetch(configPda)).admin.equals(stranger.publicKey));

      // The new admin hands it back the same way, so a shared chain (devnet) keeps its admin.
      await program.methods
        .proposeAdmin(admin.publicKey)
        .accountsPartial({ admin: stranger.publicKey, config: configPda })
        .signers([stranger])
        .rpc();
      await program.methods.acceptAdmin().accountsPartial({ newAdmin: admin.publicKey, config: configPda }).rpc();
      assert.ok((await program.account.config.fetch(configPda)).admin.equals(admin.publicKey));
    });
  });

  // The daily writes made-up days and throwaway bears, so it runs on a local chain only: on devnet its record
  // stays the real one, written by the scribe.
  describe("the daily", () => {
    const FOIL = 2 * USDC;
    const [dailyPda] = PublicKey.findProgramAddressSync([Buffer.from("daily")], program.programId);
    const dayPda = (index: number) =>
      PublicKey.findProgramAddressSync([Buffer.from("day"), u32(index)], program.programId)[0];
    const bearPda = (owner: PublicKey) =>
      PublicKey.findProgramAddressSync([Buffer.from("bear"), owner.toBuffer()], program.programId)[0];
    const foilPda = (index: number, owner: PublicKey) =>
      PublicKey.findProgramAddressSync([Buffer.from("foil"), u32(index), owner.toBuffer()], program.programId)[0];
    const usd6 = (n: number) => new BN(Math.round(n * 1e6));
    let today = 0;
    let firstDay = 0;
    let treasuryToken: PublicKey;

    const dailyArgs = (foilPrice = FOIL, scribe = admin.publicKey) => ({
      scribe,
      treasury: studio.publicKey,
      foilPrice: new BN(foilPrice),
    });
    const facts = (open: number, close: number, more: Partial<Record<"low" | "high", number>> = {}) => ({
      solOpen: usd6(open),
      solClose: usd6(close),
      solLow: usd6(more.low ?? Math.min(open, close)),
      solHigh: usd6(more.high ?? Math.max(open, close)),
      solVolume: new BN(4_100_000_000),
      marketOpen: new BN(3_200_000_000_000),
      marketClose: new BN(3_150_000_000_000),
      factsHash: sha256(`day-${open}-${close}`),
    });
    const postDay = (index: number, f: ReturnType<typeof facts>, scribe = admin) =>
      program.methods
        .postDay(index, f)
        .accountsPartial({ scribe: scribe.publicKey, daily: dailyPda, day: dayPda(index) })
        .signers(scribe === admin ? [] : [scribe])
        .rpc();
    const join = (owner: Keypair, colour: number, payer: Keypair = owner) =>
      program.methods
        .join(colour)
        .accountsPartial({ payer: payer.publicKey, owner: owner.publicKey, config: configPda, daily: dailyPda, bear: bearPda(owner.publicKey) })
        .signers(payer === admin ? [owner] : [owner, payer].filter((k, i, a) => a.indexOf(k) === i))
        .rpc();
    const collect = (owner: Keypair, index: number, bear = bearPda(owner.publicKey)) =>
      program.methods
        .collect(index)
        .accountsPartial({ owner: owner.publicKey, config: configPda, daily: dailyPda, day: dayPda(index), bear })
        .signers([owner])
        .rpc();
    const buyFoil = (buyer: Keypair, index: number, treasury = treasuryToken) =>
      program.methods
        .buyFoil(index)
        .accountsPartial({
          buyer: buyer.publicKey,
          config: configPda,
          daily: dailyPda,
          day: dayPda(index),
          bear: bearPda(buyer.publicKey),
          foil: foilPda(index, buyer.publicKey),
          buyerToken: tokenOf.get(buyer.publicKey.toBase58())!,
          treasuryToken: treasury,
          usdcMint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([buyer])
        .rpc();
    const lamports = (k: PublicKey) => connection.getBalance(k, "confirmed");
    const shelved = (shelf: number[], index: number) => {
      const slot = index - firstDay;
      return (shelf[slot >> 3] & (1 << (slot & 7))) !== 0;
    };

    before(async function () {
      if (!local) this.skip();
      today = Math.floor((await chainTime()) / 86_400);
      firstDay = today - 30;
      treasuryToken = tokenOf.get(studio.publicKey.toBase58())!;
    });

    it("only the admin opens the daily, and only its scribe writes a day", async () => {
      await expectError(
        program.methods
          .openDaily(dailyArgs(), firstDay)
          .accountsPartial({ admin: stranger.publicKey, config: configPda, daily: dailyPda })
          .signers([stranger])
          .rpc(),
        "ConstraintHasOne"
      );
      await expectError(
        program.methods.openDaily(dailyArgs(0), firstDay).accountsPartial({ admin: admin.publicKey, config: configPda, daily: dailyPda }).rpc(),
        "ZeroPrice"
      );
      await program.methods.openDaily(dailyArgs(), firstDay).accountsPartial({ admin: admin.publicKey, config: configPda, daily: dailyPda }).rpc();
      const daily = await program.account.daily.fetch(dailyPda);
      assert.equal(daily.firstDay, firstDay);
      assert.equal(daily.foilPrice.toNumber(), FOIL);
      assert.equal(daily.bears, 0);

      await expectError(postDay(today - 1, facts(100, 101), stranger), "ConstraintHasOne");
      await expectError(
        program.methods.setDaily(dailyArgs()).accountsPartial({ admin: stranger.publicKey, config: configPda, daily: dailyPda }).signers([stranger]).rpc(),
        "ConstraintHasOne"
      );
    });

    it("writes a day only once it's over, and the program picks the reaction", async () => {
      await expectError(postDay(today, facts(100, 101)), "DayNotOver");
      await expectError(postDay(firstDay - 1, facts(100, 101)), "BeforeFirstDay");
      await expectError(postDay(today - 9, facts(100, 101, { low: 102, high: 99 })), "BadFacts");
      await expectError(postDay(today - 9, facts(0, 101)), "BadFacts");

      // How far SOL moved from open to close: under 2% asleep, under 5% stare, under 10% brow, else away.
      const cases: [number, number, number, number][] = [
        [today - 2, 100, 101.9, 0],
        [today - 3, 100, 102, 1],
        [today - 4, 100, 95.1, 1],
        [today - 5, 100, 107, 2],
        [today - 6, 100, 90.01, 2],
        [today - 7, 100, 90, 3],
        [today - 8, 100, 131, 3],
      ];
      for (const [index, open, close, reaction] of cases) {
        await postDay(index, facts(open, close));
        assert.equal((await program.account.day.fetch(dayPda(index))).reaction, reaction, `${open} to ${close}`);
      }
      await postDay(today - 1, facts(182.4, 176.7, { low: 175.2, high: 184.1 }));
      const day = await program.account.day.fetch(dayPda(today - 1));
      assert.equal(day.index, today - 1);
      assert.equal(day.reaction, 1);
      assert.equal(day.solLow.toNumber(), 175_200_000);
      await expectError(postDay(today - 1, facts(182.4, 176.7)), "already in use");
    });

    it("gives anyone a numbered bear in their colour, and the studio can pay its rent", async () => {
      await expectError(join(buyer1, 5, admin), "BadColour");
      const before = await lamports(buyer1.publicKey);
      await join(buyer1, 0, admin); // the studio pays: the buyer's SOL doesn't move
      assert.equal(await lamports(buyer1.publicKey), before);
      const bear = await program.account.bear.fetch(bearPda(buyer1.publicKey));
      assert.ok(bear.owner.equals(buyer1.publicKey));
      assert.equal(bear.number, 1);
      assert.equal(bear.colour, 0);

      await join(buyer2, 3);
      assert.equal((await program.account.bear.fetch(bearPda(buyer2.publicKey))).number, 2);
      assert.equal((await program.account.daily.fetch(dailyPda)).bears, 2);
      await expectError(join(buyer1, 1, admin), "already in use");
    });

    it("collects a day free, once, and only on the day after it", async () => {
      const before = await lamports(buyer1.publicKey);
      await collect(buyer1, today - 1);
      assert.equal(await lamports(buyer1.publicKey), before); // the studio paid the fee
      const bear = await program.account.bear.fetch(bearPda(buyer1.publicKey));
      assert.isTrue(shelved(bear.shelf, today - 1));
      assert.isFalse(shelved(bear.shelf, today - 2));
      assert.equal(bear.collected, 1);
      assert.equal((await program.account.day.fetch(dayPda(today - 1))).collected, 1);

      await expectError(collect(buyer1, today - 1), "AlreadyCollected");
      await expectError(collect(buyer1, today - 2), "DayClosed");
      await expectError(collect(stranger, today - 1, bearPda(buyer2.publicKey)), "ConstraintSeeds");
    });

    it("sells a foil into the treasury, numbered, and it collects the day too", async () => {
      await expectError(buyFoil(buyer2, today - 1, tokenOf.get(buyer1.publicKey.toBase58())!), "WrongOwner");
      const [paid, held] = [await balance(buyer2.publicKey), await balance(studio.publicKey)];
      await buyFoil(buyer2, today - 1);
      assert.equal(paid - (await balance(buyer2.publicKey)), FOIL);
      assert.equal((await balance(studio.publicKey)) - held, FOIL);
      const foil = await program.account.foil.fetch(foilPda(today - 1, buyer2.publicKey));
      assert.equal(foil.number, 1);
      assert.equal(foil.day, today - 1);
      const bear = await program.account.bear.fetch(bearPda(buyer2.publicKey));
      assert.isTrue(shelved(bear.shelf, today - 1));
      assert.equal(bear.foils, 1);

      await buyFoil(buyer1, today - 1); // already collected: the foil doesn't count it twice
      const day = await program.account.day.fetch(dayPda(today - 1));
      assert.equal(day.foils, 2);
      assert.equal(day.collected, 2);
      assert.equal((await program.account.foil.fetch(foilPda(today - 1, buyer1.publicKey))).number, 2);
      await expectError(buyFoil(buyer2, today - 1), "already in use");
      await expectError(buyFoil(buyer2, today - 2), "DayClosed");
    });

    it("a pause stops new bears, collecting and foils, and nothing else changes", async () => {
      await join(stranger, 4, admin);
      await setPaused(true);
      const late = Keypair.generate();
      await expectError(join(late, 2, admin), "Paused");
      await expectError(collect(stranger, today - 1), "Paused");
      await expectError(buyFoil(stranger, today - 1), "Paused");
      await setPaused(false);
      await collect(stranger, today - 1);
      assert.equal((await program.account.day.fetch(dayPda(today - 1))).collected, 3);
    });
  });
});
