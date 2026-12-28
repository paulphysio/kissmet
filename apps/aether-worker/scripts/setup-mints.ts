// Creates the devnet test tokens Aether pays out, once: one Token-2022 mint per stock ("NVDAx", 6 decimals)
// and one soulbound (non-transferable) mint per tarot badge. The minting key (MINTER) is the mint authority.
// Safe to run again: mints already listed in src/mints.json are skipped.
//
//   npx tsx scripts/setup-mints.ts .secrets/minter-devnet.json            create what's missing
//   npx tsx scripts/setup-mints.ts .secrets/minter-devnet.json --estimate  just print the SOL needed
import { readFileSync, writeFileSync } from "node:fs";
import { Connection, Keypair, sendAndConfirmTransaction } from "@solana/web3.js";
import { ALL_TICKERS, BADGES } from "../../aether/src/lib/gacha";
import type { Mints } from "../src/claim";
import { createMintTx } from "../src/tx";

const RPC = process.env.SOLANA_RPC || "https://api.devnet.solana.com";
const OUT = new URL("../src/mints.json", import.meta.url);
const [keyFile, flag] = process.argv.slice(2);
if (!keyFile) { console.error("Usage: setup-mints <minter-keypair.json> [--estimate]"); process.exit(1); }

const minter = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(keyFile, "utf8")) as number[]));
const mints = JSON.parse(readFileSync(OUT, "utf8")) as Mints;

type Job = { kind: "stocks" | "badges"; key: string; name: string; symbol: string; decimals: number; soulbound: boolean };
const jobs: Job[] = [
  ...ALL_TICKERS.filter((t) => !mints.stocks[t]).map((t) => ({ kind: "stocks" as const, key: t, name: `${t} (Aether test stock)`, symbol: t, decimals: 6, soulbound: false })),
  ...BADGES.filter((b) => !mints.badges[b]).map((b) => ({ kind: "badges" as const, key: b, name: `${b} (Aether badge)`, symbol: "TAROT", decimals: 0, soulbound: true })),
];

const total = jobs.reduce((s, j) => s + createMintTx(j, Keypair.generate().publicKey, minter.publicKey).lamports + 5000, 0);
console.log(`Minter ${minter.publicKey.toBase58()}: ${jobs.length} mints to create, about ${(total / 1e9).toFixed(3)} SOL.`);
if (flag === "--estimate" || !jobs.length) process.exit(0);

const conn = new Connection(RPC, "confirmed");
const have = await conn.getBalance(minter.publicKey);
if (have < total) { console.error(`Not enough devnet SOL: have ${(have / 1e9).toFixed(3)}. Get some at https://faucet.solana.com`); process.exit(1); }

for (const j of jobs) {
  const mint = Keypair.generate();
  const { tx } = createMintTx(j, mint.publicKey, minter.publicKey);
  await sendAndConfirmTransaction(conn, tx, [minter, mint]);
  mints[j.kind][j.key] = mint.publicKey.toBase58();
  writeFileSync(OUT, JSON.stringify(mints, null, 2) + "\n"); // save after each one, so a rerun picks up where it stopped
  console.log(`${j.key}: ${mint.publicKey.toBase58()}`);
}
console.log("Done. Commit src/mints.json and redeploy the worker.");
