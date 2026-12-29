// About, privacy and how the readings are made.
import { Text } from "@/components/text";
import { router } from "expo-router";
import { Button, Card, H1, Page, u } from "@/components/ui";
import { clearAll } from "@/lib/store";

export default function About() {
  return (
    <Page title="About">
      <H1>How Aether works</H1>
      <Card title="Privacy">
        <Text style={u.body}>Your birth details and projects stay on this device. Aether has no account and no tracking. Clearing your data below removes everything on this device.</Text>
        <Text style={u.body}>The one exception is the stock pulls waitlist on the 2027 card: if you join, your email and sign are stored with our database provider, Supabase, only to tell you when pulls open. We never share it. To be removed, contact us and we’ll delete it.</Text>
      </Card>
      <Card title="Where the readings come from">
        <Text style={u.body}>Planet positions are calculated from real astronomy for your birth moment and for every day ahead. Numerology uses the Pythagorean system: your birth date and, if you give it, your full birth name. The same details always give the same reading.</Text>
        <Text style={u.body}>Lucky days weigh transits to your chart (and your project’s founding chart), Mercury, Venus and Mars retrogrades, the Moon’s phase and sign, the weekday’s planet and your personal day number.</Text>
        <Text style={u.body}>Today’s basket: your sign’s element picks a family of nine xStocks, ranked by their real 24-hour move on Solana mainnet (via Jupiter). Your lucky number is your numerology personal day (birthday plus today’s date); stocks whose own number is in harmony with yours come first, and the top three are your basket. The tarot card is the Major Arcana of your lucky number.</Text>
      </Card>
      <Card title="Please read">
        <Text style={u.body}>Aether is for reflection and timing. It is not financial, medical or legal advice. Never invest money you can’t afford to lose because of a reading, and see a doctor for anything about your health.</Text>
        <Text style={u.small}>Places from GeoNames (CC BY 4.0). Planet maths by astronomy-engine (MIT).</Text>
      </Card>
      <Button ghost onPress={() => { clearAll(); router.replace("/"); }} label="Delete all my data">Delete all my data</Button>
    </Page>
  );
}
