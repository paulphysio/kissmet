# Kissmet

An astrology-first compatibility app. It scores two people across Western synastry, Vedic guna matching, BaZi, numerology and blood group, then turns the result into real-life scenarios and plain daily actions.

Open source under the [GNU AGPL v3](LICENSE). If you run a modified version as a service, you must publish your changes.

## How it works

```
birth data ──► engine (deterministic maths) ──► scores + facts ──► writer (Claude Haiku 5.5) ──► report, notifications
```

The engine decides every score. The AI only writes words from the facts it is given, so the same two people always get the same numbers.

| Package | What it does |
|---|---|
| [`packages/engine`](packages/engine/src) | Charts, synastry aspects, house overlays, 36-point guna milan, BaZi pillars, numerology, the five readings, daily transit facts and best dates. No network, no AI. |
| [`packages/writer`](packages/writer/src) | Report and notification text via the Anthropic API, with structured output and the safety rules in [`voice.ts`](packages/writer/src/voice.ts). |
| `apps/` | Coming next: Expo app (Android, Solana dApp Store, iOS later) and Next.js web. |

## Run it

Requires Node 22+.

```sh
npm install
npm test           # engine + writer tests, no API key needed
npm run demo       # scores two sample people
```

To also generate text with Claude:

```sh
export ANTHROPIC_API_KEY=...     # PowerShell: $env:ANTHROPIC_API_KEY="..."
npm run demo -- --write
```

## Switching on the chat server

Typed "Ask" questions, photo palm and face readings, and private two-person chats
(which unlock the intimacy section) all run on `apps/chat-worker`, a Cloudflare
Worker. Until it is deployed and the app knows its address, those features say
they are "not switched on yet". To switch them on:

```sh
cd apps/chat-worker
npx wrangler login                               # opens a browser, your Cloudflare account
npx wrangler secret put ANTHROPIC_API_KEY        # paste the key when asked; it never goes in the repo
npx wrangler deploy                              # prints https://kissmet-chat.<you>.workers.dev
```

Then create `apps/mobile/.env` (gitignored) with
`EXPO_PUBLIC_CHAT_URL=https://kissmet-chat.<you>.workers.dev`, rebuild the web app
and deploy it. Chats use a Durable Object (free plan is fine): one per chat,
messages delete themselves after 24 hours, and either person can delete a chat for both.

### Meet (finding new people)

Meet runs on the same worker (a second Durable Object, `Directory`). It is
adults-only (checked on the server from the birth date), opt-in, and shows
others only a codename, age, city, sun sign, short bio and the match score.
Block hides two people from each other; an "under 18" report hides a profile at
once, any other three reports hide it. Hidden profiles stay stored for review.
Everything here runs on Cloudflare's free Workers plan: scoring a pair takes
about 1 ms, so each request scores at most 5 new pairs and caches them. The
only running cost is Anthropic (Claude Haiku) for typed questions and photo readings.

### Payments (web, Stripe)

Off until these are set; while off, everything in the app is free.

```sh
cd apps/chat-worker
npx wrangler secret put STRIPE_SECRET_KEY       # sk_live_... (or sk_test_... to try it)
npx wrangler secret put STRIPE_PRICE_PREMIUM    # price_... of a monthly recurring price
npx wrangler secret put STRIPE_PRICE_REPORT     # price_... of a one-off price (optional)
npx wrangler secret put PASS_SECRET             # any long random string; signs purchase passes
```

Premium unlocks the full report and synastry for every match; the one-off
price unlocks them for one match. Stripe hosts the payment page; Kissmet never
sees card details. Customers cancel from Stripe's receipt email (or turn on the
customer portal in Stripe). Apple's App Store would need in-app purchase
instead; this is for the web (and Android, sold outside Google Play billing
only where Google allows it).

### Android app

```sh
cd apps/mobile
npx eas-cli env:create --name EXPO_PUBLIC_CHAT_URL --value https://kissmet-chat.<you>.workers.dev --environment preview --visibility plaintext
npx eas-cli build --platform android --profile preview   # an .apk you can share as a link
```

## Engine notes

- Planet positions come from [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT), accurate to about an arcminute. Houses are whole-sign from the ascendant.
- Birth time is optional. Without it we use local noon, skip the rising sign, houses and hour pillar, and say so in `caveats`.
- Vedic matching uses the sidereal Moon with the Lahiri ayanamsa. Traditional tables assume a groom and a bride; Kissmet scores asymmetric kootas both ways and averages them.
- **Before launch:** cross-check guna totals against two established kundli calculators for at least 10 known pairs, especially the Vashya table, which varies between sources.

## Product rules baked into the code

- The intimacy section unlocks only when both people have joined a private chat, are 18 or over (from their own birth date) and both said yes. Either can say no or delete the chat, which locks it again.
- No one's menstrual cycle, health or appearance is ever sent to the model or shown to a match. The cycle tracker is for yourself only and stays on the phone.
- Readings describe preferences and communication, never whether someone will consent.

See [docs/blueprint.html](docs/blueprint.html) for the roadmap.
