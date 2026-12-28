// Builds the two kinds of transaction the minting key signs. Kept apart so tests can run them for real.
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import {
  ExtensionType, TOKEN_2022_PROGRAM_ID, LENGTH_SIZE, TYPE_SIZE, getMintLen, getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction, createMintToInstruction,
  createInitializeMetadataPointerInstruction, createInitializeMintInstruction, createInitializeNonTransferableMintInstruction,
} from "@solana/spl-token";
import { createInitializeInstruction, pack } from "@solana/spl-token-metadata";
import type { Line } from "./claim";

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

/** Mint each line to `to` (creating its token account if needed), with an "aether:payout:<sig>" memo. */
export function payoutTx(lines: Line[], to: PublicKey, minter: PublicKey, paymentSig: string): Transaction {
  const t = new Transaction();
  for (const l of lines) {
    const mint = new PublicKey(l.mint);
    const ata = getAssociatedTokenAddressSync(mint, to, false, TOKEN_2022_PROGRAM_ID);
    t.add(createAssociatedTokenAccountIdempotentInstruction(minter, ata, to, mint, TOKEN_2022_PROGRAM_ID));
    t.add(createMintToInstruction(mint, ata, minter, l.amount, [], TOKEN_2022_PROGRAM_ID));
  }
  t.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(`aether:payout:${paymentSig}`) }));
  t.feePayer = minter;
  return t;
}

export interface MintSpec { name: string; symbol: string; decimals: number; soulbound: boolean }
const rent = (bytes: number) => (128 + bytes) * 3480 * 2; // rent-exempt minimum, in lamports

/** Lamports and the transaction to create one Token-2022 mint with its name and symbol on it. */
export function createMintTx(spec: MintSpec, mint: PublicKey, minter: PublicKey): { lamports: number; tx: Transaction } {
  const exts = spec.soulbound ? [ExtensionType.MetadataPointer, ExtensionType.NonTransferable] : [ExtensionType.MetadataPointer];
  const space = getMintLen(exts);
  const metaLen = pack({ mint, updateAuthority: minter, name: spec.name, symbol: spec.symbol, uri: "", additionalMetadata: [] }).length;
  const lamports = rent(space + TYPE_SIZE + LENGTH_SIZE + metaLen);
  const tx = new Transaction().add(
    SystemProgram.createAccount({ fromPubkey: minter, newAccountPubkey: mint, space, lamports, programId: TOKEN_2022_PROGRAM_ID }),
    createInitializeMetadataPointerInstruction(mint, minter, mint, TOKEN_2022_PROGRAM_ID),
    ...(spec.soulbound ? [createInitializeNonTransferableMintInstruction(mint, TOKEN_2022_PROGRAM_ID)] : []),
    createInitializeMintInstruction(mint, spec.decimals, minter, null, TOKEN_2022_PROGRAM_ID),
    createInitializeInstruction({ programId: TOKEN_2022_PROGRAM_ID, metadata: mint, updateAuthority: minter, mint, mintAuthority: minter, name: spec.name, symbol: spec.symbol, uri: "" }),
  );
  tx.feePayer = minter;
  return { lamports, tx };
}

