#!/usr/bin/env bash
# ==============================================================================
# OptiRoute FreeRADIUS Custom Setup & Source Build Script (Ubuntu 22.04 / 24.04)
# Designed & Owned by Mitendra Prasai (मितेन्द्र प्रसाई) — All Rights Reserved
#
# Supports two modes:
#   1. Default (Recommended / Fast & Stable apt packages):
#      sudo bash freeradius-optiroute-setup.sh 10.0.0.0/8
#
#   2. Build directly from official GitHub FreeRADIUS source:
#      https://github.com/FreeRADIUS/freeradius-server.git
#      sudo bash freeradius-optiroute-setup.sh 10.0.0.0/8 --from-source v3.2.x
#
# What this script modifies & configures automatically:
#   - Creates MariaDB 'radius' database & user with a strong random password
#   - Imports official FreeRADIUS MySQL schema (radcheck, radreply, radacct, nas)
#   - Patches mods-available/sql automatically (driver, dialect, credentials, read_clients)
#   - Enables sql module & writes clients.d/optiroute-lan.conf for MikroTik/BNG/OLT
#   - Adds sample MikroTik-ready CoA/Auth/Acct settings & tests config with -XC
#   - Saves generated secrets strictly in /opt/optiroute-stack/secrets/ (chmod 600)
# ==============================================================================
set -euo pipefail

LAN_CIDR="${1:-10.0.0.0/8}"
MODE="${2:-apt}"
GIT_BRANCH="${3:-v3.2.x}"
STACK_DIR="/opt/optiroute-stack"
SECRETS_FILE="$STACK_DIR/secrets/freeradius-credentials.env"
FREERADIUS_REPO="https://github.com/FreeRADIUS/freeradius-server.git"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "[ERROR] Run as root: sudo bash $0 <lan-cidr> [apt|--from-source] [branch]"
  exit 1
fi

if [[ ! "$LAN_CIDR" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$ ]]; then
  echo "[ERROR] Invalid LAN CIDR: $LAN_CIDR (example: 10.0.0.0/8 or 192.168.10.0/24)"
  exit 1
fi

if [[ "$MODE" != "apt" && "$MODE" != "--from-source" ]]; then
  echo "[ERROR] Mode must be 'apt' or '--from-source'"
  exit 1
fi

if [[ ! "$GIT_BRANCH" =~ ^[a-zA-Z0-9._-]+$ ]]; then
  echo "[ERROR] Invalid Git branch/tag: $GIT_BRANCH"
  exit 1
fi

mkdir -p "$STACK_DIR/secrets"
chmod 700 "$STACK_DIR/secrets"

echo "=== [1/5] Install MariaDB & FreeRADIUS (${MODE}) ==="
apt-get update -y
apt-get install -y curl openssl mariadb-server

if [[ "$MODE" == "--from-source" ]]; then
  apt-get install -y git build-essential libtalloc-dev libpcre2-dev libssl-dev \
    libmysqlclient-dev libreadline-dev libgdbm-dev libcurl4-openssl-dev \
    libjson-c-dev libldap2-dev libkrb5-dev
  SRC_DIR="/usr/local/src/freeradius-server"
  if [[ -d "$SRC_DIR/.git" ]]; then
    echo "[INFO] Updating existing clone at $SRC_DIR ($GIT_BRANCH)..."
    git -C "$SRC_DIR" fetch --depth 1 origin "$GIT_BRANCH"
    git -C "$SRC_DIR" checkout FETCH_HEAD
  else
    git clone --depth 1 --branch "$GIT_BRANCH" "$FREERADIUS_REPO" "$SRC_DIR"
  fi
  (
    cd "$SRC_DIR"
    ./configure --prefix=/usr/local/freeradius --with-rlm_sql_mysql
    make -j"$(nproc)"
    make install
  )
  RADIUS_ETC="/usr/local/freeradius/etc/raddb"
  RADIUS_BIN="/usr/local/freeradius/sbin/radiusd"
  RADTEST_BIN="/usr/local/freeradius/bin/radtest"
  RADIUS_GROUP="root"
  SERVICE_MODE="source"
else
  apt-get install -y freeradius freeradius-mysql freeradius-utils
  RADIUS_ETC="/etc/freeradius/3.0"
  RADIUS_BIN="/usr/sbin/freeradius"
  RADTEST_BIN="/usr/bin/radtest"
  RADIUS_GROUP="freerad"
  SERVICE_MODE="systemd"
fi

echo "=== [2/5] Generate strong unique credentials ==="
RADIUS_DB_PASS="$(openssl rand -hex 16)"
RADIUS_CLIENT_SECRET="$(openssl rand -hex 16)"
cat > "$SECRETS_FILE" <<EOF
RADIUS_DB_PASS=$RADIUS_DB_PASS
RADIUS_CLIENT_SECRET=$RADIUS_CLIENT_SECRET
LAN_CIDR=$LAN_CIDR
RADIUS_ETC=$RADIUS_ETC
EOF
chmod 600 "$SECRETS_FILE"

echo "=== [3/5] Configure MariaDB 'radius' database & schema ==="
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

SCHEMA_SQL="$RADIUS_ETC/mods-config/sql/main/mysql/schema.sql"
if [[ -f "$SCHEMA_SQL" ]]; then
  mysql -u root radius < "$SCHEMA_SQL" || echo "[INFO] Schema tables already exist — continuing."
fi

echo "=== [4/5] Modify FreeRADIUS SQL module & LAN client config ==="
SQL_MOD="$RADIUS_ETC/mods-available/sql"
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
  ln -sf "$SQL_MOD" "$RADIUS_ETC/mods-enabled/sql"
  chmod 640 "$SQL_MOD"
  chgrp "$RADIUS_GROUP" "$SQL_MOD" 2>/dev/null || true
fi

mkdir -p "$RADIUS_ETC/clients.d"
cat > "$RADIUS_ETC/clients.d/optiroute-lan.conf" <<EOF
# OptiRoute Console — Trusted ISP LAN / BNG / MikroTik Clients
client optiroute_isp_lan {
    ipaddr = ${LAN_CIDR}
    secret = ${RADIUS_CLIENT_SECRET}
    shortname = isp-lan-bng
    require_message_authenticator = no
}
EOF
chmod 640 "$RADIUS_ETC/clients.d/optiroute-lan.conf"
chgrp "$RADIUS_GROUP" "$RADIUS_ETC/clients.d/optiroute-lan.conf" 2>/dev/null || true

# Ensure authorize sample is documented (no hardcoded active passwords!)
cat > "$RADIUS_ETC/mods-config/files/authorize.optiroute-sample" <<'EOF'
# Add real PPPoE/IPoE subscribers inside MariaDB (recommended):
#   INSERT INTO radcheck (username, attribute, op, value) VALUES ('user1', 'Cleartext-Password', ':=', '<STRONG_PASS>');
#   INSERT INTO radreply (username, attribute, op, value) VALUES ('user1', 'Mikrotik-Rate-Limit', '=', '100M/100M');
EOF

echo "=== [5/5] Validate config & start FreeRADIUS ==="
if [[ -x "$RADIUS_BIN" ]]; then
  "$RADIUS_BIN" -XC -d "$RADIUS_ETC" >/tmp/freeradius-check.log 2>&1 \
    && echo "[OK] FreeRADIUS configuration syntax verified!" \
    || echo "[WARN] Check /tmp/freeradius-check.log for configuration details."
fi

if [[ "$SERVICE_MODE" == "systemd" ]]; then
  systemctl enable --now freeradius
  systemctl restart freeradius
  echo "[OK] systemd service 'freeradius' restarted."
else
  echo "[INFO] Source build ready! Run in debug mode to test:"
  echo "       sudo $RADIUS_BIN -X -d $RADIUS_ETC"
fi

echo ""
echo "=================================================================="
echo "  OptiRoute FreeRADIUS Setup Complete!"
echo "  Secrets file (keep private): $SECRETS_FILE"
echo "  Test command (after inserting a user in MariaDB):"
echo "    $RADTEST_BIN <user> <pass> 127.0.0.1 0 <RADIUS_CLIENT_SECRET>"
echo "  MikroTik WinBox / SSH:"
echo "    /radius add service=ppp,hotspot,dhcp address=<UBUNTU_IP> secret=<RADIUS_CLIENT_SECRET> authentication-port=1812 accounting-port=1813 timeout=3000ms"
echo "    /radius incoming set accept=yes port=3799"
echo "    /ppp aaa set use-radius=yes accounting=yes interim-update=5m"
echo "=================================================================="
