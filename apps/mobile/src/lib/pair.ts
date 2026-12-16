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


// Set before navigating home: jump straight to "Now, them", optionally with them filled in.
let jump: { b?: PersonDraft } | null = null;
export const goToThem = (b?: PersonDraft) => { jump = { b }; };
export const takeJump = () => { const j = jump; jump = null; return j; };
