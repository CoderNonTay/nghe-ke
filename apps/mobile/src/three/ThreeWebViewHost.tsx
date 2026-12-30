import {
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { MOBILE_3D_RUNTIME_JS } from "./bundle-html";
import {
  buildThreeWebViewHtml,
  type ThreeBridgeEvent,
  type ThreeOutboundMessage,
  type ThreeSceneKind,
} from "./three-bridge";

export interface ThreeWebViewHostProps {
  readonly sceneKind: ThreeSceneKind;
  readonly payload: Record<string, unknown>;
  readonly initialAtlas?: Record<string, unknown>;
  readonly interactive?: boolean;
  readonly transparent?: boolean;
  readonly paused?: boolean;
  readonly backgroundColor?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly onBridgeEvent?: (event: ThreeBridgeEvent) => void;
  readonly onFallbackNeeded?: () => void;
}

interface WebViewHandle {
  injectJavaScript?: (script: string) => void;
}

function resolveNativeWebViewComponent(): ComponentType<Record<string, unknown>> | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) {
    return null;
  }
  try {
    const mod = require("react-native-webview") as {
      WebView?: ComponentType<Record<string, unknown>>;
      default?: ComponentType<Record<string, unknown>>;
    };
    return mod.WebView ?? mod.default ?? null;
  } catch {
    return null;
  }
}

export function ThreeWebViewHost({
  sceneKind,
  payload,
  initialAtlas,
  interactive = true,
  transparent = false,
  paused = false,
  backgroundColor,
  style,
  onBridgeEvent,
  onFallbackNeeded,
}: ThreeWebViewHostProps) {
  const NativeWebView = useMemo(() => resolveNativeWebViewComponent(), []);
  const webViewRef = useRef<WebViewHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const onBridgeEventRef = useRef(onBridgeEvent);
  onBridgeEventRef.current = onBridgeEvent;
  const onFallbackRef = useRef(onFallbackNeeded);
  onFallbackRef.current = onFallbackNeeded;
  const initialAtlasRef = useRef(initialAtlas);
  initialAtlasRef.current = initialAtlas;
  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const triggerFallback = useCallback(() => {
    setFailed(true);
    onFallbackRef.current?.();
  }, []);

  useEffect(() => {
    if (!NativeWebView) {
      triggerFallback();
    }
  }, [NativeWebView, triggerFallback]);

  useEffect(() => {
    if (!NativeWebView || ready || failed) return;
    const timer = setTimeout(() => {
      triggerFallback();
    }, 2800);
    return () => {
      clearTimeout(timer);
    };
  }, [NativeWebView, failed, ready, triggerFallback]);

  const dispatchMessage = useCallback((message: ThreeOutboundMessage) => {
    const handle = webViewRef.current;
    if (!handle || typeof handle.injectJavaScript !== "function") return;
    const serialized = JSON.stringify(message);
    handle.injectJavaScript(
      `window.__NGHEKE_DISPATCH__&&window.__NGHEKE_DISPATCH__(${serialized});true;`,
    );
  }, []);

  useEffect(() => {
    if (!ready || failed) return;
    dispatchMessage({ type: "SET_SCENE_STATE", payload });
  }, [dispatchMessage, failed, payload, ready]);

  useEffect(() => {
    if (!ready || failed) return;
    dispatchMessage({ type: "SET_PAUSED", payload: { paused } });
  }, [dispatchMessage, failed, paused, ready]);

  const htmlSource = useMemo(
    () => ({
      html: buildThreeWebViewHtml({
        sceneKind,
        runtimeScript: MOBILE_3D_RUNTIME_JS,
        transparent,
        backgroundColor,
      }),
    }),
    [backgroundColor, sceneKind, transparent],
  );

  const handleMessage = useCallback(
    (event: { nativeEvent?: { data?: string } }) => {
      const raw = event?.nativeEvent?.data;
      if (typeof raw !== "string" || raw.length === 0) return;
      let parsed: ThreeBridgeEvent | null = null;
      try {
        parsed = JSON.parse(raw) as ThreeBridgeEvent;
      } catch {
        return;
      }
      if (!parsed || typeof parsed.type !== "string") return;

      if (parsed.type === "WEBGL_READY") {
        setReady(true);
        if (initialAtlasRef.current) {
          dispatchMessage({ type: "INIT_MAP_ATLAS", payload: initialAtlasRef.current });
        }
        dispatchMessage({ type: "SET_SCENE_STATE", payload: payloadRef.current });
        if (pausedRef.current) {
          dispatchMessage({ type: "SET_PAUSED", payload: { paused: true } });
        }
      } else if (parsed.type === "WEBGL_ERROR") {
        triggerFallback();
      }

      onBridgeEventRef.current?.(parsed);
    },
    [dispatchMessage, triggerFallback],
  );

  if (!NativeWebView || failed) {
    return null;
  }

  return (
    <View pointerEvents={interactive ? "auto" : "none"} style={[styles.root, style]}>
      <NativeWebView
        allowFileAccess={false}
        allowsInlineMediaPlayback
        androidLayerType="hardware"
        bounces={false}
        containerStyle={transparent ? styles.transparentSurface : styles.root}
        domStorageEnabled={false}
        javaScriptEnabled
        nestedScrollEnabled={false}
        onError={triggerFallback}
        onMessage={handleMessage}
        onRenderProcessGone={triggerFallback}
        originWhitelist={["*"]}
        overScrollMode="never"
        pointerEvents={interactive ? "auto" : "none"}
        ref={webViewRef}
        scalesPageToFit={false}
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        source={htmlSource}
        style={transparent ? styles.transparentSurface : styles.webView}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
  },
  webView: {
    flex: 1,
    backgroundColor: "transparent",
  },
  transparentSurface: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
