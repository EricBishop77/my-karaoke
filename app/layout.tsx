import type { Metadata, Viewport } from "next";
import { K2D } from "next/font/google";
import "./globals.css";

const font = K2D({ subsets: ["thai", "latin"], weight: ["400", "600", "800"], variable: "--font" });

export const metadata: Metadata = {
  title: "ห้องร้องเพลง",
  description: "คาราโอเกะส่วนตัว เล่นจาก YouTube หรือไฟล์ในเครื่อง",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0a1440" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
