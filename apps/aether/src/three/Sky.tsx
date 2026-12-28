// Phones (native): the website's star field (Sky.web.tsx) behind every screen,
// in a see-through web view. Offline it is simply the plain dark background.
import { Embed } from "./Embed";

export function Sky() {
  return <Embed scene="sky" fill />;
}
