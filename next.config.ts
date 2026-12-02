import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // 讓動態 import 的 ssr: false 更好用
    ppr: false,
  },
};

export default nextConfig;