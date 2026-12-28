# Aether payout server (devnet)

A Cloudflare Worker (free plan) that sends **devnet test tokens** for Aether stock-pack pulls. These tokens have no value and are not shares.

1. The app pays for a pack on devnet: SOL goes to the treasury with a memo such as `aether:pack:Leo:25:<code>`.
2. The app calls `POST /claim {"sig": "<payment signature>"}`. For a gift it adds `"to": "<wallet address>"`.
3. The worker reads the payment from devnet. It must be confirmed, go to `TREASURY`, pay the full price, and carry an Aether memo. The sign and pack size come from the memo.
4. It re-draws the same pull the app showed, using `apps/aether/src/lib/gacha.ts`.
5. It mints each stock to the wallet at a fixed demo price (6 decimals), plus 1 soulbound tarot badge, with the memo `aether:payout:<payment sig>`.

A single Durable Object (`Ledger`) records each payout before sending it, so a payment is never paid out twice. That holds even when two claims arrive at once or devnet is slow. A pack always goes to whoever paid for it. A gift goes to the first wallet that claims it.

## Keys

- `TREASURY` receives pack payments (a var in `wrangler.toml`; it must match `EXPO_PUBLIC_AETHER_TREASURY`).
- `MINTER` is the server's own key. It is the mint authority and pays the fees. Keep about 0.5 devnet SOL in it.
  - Its secret is in `.secrets/minter-devnet.json`, which is git-ignored.
  - On Cloudflare it is the secret `MINTER_SECRET`. Never commit it.

## Set up (once)

```sh
cd apps/aether-worker
npx tsx scripts/setup-mints.ts .secrets/minter-devnet.json --estimate   # SOL needed (about 0.2)
# Fund the MINTER address at https://faucet.solana.com (devnet), then:
npm run setup-mints        # creates 36 stock mints + 22 badge mints, writes src/mints.json
node -e "process.stdout.write(require('fs').readFileSync('.secrets/minter-devnet.json','utf8').trim())" | npx wrangler secret put MINTER_SECRET
npx wrangler deploy
```

Then set `EXPO_PUBLIC_AETHER_PAYOUT_URL` in `apps/aether/.env` to the worker URL and redeploy the app.

`GET /health` shows whether the worker is ready. `GET /mints` lists the token mints.

## Tests

- `npx vitest run apps/aether` (from the repo root) covers memo parsing, payment checks, the re-draw and token amounts.
- The transactions were also run against the real Token-2022, ATA and Memo programs in LiteSVM: 40 payouts, the badge can't be transferred, and the metadata is right.
