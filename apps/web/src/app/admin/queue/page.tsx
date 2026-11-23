import { AdminModerationWorkbench } from "../../../components/AdminModerationWorkbench";
import { buildSampleModerationQueue } from "../../../lib/admin-moderation";

export default function AdminModerationQueuePage() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || null;
  // Chỉ dùng bộ bài mẫu khi chưa cấu hình API thật; khi đã cấu hình API sẽ tải trực tiếp từ /admin/moderation/queue.
  const initialItems = apiBaseUrl ? [] : buildSampleModerationQueue();

  return (
    <div>
      <h1 style={{ margin: "0 0 8px", fontSize: 28 }}>Hàng duyệt truyện (Tầng 1 &amp; Tầng 1b)</h1>
      <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--text-muted)" }}>
        Hiển thị cạnh bài toàn bộ luật cứng Tầng 1 đã trúng và cờ chủ đề nhạy cảm Tầng 1b (kèm gợi ý{" "}
        <code>hintVi</code>) để người duyệt soi nhanh trong dưới 30 giây.
      </p>
      <AdminModerationWorkbench initialItems={initialItems} apiBaseUrl={apiBaseUrl} />
    </div>
  );
}
