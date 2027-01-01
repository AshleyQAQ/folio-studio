import type { Metadata } from "next";
import "./studio.css";

export const metadata: Metadata = {
  title: "折页 Folio · 摄影与故事相遇的地方",
  description: "欣赏精选摄影，创作自己的摄影集，在社区分享光影与故事。",
  openGraph: {
    title: "折页 Folio · 让照片成为一本书",
    description: "欣赏精选摄影，编排个人摄影集，和同频的摄影者分享、收藏与交流。",
    type: "website",
    locale: "zh_CN",
  },
  icons: {
    icon: "/folio.svg",
    shortcut: "/folio.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
