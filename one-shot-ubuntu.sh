#!/usr/bin/env bash
# ==============================================================================
# OptiRoute Console — One-Shot Easy Ubuntu Server Installer (Ubuntu 22.04 / 24.04)
# Designed & Owned by Mitendra Prasai (मितेन्द्र प्रसाई) — All Rights Reserved
#
# Run inside your OptiRoute project folder:
#   sudo bash one-shot-ubuntu.sh                    # Uses server IP / localhost
#   sudo bash one-shot-ubuntu.sh noc.yourisp.com.np # Uses your domain name
#   sudo bash one-shot-ubuntu.sh --yes              # Zero-prompt unattended mode
#
# Safe upgrades: Re-running preserves your existing .env file!
# ==============================================================================
set -euo pipefail

DOMAIN=""
NON_INTERACTIVE=0

for arg in "$@"; do
  case "$arg" in
    --yes|-y|--non-interactive)
      NON_INTERACTIVE=1
      ;;
    --help|-h)
      echo "Usage: sudo bash one-shot-ubuntu.sh [domain-or-ip] [--yes]"
      exit 0
      ;;
    *)
      if [[ -z "$DOMAIN" ]]; then
        DOMAIN="$arg"
      fi
      ;;
  esac
done

if [[ "$(id -u)" -ne 0 ]]; then
  echo "[ERROR] Please run with sudo: sudo bash $0 ${DOMAIN:-}"
  exit 1
fi

APP_DIR="$(pwd)"
APP_NAME="optiroute-console"
SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
SITE_HOST="${DOMAIN:-_}"
DISPLAY_HOST="${DOMAIN:-${SERVER_IP:-localhost}}"

if [[ ! -f "$APP_DIR/package.json" ]]; then
  echo "[ERROR] package.json not found in $APP_DIR"
  echo "Run this script from inside your OptiRoute project folder."
  exit 1
fi

echo "================================================================"
echo "  OptiRoute Console — One-Shot Easy Ubuntu Server Installer"
echo "  Directory : $APP_DIR"
echo "  Target    : http://$DISPLAY_HOST"
echo "================================================================"

echo ""
echo "[1/7] Installing system packages (curl, nginx, openssl, ufw)..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates gnupg nginx openssl ufw

echo ""
echo "[2/7] Checking Node.js 22 LTS..."
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/v//' | cut -d. -f1 || echo 0)"
fi
if [[ "$NODE_MAJOR" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs
fi
echo "  Node.js ready: $(node -v)"

echo ""
echo "[3/7] Checking PM2 process manager..."
if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2 --no-audit --no-fund
fi
echo "  PM2 ready: $(pm2 -v)"

echo ""
echo "[4/7] Preparing secure .env settings..."
if [[ ! -f "$APP_DIR/.env" ]]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  # Enable reverse-proxy trust for Nginx
  sed -i 's/^TRUST_PROXY=.*/TRUST_PROXY=true/' "$APP_DIR/.env"
  # Generate a unique random ingest token for Graylog/MikroTik user logs
  RAND_TOKEN="$(openssl rand -hex 24)"
  if grep -q '^SYSLOG_INGEST_TOKEN=' "$APP_DIR/.env"; then
    sed -i "s|^SYSLOG_INGEST_TOKEN=.*|SYSLOG_INGEST_TOKEN=${RAND_TOKEN}|" "$APP_DIR/.env"
  else
    echo "SYSLOG_INGEST_TOKEN=${RAND_TOKEN}" >> "$APP_DIR/.env"
  fi

  if [[ "$NON_INTERACTIVE" -eq 0 && -t 0 ]]; then
    echo ""
    read -r -p "  Set Admin Username now? (Enter to configure in browser): " INPUT_USER || true
    if [[ -n "${INPUT_USER:-}" ]]; then
      read -r -s -p "  Set Admin Password (hidden): " INPUT_PASS || true
      echo ""
      if [[ -n "${INPUT_PASS:-}" ]]; then
        sed -i "s|^ADMIN_USERNAME=.*|ADMIN_USERNAME=${INPUT_USER}|" "$APP_DIR/.env"
        sed -i "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=${INPUT_PASS}|" "$APP_DIR/.env"
        echo "  [OK] Admin login saved in .env"
      fi
    fi
  fi
  chmod 600 "$APP_DIR/.env"
  echo "  [CREATED] $APP_DIR/.env (chmod 600 private)"
else
  chmod 600 "$APP_DIR/.env"
  echo "  [KEPT] Existing .env preserved safely."
fi

echo ""
echo "[5/7] Installing dependencies & building OptiRoute Console..."
cd "$APP_DIR"
npm install --legacy-peer-deps --no-audit --no-fund
npm run build

echo ""
echo "[6/7] Configuring Nginx reverse proxy & UFW firewall..."
NGINX_SITE="/etc/nginx/sites-available/${APP_NAME}"
cat > "$NGINX_SITE" <<EOF
server {
    listen 80;
    server_name ${SITE_HOST};

    client_max_body_size 16m;

    # Real-time Employee Chat SSE stream (disable buffering)
    location = /api/chat/stream {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
    }
}
EOF

ln -sf "$NGINX_SITE" "/etc/nginx/sites-enabled/${APP_NAME}"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx >/dev/null 2>&1 || true
systemctl reload nginx || systemctl restart nginx

# Safe firewall rules: allow SSH and HTTP/HTTPS only (keep port 3000 internal)
ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 'Nginx Full' >/dev/null 2>&1 || true
echo "  [OK] Nginx proxy active on port 80 (port 3000 kept internal)."

echo ""
echo "[7/7] Starting OptiRoute Console with PM2 (auto-restart on boot)..."
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 reload "$APP_NAME" --update-env || pm2 restart "$APP_NAME" --update-env
else
  pm2 start "$APP_DIR/ecosystem.config.cjs" --update-env
fi
pm2 save >/dev/null 2>&1 || true
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

# Verify server health
HEALTH_OK=0
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:3000/api/admin-auth/status" >/dev/null 2>&1; then
    HEALTH_OK=1
    break
  fi
  sleep 1
done

echo ""
echo "================================================================"
if [[ "$HEALTH_OK" -eq 1 ]]; then
  echo "  SUCCESS! OptiRoute Console is LIVE."
else
  echo "  [WARN] Started, still warming up. Check: pm2 logs $APP_NAME"
fi
echo "----------------------------------------------------------------"
echo "  Main Console       : http://${DISPLAY_HOST}/"
echo "  All Portals Hub    : http://${DISPLAY_HOST}/?portal=hub"
echo "  Client App / APK   : http://${DISPLAY_HOST}/?portal=client"
echo "  Easy PDF Manual    : http://${DISPLAY_HOST}/api/guides/live-guide.pdf"
echo "----------------------------------------------------------------"
echo "  Useful Commands:"
echo "    pm2 status                    # Check running status"
echo "    pm2 logs $APP_NAME    # View live logs"
echo "    nano .env && pm2 restart $APP_NAME --update-env"
echo "    sudo bash one-shot-ubuntu.sh ${DOMAIN:-}  # Re-run to upgrade"
echo "================================================================"
echo "  Keep .env private (contains your admin & ingest tokens)."
echo "  Optional HTTPS SSL: sudo apt install certbot python3-certbot-nginx && sudo certbot --nginx -d yourdomain.com"
echo "  Optional Full ISP Stack (FreeRADIUS/GenieACS/MediaMTX): sudo bash ubuntu-isp-stack.sh <domain> <lan-cidr>"
echo "================================================================"
