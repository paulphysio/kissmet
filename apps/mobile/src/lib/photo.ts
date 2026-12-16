// Takes or picks one photo and returns it as a small base64 JPEG for the
// reader. Returns null if the person cancels. Nothing is saved anywhere.
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { ChatError } from "@/lib/chat";

export async function getPhoto(source: "camera" | "selfie" | "library"): Promise<string | null> {
  if (source !== "library") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new ChatError("Camera access is off. You can switch it on in Settings, or choose a photo instead.");
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 0.9,
    ...(source === "selfie" ? { cameraType: ImagePicker.CameraType.front } : {}),
  };
  const res = source === "library" ? await ImagePicker.launchImageLibraryAsync(opts) : await ImagePicker.launchCameraAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  // Shrink before sending: smaller upload, and the reader doesn't need more.
  const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize({ width: 1024 }).renderAsync();
  const img = await ref.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  if (!img.base64) throw new ChatError("Couldn't prepare that photo. Try another one.");
  return img.base64;
}
