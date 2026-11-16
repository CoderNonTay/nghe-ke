import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nghe Kể — Mỗi góc đất Việt giấu một câu chuyện chưa kể",
  description:
    "Mạng xã hội kể chuyện gắn với địa điểm khắp 34 tỉnh/thành Việt Nam. Đọc thử 20%, mở khóa miễn phí khi đặt chân tới thực địa.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
