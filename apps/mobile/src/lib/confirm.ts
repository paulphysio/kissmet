// "Are you sure?" that works everywhere. Alert.alert with buttons does nothing
// on the web, so there the browser's own confirm box is used instead.
import { Alert, Platform } from "react-native";

export function confirmDelete(title: string, message: string, action: string, onYes: () => void) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: action, style: "destructive", onPress: onYes },
  ]);
}
