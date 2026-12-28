// Text with Aether's default font (Inter on the web). Every screen imports Text from here.
import { Text as RNText, type TextProps } from "react-native";
import { F } from "@/lib/theme";

const base = { fontFamily: F.sans };

export function Text(props: TextProps) {
  return <RNText {...props} style={[base, props.style]} />;
}
