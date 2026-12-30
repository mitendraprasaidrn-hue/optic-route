#!/usr/bin/env bash
set -euo pipefail

# OptiRoute Console — Hardened 1-Command Ubuntu/Debian Installer & Upgrader
# Usage:
#   sudo bash install.sh [domain]             # Fresh install or standard update
#   sudo bash install.sh --upgrade [domain]   # Pull-safe upgrade (keeps .env, rebuilds, restarts, verifies)
#   sudo bash install.sh --docker [domain]    # Verify Docker Compose stack (optional Portainer Docker UI)

APP_DIR="$(pwd)"
APP_NAME="optiroute-console"
MODE="install"
DOMAIN="_"

for arg in "$@"; do
  case "$arg" in
    --upgrade)
      MODE="upgrade"
      ;;
    --docker)
      MODE="docker"
      ;;
    --help|-h)
      echo "Usage: sudo bash install.sh [--upgrade|--docker] [domain]"
      exit 0
      ;;
    *)
      DOMAIN="$arg"
      ;;
  esac
done

# Basic domain sanitization to prevent Nginx config injection
if [ "$DOMAIN" != "_" ] && ! printf '%s' "$DOMAIN" | grep -Eq '^[a-zA-Z0-9.-]+$'; then
  echo "ERROR: Invalid domain name '$DOMAIN'. Use only letters, numbers, dots, and hyphens."
  exit 1
fi

echo "============================================================"
echo "  OptiRoute Console — Server Installer (${MODE^^})"
echo "============================================================"
echo "App directory : $APP_DIR"
echo "Server domain : ${DOMAIN}"
echo ""

if [ ! -f "$APP_DIR/package.json" ] || [ ! -f "$APP_DIR/server.ts" ]; then
  echo "ERROR: Please run this script from inside the OptiRoute Console project folder."
  exit 1
fi

SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  if command -v sudo >/dev/null 2>&1; then
    SUDO="sudo"
  else
    echo "ERROR: Please run as root or install sudo."
    exit 1
  fi
fi

ensure_env_file() {
  if [ ! -f "$APP_DIR/.env" ]; then
    if [ -f "$APP_DIR/.env.example" ]; then
      cp "$APP_DIR/.env.example" "$APP_DIR/.env"
      echo "  Created .env from .env.example."
    else
      touch "$APP_DIR/.env"
    fi
  else
    echo "  Existing .env found — keeping your current settings untouched."
  fi

  # Ensure TRUST_PROXY=true when running behind Nginx reverse proxy
  if [ "$MODE" != "docker" ]; then
    if grep -q '^TRUST_PROXY=' "$APP_DIR/.env"; then
      sed -i 's/^TRUST_PROXY=.*/TRUST_PROXY=true/' "$APP_DIR/.env"
    else
      printf '\nTRUST_PROXY=true\n' >> "$APP_DIR/.env"
    fi
  fi

  # Lock down .env permissions so only the owner can read secrets
  chmod 600 "$APP_DIR/.env"
}

verify_health() {
  echo "  Checking local server health on http://127.0.0.1:3000 ..."
  local ok=0
  for i in 1 2 3 4 5 6 7 8 9 10; do
    if curl -fsS "http://127.0.0.1:3000/api/admin-auth/status" >/dev/null 2>&1; then
      ok=1
      break
    fi
    sleep 2
  done
  if [ "$ok" -eq 1 ]; then
    echo "  [OK] Auth status endpoint healthy."
    local headers
    headers="$(curl -fsSI "http://127.0.0.1:3000/api/notifications/status" 2>/dev/null || true)"
    if printf '%s' "$headers" | grep -iq 'x-content-type-options: nosniff'; then
      echo "  [OK] Security headers verified (nosniff active)."
    fi
  else
    echo "  [WARN] Health check did not respond yet. Check logs with: pm2 logs $APP_NAME"
  fi
}

if [ "$MODE" = "docker" ]; then
  if ! command -v docker >/dev/null 2>&1; then
    echo "ERROR: Docker is not installed. Install Docker Engine + Compose plugin first:"
    echo "  curl -fsSL https://get.docker.com | sh"
    exit 1
  fi
  ensure_env_file
  echo "[1/2] Building and starting Docker Compose stack..."
  docker compose up -d --build
  echo "[2/2] Checking container health..."
  verify_health
  echo ""
  echo "============================================================"
  echo "  DOCKER STACK READY!"
  echo "  App URL      : http://YOUR_SERVER_IP:3000"
  echo "  Optional UI  : docker compose --profile docker-ui up -d"
  echo "                 (Portainer CE at https://YOUR_SERVER_IP:9443)"
  echo "  Logs         : docker compose logs -f optiroute"
  echo "============================================================"
  exit 0
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "ERROR: Automated install/upgrade supports Ubuntu/Debian (apt-get)."
  echo "For other OS, install Node.js 22+, then run:"
  echo "  npm install && npm run build && NODE_ENV=production ./node_modules/.bin/tsx server.ts"
  exit 1
fi

if [ "$MODE" = "install" ]; then
  echo "[1/6] Updating packages and installing curl, ca-certificates, and nginx..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y curl ca-certificates gnupg nginx
else
  echo "[1/6] Upgrade mode — preserving OS packages and existing .env..."
fi

NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [ "$NODE_MAJOR" -ge 22 ]; then
    NEED_NODE=0
    echo "[2/6] Node.js $(node -v) already installed — OK."
  elif [ "$NODE_MAJOR" -ge 20 ] && [ "$MODE" = "upgrade" ]; then
    NEED_NODE=0
    echo "[2/6] Node.js $(node -v) detected — keeping current runtime (22 LTS recommended)."
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "[2/6] Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
fi

echo "[3/6] Ensuring PM2 process manager is installed..."
if ! command -v pm2 >/dev/null 2>&1; then
  $SUDO npm install -g pm2
elif [ "$MODE" = "upgrade" ]; then
  echo "  PM2 already installed ($(pm2 -v))."
fi

echo "[4/6] Securing .env, installing dependencies, and building app..."
ensure_env_file
npm install --legacy-peer-deps --no-audit --no-fund
npm run build

echo "[5/6] Starting/reloading OptiRoute Console with PM2..."
if [ "$MODE" = "upgrade" ] && pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  pm2 reload "$APP_NAME" --update-env || pm2 restart "$APP_NAME" --update-env
else
  pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
  pm2 start "$APP_DIR/ecosystem.config.cjs" --update-env
fi
pm2 save

if [ "$(id -u)" -eq 0 ]; then
  pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
fi

echo "[6/6] Updating Nginx reverse proxy (port 80 -> 127.0.0.1:3000)..."
NGINX_SITE="/etc/nginx/sites-available/optiroute"
$SUDO tee "$NGINX_SITE" >/dev/null <<EOF
server {
    listen 80;
    server_name ${DOMAIN};

    server_tokens off;
    client_max_body_size 1m;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

$SUDO ln -sf "$NGINX_SITE" /etc/nginx/sites-enabled/optiroute
$SUDO rm -f /etc/nginx/sites-enabled/default
$SUDO nginx -t
$SUDO systemctl enable nginx
$SUDO systemctl restart nginx

verify_health

SERVER_IP="$(hostname -I 2>/dev/null | awk '{print $1}' || echo 'YOUR_SERVER_IP')"
echo ""
echo "============================================================"
echo "  SUCCESS! OptiRoute Console is live (${MODE})."
echo "============================================================"
if [ "$DOMAIN" = "_" ]; then
  echo "  Open in browser : http://${SERVER_IP}"
else
  echo "  Open in browser : http://${DOMAIN}"
  echo "  Enable free SSL : sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d ${DOMAIN}"
fi
echo ""
echo "  Next steps:"
echo "    nano .env && chmod 600 .env && pm2 restart $APP_NAME --update-env"
echo "    sudo bash install.sh --upgrade ${DOMAIN}    # Safe future upgrade"
echo "    sudo bash install.sh --docker ${DOMAIN}     # Run via Docker Compose"
echo "    pm2 status && pm2 logs $APP_NAME            # Monitor service"
echo "============================================================"
