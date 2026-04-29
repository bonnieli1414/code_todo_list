import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '代辦事項提醒',
  description: '使用 Next.js、Google OAuth 與 PostgreSQL 建立的個人代辦提醒工具。',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
