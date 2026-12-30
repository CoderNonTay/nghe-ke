import {
  type ComponentType,
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { Platform, StyleSheet, View } from "react-native";

export type AudioHostCommand =
  | {
      readonly type: "LOAD_AND_PLAY";
      readonly trackKey: string;
      readonly url: string;
      readonly seekRatio?: number | null;
    }
  | {
      readonly type: "SET_SOURCE";
      readonly trackKey: string;
      readonly url: string;
    }
  | { readonly type: "PLAY"; readonly trackKey: string }
  | { readonly type: "PAUSE" }
  | { readonly type: "SEEK"; readonly timeSec: number }
  | { readonly type: "STOP" };

export type AudioHostEvent =
  | { readonly type: "AUDIO_READY"; readonly trackKey: string; readonly duration: number }
  | {
      readonly type: "AUDIO_TIME";
      readonly trackKey: string;
      readonly currentTime: number;
      readonly duration: number;
    }
  | { readonly type: "AUDIO_STATE"; readonly trackKey: string; readonly playing: boolean }
  | { readonly type: "AUDIO_ENDED"; readonly trackKey: string }
  | {
      readonly type: "AUDIO_ERROR";
      readonly trackKey: string;
      readonly code: number;
      readonly message: string;
    };

export interface AudioWebViewHostHandle {
  dispatch: (command: AudioHostCommand) => void;
}

export interface AudioWebViewHostProps {
  readonly baseUrl?: string;
  readonly onEvent: (event: AudioHostEvent) => void;
}

interface WebViewRefLike {
  injectJavaScript?: (script: string) => void;
}

function resolveNativeWebViewComponent(): ComponentType<Record<string, unknown>> | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && process.env?.VITEST) {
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

const AUDIO_HOST_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Nghe Ke Audio Host</title>
</head>
<body>
<audio id="nk-audio" preload="none" playsinline></audio>
<script>
(function () {
  var audio = document.getElementById("nk-audio");
  var currentTrackKey = "";
  var pendingSeekRatio = null;
  var playSeq = 0;
  var lastTimeSentMs = 0;

  function post(payload) {
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === "function") {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch (_) {}
  }

  function safeDuration() {
    return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
  }

  audio.addEventListener("loadedmetadata", function () {
    var dur = safeDuration();
    if (pendingSeekRatio !== null && dur > 1) {
      var target = Math.min(dur - 0.5, Math.max(0, pendingSeekRatio * dur));
      audio.currentTime = target;
      pendingSeekRatio = null;
    }
    post({
      type: "AUDIO_READY",
      trackKey: currentTrackKey,
      duration: dur
    });
  });

  audio.addEventListener("timeupdate", function () {
    var now = Date.now();
    if (now - lastTimeSentMs < 240) return;
    lastTimeSentMs = now;
    post({
      type: "AUDIO_TIME",
      trackKey: currentTrackKey,
      currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
      duration: safeDuration()
    });
  });

  audio.addEventListener("play", function () {
    post({ type: "AUDIO_STATE", trackKey: currentTrackKey, playing: true });
  });

  audio.addEventListener("pause", function () {
    post({ type: "AUDIO_STATE", trackKey: currentTrackKey, playing: false });
  });

  audio.addEventListener("ended", function () {
    post({ type: "AUDIO_ENDED", trackKey: currentTrackKey });
  });

  audio.addEventListener("error", function () {
    var errCode = audio.error && typeof audio.error.code === "number" ? audio.error.code : 0;
    var msg =
      errCode === 2
        ? "Mất kết nối mạng khi tải âm thanh từ máy chủ LAN."
        : errCode === 3
          ? "Trình phát gặp lỗi giải mã tệp âm thanh."
          : "Không kết nối được máy chủ âm thanh. Hãy bật máy chủ LAN trên máy tính hoặc kiểm tra lại IP trong Đài Nghe Kể.";
    post({
      type: "AUDIO_ERROR",
      trackKey: currentTrackKey,
      code: errCode,
      message: msg
    });
  });

  function isAbortError(err) {
    return Boolean(
      err &&
        (err.name === "AbortError" ||
          (typeof err.message === "string" && err.message.toLowerCase().indexOf("interrupted") >= 0))
    );
  }

  function tryPlay(seq) {
    try {
      var p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          if (seq === playSeq) {
            post({ type: "AUDIO_STATE", trackKey: currentTrackKey, playing: true });
          }
        }).catch(function (err) {
          if (seq !== playSeq || isAbortError(err)) return;
          post({
            type: "AUDIO_ERROR",
            trackKey: currentTrackKey,
            code: -1,
            message: "Không thể phát luồng âm thanh lúc này. Hãy kiểm tra kết nối máy chủ."
          });
        });
      }
    } catch (err) {
      if (!isAbortError(err)) {
        post({
          type: "AUDIO_ERROR",
          trackKey: currentTrackKey,
          code: -1,
          message: "Không thể phát luồng âm thanh lúc này."
        });
      }
    }
  }

  window.__NGHEKE_AUDIO_DISPATCH__ = function (cmd) {
    if (!cmd || typeof cmd !== "object") return;
    if (cmd.type === "LOAD_AND_PLAY") {
      currentTrackKey = String(cmd.trackKey || "");
      pendingSeekRatio =
        typeof cmd.seekRatio === "number" && Number.isFinite(cmd.seekRatio)
          ? Math.max(0, Math.min(0.95, cmd.seekRatio))
          : null;
      var seq = ++playSeq;
      audio.pause();
      audio.src = String(cmd.url || "");
      audio.currentTime = 0;
      audio.load();
      tryPlay(seq);
      return;
    }
    if (cmd.type === "SET_SOURCE") {
      currentTrackKey = String(cmd.trackKey || "");
      pendingSeekRatio = null;
      ++playSeq;
      audio.pause();
      audio.src = String(cmd.url || "");
      audio.currentTime = 0;
      audio.load();
      return;
    }
    if (cmd.type === "PLAY") {
      if (cmd.trackKey) currentTrackKey = String(cmd.trackKey);
      var nextSeq = ++playSeq;
      tryPlay(nextSeq);
      return;
    }
    if (cmd.type === "PAUSE") {
      ++playSeq;
      audio.pause();
      return;
    }
    if (cmd.type === "SEEK") {
      var dur = safeDuration();
      var sec = Number(cmd.timeSec);
      if (Number.isFinite(sec)) {
        var clamped = dur > 0 ? Math.max(0, Math.min(dur, sec)) : Math.max(0, sec);
        audio.currentTime = clamped;
        post({
          type: "AUDIO_TIME",
          trackKey: currentTrackKey,
          currentTime: clamped,
          duration: dur
        });
      }
      return;
    }
    if (cmd.type === "STOP") {
      ++playSeq;
      pendingSeekRatio = null;
      currentTrackKey = "";
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
  };
})();
</script>
</body>
</html>`;

export const AudioWebViewHost = forwardRef<AudioWebViewHostHandle, AudioWebViewHostProps>(
  function AudioWebViewHost({ baseUrl, onEvent }, ref) {
    const webViewRef = useRef<WebViewRefLike | null>(null);
    const isLoadedRef = useRef(false);
    const queuedCommandsRef = useRef<AudioHostCommand[]>([]);

    const NativeWebView = useMemo(() => resolveNativeWebViewComponent(), []);

    const sendCommandToWebView = useCallback((cmd: AudioHostCommand) => {
      const serialized = JSON.stringify(cmd);
      webViewRef.current?.injectJavaScript?.(
        `window.__NGHEKE_AUDIO_DISPATCH__&&window.__NGHEKE_AUDIO_DISPATCH__(${serialized});true;`,
      );
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        dispatch(command: AudioHostCommand) {
          if (!isLoadedRef.current) {
            if (command.type === "STOP") {
              queuedCommandsRef.current = [command];
              return;
            }
            queuedCommandsRef.current.push(command);
            return;
          }
          sendCommandToWebView(command);
        },
      }),
      [sendCommandToWebView],
    );

    const handleLoadEnd = useCallback(() => {
      isLoadedRef.current = true;
      const pending = queuedCommandsRef.current.splice(0);
      for (const cmd of pending) {
        sendCommandToWebView(cmd);
      }
    }, [sendCommandToWebView]);

    const handleMessage = useCallback(
      (event: { nativeEvent?: { data?: unknown } }) => {
        const raw = event?.nativeEvent?.data;
        if (typeof raw !== "string") return;
        try {
          const parsed = JSON.parse(raw) as AudioHostEvent;
          if (parsed && typeof parsed.type === "string") {
            onEvent(parsed);
          }
        } catch {
          // Bỏ qua gói tin không hợp lệ
        }
      },
      [onEvent],
    );

    if (NativeWebView === null) {
      return null;
    }

    return (
      <View pointerEvents="none" style={styles.hiddenHost}>
        <NativeWebView
          allowFileAccess={false}
          allowsInlineMediaPlayback
          bounces={false}
          domStorageEnabled={false}
          javaScriptEnabled
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          onLoadEnd={handleLoadEnd}
          onMessage={handleMessage}
          originWhitelist={["*"]}
          ref={webViewRef}
          scrollEnabled={false}
          source={baseUrl ? { html: AUDIO_HOST_HTML, baseUrl } : { html: AUDIO_HOST_HTML }}
          style={styles.hiddenWebView}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  hiddenHost: {
    position: "absolute",
    left: -10,
    top: -10,
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
  hiddenWebView: {
    width: 1,
    height: 1,
    opacity: 0,
  },
});
