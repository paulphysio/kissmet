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
