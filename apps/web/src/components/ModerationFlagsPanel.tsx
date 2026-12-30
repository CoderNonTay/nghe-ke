import type {
  HardRuleIssue,
  ModerationCalibrationFlag,
  SensitiveTopicFlag,
} from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { CALIBRATION_FLAG_DESCRIPTIONS } from "../lib/admin-moderation";

export interface ModerationFlagsPanelProps {
  tier1Issues: readonly HardRuleIssue[];
  sensitiveTopics: readonly SensitiveTopicFlag[];
  calibrationFlags?: readonly ModerationCalibrationFlag[];
  behaviorFlags: {
    highPaste: boolean;
    posts24h: number;
    provinces24h: number;
    multiProvinceBurst: boolean;
  };
  maxSimilarity: number | null;
}

const sectionCard: React.CSSProperties = {
  background: "var(--surface-card)",
  border: "1px solid var(--border-warm)",
  borderRadius: 12,
  padding: 16,
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const badge = (bg: string, color: string): React.CSSProperties => ({
  display: "inline-block",
  padding: "2px 8px",
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 700,
  background: bg,
  color,
});

/**
 * Khung hiển thị luật cứng Tầng 1, cờ chủ đề nhạy cảm Tầng 1b (kèm `hintVi`),
 * và cờ leo thang Pha 2B System-1 Jev / đường dự phòng cloud trên Web Admin (TD-22, PS-01, docs/11 bản 1.3).
 */
export function ModerationFlagsPanel({
  tier1Issues,
  sensitiveTopics,
  calibrationFlags = [],
  behaviorFlags,
  maxSimilarity,
}: ModerationFlagsPanelProps) {
  return (
    <section aria-label="Cờ kiểm duyệt tự động Tầng 1, Tầng 1b và Pha 2B" style={sectionCard}>
      <h3 style={{ margin: 0, fontSize: 17 }}>Tín hiệu tự động cần soi (Tầng 1, 1b &amp; 2B)</h3>

      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <strong style={{ fontSize: 14 }}>Luật cứng Tầng 1</strong>
          <span
            style={
              tier1Issues.length > 0
                ? badge("var(--surface-danger)", "var(--lacquer-red-text)")
                : badge("var(--surface-success)", "var(--accent-jade)")
            }
          >
            {tier1Issues.length > 0 ? `${tier1Issues.length} vi phạm` : "Không trúng luật"}
          </span>
        </div>
        {tier1Issues.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
            Không phát hiện SĐT, CCCD, biển số, liên kết ngoài hay tuyên bố sai chủ quyền.
          </p>
        ) : (
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {tier1Issues.map((issue) => {
              const action = issue.action ?? "REVISE";
              return (
                <li key={`${issue.rule}-${issue.code}-${issue.excerpt}`} style={{ fontSize: 13 }}>
                  <span
                    style={
                      action === "REJECT"
                        ? badge("var(--surface-danger)", "var(--lacquer-red-text)")
                        : badge("var(--surface-warn)", "var(--accent-amber-accessible)")
                    }
                  >
                    {action} · {issue.code} · {issue.rule}
                  </span>{" "}
                  <span>
                    Đoạn trích: <code>{issue.excerpt}</code>
                  </span>
                  <div style={{ color: "var(--text-muted)", marginTop: 2 }}>
                    {issue.suggestionVi}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div style={{ borderTop: "1px solid var(--border-warm)", paddingTop: 10 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <strong style={{ fontSize: 14 }}>Cờ chủ đề nhạy cảm Tầng 1b (không tự APPROVE)</strong>
          <span
            style={
              sensitiveTopics.length > 0
                ? badge("var(--surface-warn)", "var(--accent-amber-accessible)")
                : badge("var(--surface-success)", "var(--accent-jade)")
            }
          >
            {sensitiveTopics.length > 0 ? `${sensitiveTopics.length} cờ` : "Sạch"}
          </span>
        </div>
        {sensitiveTopics.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
            Không có cờ chủ đề nhạy cảm nào được kích hoạt.
          </p>
        ) : (
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {sensitiveTopics.map((flag) => (
              <li key={flag.topic} style={{ fontSize: 13 }}>
                <span style={badge("var(--surface-warn)", "var(--accent-amber-accessible)")}>
                  {flag.topic}
                </span>{" "}
                <span style={badge("var(--surface-subtle)", "var(--text-ink)")}>
                  Soi mã: {flag.watchCodes.join(", ")}
                </span>
                <div style={{ marginTop: 3 }}>{flag.hintVi}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ borderTop: "1px solid var(--border-warm)", paddingTop: 10 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <strong style={{ fontSize: 14 }}>Cổng hiệu chỉnh Pha 2B (Jev &amp; Dự phòng cloud)</strong>
          <span
            style={
              calibrationFlags.length > 0
                ? badge("var(--surface-warn)", "var(--accent-amber-accessible)")
                : badge("var(--surface-success)", "var(--accent-jade)")
            }
          >
            {calibrationFlags.length > 0 ? `${calibrationFlags.length} cờ leo thang` : "Đạt ngưỡng"}
          </span>
        </div>
        {calibrationFlags.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
            Không có cờ leo thang hiệu chỉnh xác suất (Jev System-1) hay dự phòng cloud.
          </p>
        ) : (
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {calibrationFlags.map((flag) => (
              <li key={flag} style={{ fontSize: 13 }}>
                <span style={badge("var(--surface-warn)", "var(--accent-amber-accessible)")}>
                  {flag}
                </span>
                <div style={{ marginTop: 3 }}>{CALIBRATION_FLAG_DESCRIPTIONS[flag]}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ borderTop: "1px solid var(--border-warm)", paddingTop: 10, fontSize: 13 }}>
        <strong>Hành vi &amp; trùng lặp (Tầng 2): </strong>
        <span>
          Dán cao: {behaviorFlags.highPaste ? "Có" : "Không"} · 24h: {behaviorFlags.posts24h} bài /{" "}
          {behaviorFlags.provinces24h} tỉnh · Tương đồng cao nhất:{" "}
          {maxSimilarity === null
            ? "Chưa tính (đường dự phòng)"
            : `${(maxSimilarity * 100).toFixed(0)}%`}
        </span>
      </div>
    </section>
  );
}
