import type { Metadata } from "next";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { ChronicleWorkspace } from "../../components/chronicle/ChronicleWorkspace";
import { ltDisplay, ltRead, ltUi } from "./fonts";
import "./chronicle/chronicle-tokens.css";
import "./chronicle/chronicle-shell.css";
import "./chronicle/chronicle-map.css";
import "./chronicle/chronicle-reader.css";
import "./chronicle/chronicle-rituals.css";
import "./chronicle/chronicle-views.css";

export const metadata: Metadata = {
  title: "Nghe Kể — Dư Địa Chí Đêm Sương · 34 tỉnh/thành Việt Nam",
  description:
    "Khám phá bản đồ kể chuyện Việt Nam 34 tỉnh/thành cùng Quần đảo Hoàng Sa và Quần đảo Trường Sa: đọc thử 20%, mở khóa miễn phí 0đ khi đến tận nơi hoặc bằng Đốm Lửa.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DemoPage() {
  return (
    <div className={`${ltDisplay.variable} ${ltRead.variable} ${ltUi.variable} chr-font-host`}>
      <ChronicleWorkspace />
    </div>
  );
}
