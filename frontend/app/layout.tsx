import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "串物研究所 · Bead Lab",
  description: "DIY 手链在线定制工坊：水晶串珠 / 编绳 / 链条款均可自由设计，自选寓意珠子、随心搭配、按预算生成。",
  applicationName: "串物研究所",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "串物研究所 · Bead Lab",
    description: "亲手串一条属于你的水晶手链 —— 自选寓意珠子、随心搭配、一键生成方案。",
    type: "website",
    locale: "zh_CN",
  },
};

export const viewport: Viewport = {
  themeColor: "#44584a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <div className="shell">
          <TopNav />
          {children}
        </div>
      </body>
    </html>
  );
}
