import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "안재영 | 새로운 경험을 추구하는 개발자",
  description: "풀스택 개발자 안재영의 3D 책상 포트폴리오",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
