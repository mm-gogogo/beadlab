#!/usr/bin/env bash
# 串物研究所 · 生产切换到 PocketBase（在【部署服务器】上运行）
# 用法：在服务器的仓库目录执行  bash scripts/deploy-prod.sh
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE="docker-compose.prod.yml"

echo "==> 1) 拉取最新代码"
git pull --ff-only 2>/dev/null || echo "   (跳过 git pull：非 git 或有本地改动)"

echo "==> 2) 检查外部网络 manyan_default（Cloudflare Tunnel 反代用）"
if ! docker network inspect manyan_default >/dev/null 2>&1; then
  echo "   ⚠️ 未找到外部网络 manyan_default。"
  echo "      若你的隧道用的是别的网络名，请改 docker-compose.prod.yml 的 hahanet.name；"
  echo "      或先创建：docker network create manyan_default"
  exit 1
fi

echo "==> 3) 构建并启动 pocketbase + frontend（旧 Strapi 容器会被新 stack 取代）"
docker compose -f "$COMPOSE" up -d --build

echo "==> 4) 等待 PocketBase 健康"
for i in $(seq 1 30); do
  if docker exec beadlab-pb wget -qO- http://127.0.0.1:8090/api/health >/dev/null 2>&1; then
    echo "   ✅ PocketBase 就绪"; break
  fi
  sleep 2
done

echo "==> 5) 当前状态"
docker compose -f "$COMPOSE" ps

cat <<'EOF'

==> 完成。后续：
   - 首次需创建 PocketBase 超级管理员（任选其一）：
       docker exec -it beadlab-pb /pb/pocketbase superuser create EMAIL PASSWORD
     之后访问后台 Admin： https://<你的域名>/pb/_/   （经前端 /pb 代理）
   - 若线上旧 Strapi 有真实订单/方案要保留，先别删旧容器，按需运行数据迁移：
       node scripts/migrate-strapi-to-pocketbase.mjs
   - 验证线上：打开站点首页，确认素材库、灵感广场、下单正常。
EOF
