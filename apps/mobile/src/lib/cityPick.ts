// Hands a chosen city back from the picker screen to the form that opened it.
import type { City } from "./cities";

type Listener = (city: City) => void;
let waiting: Listener | null = null;

export function awaitCity(listener: Listener) {
  waiting = listener;
}
export function deliverCity(city: City) {
  const fn = waiting;
  waiting = null;
  fn?.(city);
}
