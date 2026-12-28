# Aether

Spiritual tech, separate from Kissmet but built on its astrology engine
(`@kissmet/engine`). Three readings, all worked out on the device:

- **Higher self**: North and South Node, Sun, Moon, Saturn and Jupiter, plus
  life path, maturity ("higher self"), expression, soul urge, personality and
  birthday numbers. `src/lib/higher.ts`
- **Lucky days**: the best and worst days to launch, invest, sign, raise money
  or hire, for you and optionally a project's founding chart. Scores transits,
  Mercury/Venus/Mars retrogrades, Moon phase and sign, the weekday's planet and
  personal/universal day numbers, and gives the best planetary hour.
  `src/lib/lucky.ts`
- **Life course**: six stages from childhood to old age across money, love,
  family, luck, milestones, health, loss and grief, and business. Uses the four
  numerology pinnacles and the exact dates of Jupiter and Saturn returns, Saturn
  squares and oppositions, Uranus, Neptune and Pluto cycles and nodal returns.
  `src/lib/life.ts`

No account, no server, no tracking: details stay in the device's storage.
It is reflection and timing, never financial, medical or legal advice, and it
never predicts illness or death.

The money features in the Aether pitch deck (stock packs, wallet, "buy"
signals) are deliberately not built: they need real funds and a legal review.

```sh
npm install                                     # from the repo root
cd apps/aether
npx expo start --web                            # develop
npx vitest run src                              # tests
npx expo export --platform web --output-dir dist-web
node ../../scripts/make-aether-icons.mjs        # regenerate icons
```

## Stock packs (devnet demo)

Lì xì stock packs for the hackathon demo: `/packs`, `/pull`, `/gift`, `/open`, `/collection`, `/verify`.

- **Paying:** a browser wallet (Phantom, Solflare, Backpack, via the Wallet Standard) pays devnet SOL to the treasury, with a memo naming the pack: `aether:pack:<sign>:<tier>:<code>`. Test price: 0.01 SOL per $1.
- **Fair draw:** seed = SHA-256(signature ‖ `aether:<sign>:<tier>`); `src/lib/gacha.ts` turns the seed into a pull. Same odds for every sign, about 85% average payout. `/verify` re-draws a pull and re-reads its payment from devnet.
- **Gifts:** the sender pays with memo `aether:gift:<sign>:<tier>:<sealed|exact>:<code>`; the link carries the signature, and the recipient's app checks the payment on chain before the rip.
- **Practice pulls** need no wallet and are drawn on the device.
- **Test tokens:** after a paid reveal, the app asks the payout server (`apps/aether-worker`) to send the pull to the wallet as devnet Token-2022 tokens (`NVDAx` etc., plus a soulbound tarot badge). The server re-checks the payment and re-draws the pull itself. Gift recipients paste or connect a wallet to claim. Practice pulls stay on the device.

Settings (in `apps/aether/.env`, not committed): `EXPO_PUBLIC_AETHER_TREASURY` (devnet address that receives payments), `EXPO_PUBLIC_AETHER_PAYOUT_URL` (the payout server; without it, stocks stay as balances on the device), optional `EXPO_PUBLIC_SOLANA_RPC`.

To test on a phone: open the site inside the Phantom app's browser, with Phantom set to Devnet (Settings › Developer settings › Testnet mode), and get free test SOL at faucet.solana.com.
