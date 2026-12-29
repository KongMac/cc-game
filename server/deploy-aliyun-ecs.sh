#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# 阿里云 ECS 一键部署脚本 — Apex Cloud Vault (登录鉴权 + 学习档案云同步 + 自动 HTTPS)
# 用法示例：
#   bash deploy-aliyun-ecs.sh --domain api.yourdomain.com --reset-code 2026
# ============================================================================

DOMAIN=""
RESET_CODE="2026"
CORS_ORIGINS="https://kongmac.github.io"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      DOMAIN="${2:-}"
      shift 2
      ;;
    --reset-code)
      RESET_CODE="${2:-2026}"
      shift 2
      ;;
    --cors)
      CORS_ORIGINS="${2:-https://kongmac.github.io}"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

if [[ -z "$DOMAIN" ]]; then
  read -r -p "请输入已解析到本台 ECS 的域名（例如 api.example.com）: " DOMAIN
fi

DOMAIN="${DOMAIN#https://}"
DOMAIN="${DOMAIN#http://}"
DOMAIN="${DOMAIN%%/*}"

if [[ -z "$DOMAIN" ]]; then
  echo "错误：域名不能为空"
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "[1/4] 正在安装 Docker..."
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker || true
else
  echo "[1/4] 已检测到 Docker: $(docker --version)"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [[ -f .env ]]; then
  echo "[2/4] 保留已有 .env 密钥，更新域名为 $DOMAIN"
  grep -v '^DOMAIN=' .env > .env.tmp || true
  echo "DOMAIN=${DOMAIN}" >> .env.tmp
  mv .env.tmp .env
else
  echo "[2/4] 生成随机 JWT_SECRET 并写入 .env..."
  JWT_SECRET="$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  cat > .env <<EOF
DOMAIN=${DOMAIN}
JWT_SECRET=${JWT_SECRET}
PARENT_RESET_CODE=${RESET_CODE}
CORS_ORIGINS=${CORS_ORIGINS}
EOF
  chmod 600 .env
fi

echo "[3/4] 启动后端 API + Caddy 自动 HTTPS..."
docker compose up -d --build

echo "[4/4] 等待证书签发并检查健康状态..."
sleep 5
if curl -fsS "https://${DOMAIN}/api/health" 2>/dev/null; then
  echo ""
  echo "============================================================"
  echo "部署成功！云端同步地址：https://${DOMAIN}"
  echo "在游戏里打开一次下方链接即可自动绑定云端同步："
  echo "  https://kongmac.github.io/cc-game/?api=https://${DOMAIN}"
  echo "============================================================"
else
  echo "提示：HTTPS 证书可能仍在签发中（需 10–30 秒，请确认阿里云安全组已放行 80 和 443 端口）。"
  echo "稍后可手动验证：curl https://${DOMAIN}/api/health"
fi
