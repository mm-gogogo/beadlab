import type { NextConfig } from "next";

// 后端改为 PocketBase。前端通过 /pb 前缀代理到 PocketBase（默认本机 8090），
// 同一路径同时覆盖 REST（/pb/api/collections/...）与文件（/pb/api/files/...），跨端口无 CORS。
// 生产可用环境变量 PB_URL 覆盖（如 docker compose 内部地址 http://beadlab-pb:8090）。
const PB_URL = process.env.PB_URL || "http://127.0.0.1:8090";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/pb/:path*", destination: `${PB_URL}/:path*` }];
  },
};

export default nextConfig;
