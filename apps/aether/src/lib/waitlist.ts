// The waitlist for stock pulls: one email per row in a Supabase table. Uses the
// public "publishable" key, which can only insert (see the table's policy);
// nobody can read the list from the app. Hidden when the keys aren't set.
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? "";

export const waitlistOn = Boolean(URL && KEY);

export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());

export type JoinResult = "joined" | "already" | "invalid" | "failed";

export async function joinWaitlist(email: string, sign: string): Promise<JoinResult> {
  const e = email.trim().toLowerCase();
  if (!validEmail(e)) return "invalid";
  if (!waitlistOn) return "failed";
  try {
    const r = await fetch(`${URL.replace(/\/$/, "")}/rest/v1/waitlist`, {
      method: "POST",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ email: e, sign }),
    });
    if (r.ok) return "joined";
    if (r.status === 409) return "already";
    return "failed";
  } catch {
    return "failed";
  }
}
