import { createECDH, createPublicKey, generateKeyPairSync, randomBytes, verify as edVerify } from "node:crypto";
import { describe, expect, it } from "vitest";
// http_ece is the reference decoder the web-push library uses.
import * as ece from "http_ece";
import { due, localNow, Pushes, pushHostOk, PushRequest } from "./push";
import { b64url, encrypt, unb64url, vapidAuth, vapidPublic, type VapidJwk } from "./webpush";

function browser() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return { ecdh, auth, sub: { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: b64url(ecdh.getPublicKey()), auth: b64url(auth) } } };
}
function vapid(): VapidJwk {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  return privateKey.export({ format: "jwk" }) as VapidJwk;
}

describe("web push", () => {
  it("encrypts so a browser can read it", async () => {
    const b = browser();
    const msg = JSON.stringify({ title: "Lucky gold · 8am–9am", body: "Flirt out loud." });
    const body = await encrypt(b.sub, new TextEncoder().encode(msg));
    const plain = ece.decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: b.ecdh, authSecret: b.auth });
    expect(plain.toString("utf8")).toBe(msg);
  });

  it("signs a VAPID token the push service can check", async () => {
    const jwk = vapid();
    const header = await vapidAuth(jwk, "https://web.push.apple.com/abc", "https://kissmet.expo.app", 1_700_000_000_000);
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header)!;
    expect(m[4]).toBe(vapidPublic(jwk));
    const claims = JSON.parse(Buffer.from(unb64url(m[2])).toString());
    expect(claims.aud).toBe("https://web.push.apple.com");
    expect(claims.sub).toBe("https://kissmet.expo.app");
    const pub = createPublicKey({ key: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, format: "jwk" });
    const ok = edVerify("sha256", Buffer.from(`${m[1]}.${m[2]}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(unb64url(m[3])));
    expect(ok).toBe(true);
    expect(unb64url(vapidPublic(jwk))).toHaveLength(65);
  });

  it("only sends to real push services", () => {
    expect(pushHostOk("https://web.push.apple.com/x")).toBe(true);
    expect(pushHostOk("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(pushHostOk("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(pushHostOk("https://evil.example.com/x")).toBe(false);
    expect(pushHostOk("https://apple.com.evil.example/x")).toBe(false);
    expect(pushHostOk("http://web.push.apple.com/x")).toBe(false);
    expect(pushHostOk("http://localhost:9/x", ["localhost"])).toBe(true);
  });

  it("refuses birth details and long messages", () => {
    const b = browser();
    const ok = { op: "save", sub: b.sub, tz: "Asia/Kolkata", hour: 8, days: [{ date: "2026-12-22", title: "t", body: "b" }] };
    expect(PushRequest.safeParse(ok).success).toBe(true);
    expect(PushRequest.safeParse({ ...ok, hour: 24 }).success).toBe(false);
    expect(PushRequest.safeParse({ ...ok, days: [{ date: "2026-12-22", title: "t", body: "x".repeat(301) }] }).success).toBe(false);
    expect(PushRequest.safeParse({ ...ok, days: Array(17).fill(ok.days[0]) }).success).toBe(false);
    // Extra fields such as a birth date are dropped, never stored.
    const parsed = PushRequest.parse({ ...ok, birth: "1990-01-01" });
    expect("birth" in parsed).toBe(false);
  });
});

describe("daily timing", () => {
  const days = [{ date: "2026-12-22", title: "Lucky gold", body: "Tip" }];
  // 2026-12-22 03:00 UTC is 08:30 in Kolkata.
  const at = new Date("2026-12-22T03:00:00Z");

  it("reads the local hour, including half-hour zones", () => {
    expect(localNow("Asia/Kolkata", at)).toEqual({ date: "2026-12-22", hour: 8 });
    expect(localNow("Asia/Kathmandu", at)).toEqual({ date: "2026-12-22", hour: 8 });
  });

  it("sends once, at the chosen hour, with that day's message", () => {
    expect(due({ tz: "Asia/Kolkata", hour: 8, days }, at)?.title).toBe("Lucky gold");
    expect(due({ tz: "Asia/Kolkata", hour: 9, days }, at)).toBeNull(); // too early
    expect(due({ tz: "Asia/Kolkata", hour: 8, days, last: "2026-12-22" }, at)).toBeNull(); // already sent
    expect(due({ tz: "Asia/Kolkata", hour: 5, days }, at)).toBeNull(); // more than 2 hours late
    expect(due({ tz: "Asia/Kolkata", hour: 8, days: [] }, at)?.body).toBe("Open Kissmet to crack it.");
  });

  it("sends due messages, forgets dead subscriptions and stale ones", async () => {
    const store = new Map<string, unknown>();
    const storage = {
      get: async <T,>(k: string) => store.get(k) as T | undefined,
      put: async (k: string, v: unknown) => { store.set(k, structuredClone(v)); },
      delete: async (k: string) => store.delete(k),
      list: async <T,>({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix)) as [string, T][]),
    };
    const jwk = vapid();
    const p = new Pushes({ storage, blockConcurrencyWhile: (f) => f() }, { VAPID_JWK: JSON.stringify(jwk) });
    const save = (endpoint: string, hour: number) => p.fetch(new Request("https://push/", {
      method: "POST",
      body: JSON.stringify({ op: "save", sub: { ...browser().sub, endpoint }, tz: "Asia/Kolkata", hour, days }),
    }));
    expect((await save("https://web.push.apple.com/live", 8)).status).toBe(200);
    expect((await save("https://web.push.apple.com/gone", 8)).status).toBe(200);
    expect((await save("https://web.push.apple.com/later", 20)).status).toBe(200);
    expect((await save("https://evil.example.com/x", 8)).status).toBe(400);

    const calls: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string) => { calls.push(url); return new Response(null, { status: url.endsWith("gone") ? 410 : 201 }); }) as typeof fetch;
    try {
      expect(await p.tick(at)).toEqual({ sent: 1, removed: 1, failed: 0 });
      expect(await p.tick(at)).toEqual({ sent: 0, removed: 0, failed: 0 }); // not twice in a day
      expect(calls.sort()).toEqual(["https://web.push.apple.com/gone", "https://web.push.apple.com/live"]);
      // Re-saving the same day (app reopened) doesn't send again.
      await save("https://web.push.apple.com/live", 8);
      expect((await p.tick(at)).sent).toBe(0);
      // A month without opening the app: forgotten.
      expect((await p.tick(new Date(Date.now() + 31 * 86400_000))).removed).toBe(2);
      // Turning it off deletes it.
      await save("https://web.push.apple.com/x", 8);
      await p.fetch(new Request("https://push/", { method: "POST", body: JSON.stringify({ op: "remove", endpoint: "https://web.push.apple.com/x" }) }));
      expect([...store.keys()]).toEqual([]);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
