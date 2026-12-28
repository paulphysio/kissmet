// Phones (native): shows one of the website's three.js scenes in a see-through
// web view, so the app's 3D is the same code as the web's. The page is
// /embed on the live site (app/embed.tsx). Until it says "ready" (or if the
// phone is offline) the flat fallback is shown instead. Touches pass through,
// so scrolling works; the scene tilts with the phone's motion sensor.
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type Ref } from "react";
import { StyleSheet, View } from "react-native";
import { WebView as RNWebView } from "react-native-webview";

// react-native-webview 14 types resolve to never under this TypeScript; type
// just the props used here.
interface WebViewHandle { injectJavaScript(js: string): void }
const WebView = RNWebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebViewHandle>; onMessage?: (e: { nativeEvent: { data: string } }) => void }>;

export const SCENE_SITE = (process.env.EXPO_PUBLIC_SITE_URL || "https://physionerdy-aether.expo.app").replace(/\/$/, "");

export interface EmbedProps {
  scene: "pack" | "relic" | "orrery" | "sky";
  /** Fixed for the life of the view (changing them reloads it). */
  query?: Record<string, string | undefined>;
  /** Sent to the page whenever they change. */
  live?: Record<string, unknown>;
  height?: number;
  fill?: boolean;
  fallback?: ReactNode;
  onReady?: (ready: boolean) => void;
  onMessage?: (msg: { type: string }) => void;
}

export function Embed({ scene, query = {}, live, height, fill, fallback, onReady, onMessage }: EmbedProps) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const cbs = useRef({ onReady, onMessage });
  useEffect(() => { cbs.current = { onReady, onMessage }; });

  const qs = Object.entries({ scene, ...query }).filter(([, v]) => v != null).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  const uri = `${SCENE_SITE}/embed?${qs}`;
  const liveJson = JSON.stringify(live ?? {});

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.__aether && window.__aether(${liveJson}); true;`);
  }, [ready, liveJson]);

  const mark = (r: boolean) => { setReady(r); cbs.current.onReady?.(r); };

  return (
    <View pointerEvents="none" style={fill ? StyleSheet.absoluteFill : { width: "100%", height }}>
      {!ready && fallback ? <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>{fallback}</View> : null}
      <WebView
        ref={ref}
        source={{ uri }}
        style={{ flex: 1, backgroundColor: "transparent", opacity: ready ? 1 : 0 }}
        containerStyle={{ backgroundColor: "transparent" }}
        originWhitelist={["https://*"]}
        scrollEnabled={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        setSupportMultipleWindows={false}
        allowsInlineMediaPlayback
        androidLayerType="hardware"
        cacheEnabled
        onMessage={(e) => {
          let m: { type?: string } = {};
          try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
          if (m.type === "ready") mark(true);
          else if (m.type) cbs.current.onMessage?.(m as { type: string });
        }}
        onError={() => mark(false)}
        onHttpError={() => mark(false)}
        onRenderProcessGone={() => mark(false)}
      />
    </View>
  );
}
