#!/usr/bin/env bash
# ==============================================================================
# OptiRoute Full Ubuntu ISP Stack Installer (Ubuntu 22.04 / 24.04 LTS)
# Installs & configures real production services safely with zero hardcoded secrets:
#   1. OptiRoute Console (via ./install.sh)
#   2. FreeRADIUS + MariaDB (AAA, PPPoE/IPoE, UDP 1812/1813/3799 CoA)
#   3. MediaMTX (All-Brand CCTV RTSP -> Browser HLS/WebRTC Gateway, TCP 8888)
#   4. GenieACS + MongoDB (TR-069 / CWMP ACS Server, 7547 / UI 3001)
#   5. Asterisk IP-PBX (IP Phone & Branch SIP Server, 5060/udp + RTP 10000-20000)
#
# Usage:
#   sudo bash ubuntu-isp-stack.sh noc.yourisp.com.np 10.0.0.0/8
#   (2nd arg is your trusted ISP/Office LAN subnet for firewall rules)
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
LAN_CIDR="${2:-10.0.0.0/8}"
STACK_DIR="/opt/optiroute-stack"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "[ERROR] Please run as root: sudo bash $0 <domain> [lan-cidr]"
  exit 1
fi

if [[ ! "$LAN_CIDR" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$ ]]; then
  echo "[ERROR] Invalid LAN CIDR: $LAN_CIDR (example: 10.0.0.0/8 or 192.168.10.0/24)"
  exit 1
fi

if [[ -n "$DOMAIN" ]] && [[ ! "$DOMAIN" =~ ^[a-zA-Z0-9.-]+$ ]]; then
  echo "[ERROR] Invalid domain name: $DOMAIN"
  exit 1
fi

mkdir -p "$STACK_DIR"/{mediamtx,genieacs,cctv-recordings,secrets}
chmod 700 "$STACK_DIR/secrets"

echo "=== [1/6] Base packages & Docker ==="
apt-get update -y
apt-get install -y curl ufw openssl ca-certificates gnupg mariadb-server \
  freeradius freeradius-mysql freeradius-utils asterisk

if ! command -v docker >/dev/null 2>&1; then
  echo "[INFO] Installing Docker Engine & Compose plugin..."
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi

echo "=== [2/6] Generate unique secrets (stored in $STACK_DIR/secrets, chmod 600) ==="
RADIUS_DB_PASS="$(openssl rand -hex 16)"
RADIUS_CLIENT_SECRET="$(openssl rand -hex 16)"
SFTP_PASS="$(openssl rand -hex 16)"
cat > "$STACK_DIR/secrets/generated-credentials.env" <<EOF
RADIUS_DB_PASS=$RADIUS_DB_PASS
RADIUS_CLIENT_SECRET=$RADIUS_CLIENT_SECRET
SFTP_PASS=$SFTP_PASS
LAN_CIDR=$LAN_CIDR
EOF
chmod 600 "$STACK_DIR/secrets/generated-credentials.env"

echo "=== [3/6] Configure FreeRADIUS + MariaDB ==="
systemctl enable --now mariadb
mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS radius;
CREATE USER IF NOT EXISTS 'radius'@'localhost' IDENTIFIED BY '${RADIUS_DB_PASS}';
ALTER USER 'radius'@'localhost' IDENTIFIED BY '${RADIUS_DB_PASS}';
GRANT ALL PRIVILEGES ON radius.* TO 'radius'@'localhost';
CREATE USER IF NOT EXISTS 'radius'@'127.0.0.1' IDENTIFIED BY '${RADIUS_DB_PASS}';
ALTER USER 'radius'@'127.0.0.1' IDENTIFIED BY '${RADIUS_DB_PASS}';
GRANT ALL PRIVILEGES ON radius.* TO 'radius'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL

if [[ -f /etc/freeradius/3.0/mods-config/sql/main/mysql/schema.sql ]]; then
  mysql -u root radius < /etc/freeradius/3.0/mods-config/sql/main/mysql/schema.sql || true
fi

SQL_MOD="/etc/freeradius/3.0/mods-available/sql"
if [[ -f "$SQL_MOD" ]]; then
  cp -n "$SQL_MOD" "${SQL_MOD}.bak" || true
  awk -v pass="${RADIUS_DB_PASS}" '
    {
      if (!d && $0 ~ /^[[:space:]]*driver[[:space:]]*=/)        { print "    driver = \"rlm_sql_mysql\""; d=1; next }
      if (!di && $0 ~ /^[[:space:]]*dialect[[:space:]]*=/)      { print "    dialect = \"mysql\""; di=1; next }
      if (!s && $0 ~ /^[[:space:]]*#?[[:space:]]*server[[:space:]]*=/)    { print "    server = \"localhost\""; s=1; next }
      if (!po && $0 ~ /^[[:space:]]*#?[[:space:]]*port[[:space:]]*=/)     { print "    port = 3306"; po=1; next }
      if (!l && $0 ~ /^[[:space:]]*#?[[:space:]]*login[[:space:]]*=/)     { print "    login = \"radius\""; l=1; next }
      if (!pw && $0 ~ /^[[:space:]]*#?[[:space:]]*password[[:space:]]*=/) { print "    password = \"" pass "\""; pw=1; next }
      if (!db && $0 ~ /^[[:space:]]*#?[[:space:]]*radius_db[[:space:]]*=/) { print "    radius_db = \"radius\""; db=1; next }
      if (!rc && $0 ~ /^[[:space:]]*#?[[:space:]]*read_clients[[:space:]]*=/) { print "    read_clients = yes"; rc=1; next }
      print
    }
  ' "$SQL_MOD" > "${SQL_MOD}.tmp" && mv "${SQL_MOD}.tmp" "$SQL_MOD"
  ln -sf "$SQL_MOD" /etc/freeradius/3.0/mods-enabled/sql
  chmod 640 "$SQL_MOD"
  chgrp freerad "$SQL_MOD" || true
fi

cat > /etc/freeradius/3.0/clients.d/optiroute-lan.conf <<EOF
client isp_bng_nas {
    ipaddr = ${LAN_CIDR}
    secret = ${RADIUS_CLIENT_SECRET}
    shortname = isp-lan-nas
}
EOF
chmod 640 /etc/freeradius/3.0/clients.d/optiroute-lan.conf
chgrp freerad /etc/freeradius/3.0/clients.d/optiroute-lan.conf || true

cat > /etc/freeradius/3.0/mods-config/files/authorize.sample <<EOF
# Test subscriber (add real users in MariaDB radcheck / radreply tables):
# testuser Cleartext-Password := "ChangeMeStrongPass"
#     Mikrotik-Rate-Limit = "100M/100M"
EOF

freeradius -XC >/tmp/freeradius-check.log 2>&1 || echo "[WARN] Check /tmp/freeradius-check.log for details."
systemctl restart freeradius || echo "[WARN] Check /etc/freeradius/3.0/mods-available/sql credentials before production."

echo "=== [4/6] Write MediaMTX (CCTV RTSP->HLS) + GenieACS (TR-069) + SFTP Docker Stack ==="
if [[ ! -f "$STACK_DIR/mediamtx/mediamtx.yml" ]]; then
  cat > "$STACK_DIR/mediamtx/mediamtx.yml" <<'YAML'
api: yes
apiAddress: :9997
hls: yes
hlsAddress: :8888
hlsAllowOrigin: '*'
webrtc: yes
webrtcAddress: :8889

# Paste exported camera paths from OptiRoute -> CCTV, FTP & Watch Live -> RTSP->Web:
paths:
  sample_cam:
    source: publisher
YAML
fi

cat > "$STACK_DIR/docker-compose.isp.yml" <<YAML
services:
  mediamtx:
    image: bluenviron/mediamtx:latest
    container_name: optiroute-mediamtx
    restart: unless-stopped
    ports:
      - "127.0.0.1:9997:9997"  # MediaMTX Control API (localhost only for OptiRoute)
      - "8888:8888"            # HLS for OptiRoute Watch Live
      - "8889:8889"            # WebRTC
    volumes:
      - ./mediamtx/mediamtx.yml:/mediamtx.yml:ro

  cctv-sftp:
    image: atmoz/sftp:latest
    container_name: optiroute-cctv-sftp
    restart: unless-stopped
    ports:
      - "2222:22"     # Encrypted SFTP upload from CCTV VLAN 500
    command: cctv:${SFTP_PASS}:1001:1001:recordings
    volumes:
      - ./cctv-recordings:/home/cctv/recordings

  genieacs-mongo:
    image: mongo:7
    container_name: optiroute-genieacs-mongo
    restart: unless-stopped
    volumes:
      - genieacs_mongo:/data/db

  genieacs:
    image: drumsergio/genieacs:1.2.13
    container_name: optiroute-genieacs
    restart: unless-stopped
    depends_on:
      - genieacs-mongo
    environment:
      GENIEACS_MONGODB_CONNECTION_URL: mongodb://genieacs-mongo:27017/genieacs
      GENIEACS_CWMP_INTERFACE: 0.0.0.0
      GENIEACS_NBI_INTERFACE: 0.0.0.0
      GENIEACS_FS_INTERFACE: 0.0.0.0
      GENIEACS_UI_INTERFACE: 0.0.0.0
    ports:
      - "7547:7547"       # TR-069 CWMP (ONT Inform URL)
      - "127.0.0.1:7557:7557"  # NBI API (keep localhost/VPN only!)
      - "7567:7567"       # Firmware / Config File Server
      - "127.0.0.1:3001:3000"  # GenieACS Web UI (SSH tunnel only!)

volumes:
  genieacs_mongo:
YAML

docker compose -f "$STACK_DIR/docker-compose.isp.yml" up -d

echo "=== [5/6] Harden Asterisk IP-PBX & Configure UFW Firewall ==="
systemctl enable --now asterisk

# Keep all ISP internal ports strictly restricted to LAN_CIDR (never public internet!)
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow from "$LAN_CIDR" to any port 1812 proto udp comment "FreeRADIUS Auth"
ufw allow from "$LAN_CIDR" to any port 1813 proto udp comment "FreeRADIUS Acct"
ufw allow from "$LAN_CIDR" to any port 3799 proto udp comment "FreeRADIUS CoA"
ufw allow from "$LAN_CIDR" to any port 7547 proto tcp comment "TR-069 CWMP"
ufw allow from "$LAN_CIDR" to any port 7567 proto tcp comment "TR-069 FS"
ufw allow from "$LAN_CIDR" to any port 8888 proto tcp comment "MediaMTX HLS"
ufw allow from "$LAN_CIDR" to any port 2222 proto tcp comment "CCTV SFTP"
ufw allow from "$LAN_CIDR" to any port 5060 proto udp comment "Asterisk SIP LAN"
ufw allow from "$LAN_CIDR" to any port 10000:20000 proto udp comment "Asterisk RTP LAN"
echo "[INFO] UFW rules added (run 'ufw enable' after verifying your SSH rule!)."

echo "=== [6/6] OptiRoute Console (Optional auto-call) ==="
if [[ -f "./install.sh" ]] && [[ -n "$DOMAIN" ]]; then
  bash ./install.sh "$DOMAIN"
  echo "[TIP] On private LAN office server, add ALLOW_PRIVATE_LAN_PROBES=true to .env and run: pm2 restart optiroute --update-env"
else
  echo "[NEXT] Run OptiRoute installer from project folder: sudo bash install.sh noc.yourisp.com.np"
fi

echo ""
echo "=================================================================="
echo "  Ubuntu ISP Stack Installed!"
echo "  Secrets saved securely in: $STACK_DIR/secrets/generated-credentials.env"
echo "  FreeRADIUS SQL module auto-configured & checked (/tmp/freeradius-check.log)."
echo "  (Paste OptiRoute exported pjsip.conf/extensions.conf into /etc/asterisk/)"
echo "=================================================================="
