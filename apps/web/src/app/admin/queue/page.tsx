import type { Metadata } from "next";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { AdminModerationWorkbench } from "../../../components/AdminModerationWorkbench";
import { buildSampleModerationQueue } from "../../../lib/admin-moderation";
import { getApiBaseUrl, isProductionEnv } from "../../../lib/public-api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hàng duyệt truyện — Quản trị Nghe Kể",
  robots: { index: false, follow: false },
};

const SAME_ORIGIN_MODERATION_PROXY = "/api/admin/moderation";

export default function AdminModerationQueuePage() {
  const serverApiBase = getApiBaseUrl();
  const isProductionUnconfigured = isProductionEnv() && !serverApiBase;
  // Khi đã cấu hình API trên server, đi qua proxy cùng origin để giữ Bearer token & x-admin-session trong HttpOnly cookie.
  // Ở production mà thiếu API_INTERNAL_BASE_URL thì fail-closed, tuyệt đối không rơi về bài mẫu.
  const apiBaseUrl = serverApiBase ? SAME_ORIGIN_MODERATION_PROXY : null;
  const initialItems =
    serverApiBase || isProductionUnconfigured ? [] : buildSampleModerationQueue();

  return (
    <div>
      <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>Hàng duyệt truyện (Tầng 1 &amp; Tầng 1b)</h1>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--text-muted)" }}>
        Hiển thị cạnh bài toàn bộ luật cứng Tầng 1 đã trúng và cờ chủ đề nhạy cảm Tầng 1b (kèm gợi ý{" "}
        <code>hintVi</code>) để người duyệt soi nhanh trong dưới 30 giây.
      </p>
      <AdminModerationWorkbench
        initialItems={initialItems}
        apiBaseUrl={apiBaseUrl}
        isProductionUnconfigured={isProductionUnconfigured}
      />
    </div>
  );
}
