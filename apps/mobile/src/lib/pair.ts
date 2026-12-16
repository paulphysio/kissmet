// Holds the pair the user just entered, so the result screen can read it
// without stuffing birth data into the URL.
import type { Person } from "@kissmet/engine";
import type { PersonDraft } from "@/components/PersonForm";

let current: { a: Person; b: Person } | null = null;

export function toPerson(d: PersonDraft): Person {
  return {
    name: d.name.trim(),
    birth: {
      date: d.date,
      time: d.time || undefined,
      tz: d.city!.tz,
      lat: d.city!.lat,
      lon: d.city!.lon,
    },
    bloodGroup: d.blood ?? undefined,
  };
}

export const setPair = (a: Person, b: Person) => { current = { a, b }; };
export const getPair = () => current;

// "Me": the user's own details, kept for this session so the match flow can reuse them.
let me: PersonDraft | null = null;
export const setMe = (d: PersonDraft) => { me = d; };
export const getMe = () => me;

// Set by Know yourself before going back: home jumps straight to "Now, them".
let jump = false;
export const goToThem = () => { jump = true; };
export const takeJump = () => { const j = jump; jump = false; return j; };
