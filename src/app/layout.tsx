import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { AuthProvider } from '@/components/auth/AuthProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'GameHub - 線上遊戲平台',
  description: '可擴充的線上遊戲平台，支援 2048、貪吃蛇、記憶翻牌等遊戲，內建排行榜與會員系統',
  keywords: ['遊戲', '2048', '貪吃蛇', '記憶翻牌', '排行榜', '線上遊戲'],
  authors: [{ name: 'GameHub' }],
  openGraph: {
    title: 'GameHub - 線上遊戲平台',
    description: '挑戰經典遊戲，登上排行榜！',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#3b82f6',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-TW" className={`${inter.variable} font-sans antialiased`}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
      </head>
      <body className="min-h-screen flex flex-col bg-background text-foreground" suppressHydrationWarning>
        <AuthProvider>
          <Navbar />
          <main className="flex-1 container mx-auto px-4 py-8">
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}