# Installing & Upgrading OptiRoute Console Locally

## Option 1: Windows + XAMPP Server (All Functions Working)
> **Important:** XAMPP Apache alone serves only static HTML/JS files. To make **Login, 2FA, Live Employee Chat (SSE), CCTV/FTP Server Sync & LAN TCP Tests, Nepal Payment Gateways, SMS/WhatsApp, and Voice AI** all work inside XAMPP, run the Node.js backend on port `3000` and connect XAMPP Apache as a reverse proxy.

### Step 1: Install Prerequisites on Windows
1. Install **XAMPP** (default path `C:\xampp\`).
2. Install **Node.js 22 LTS** from `https://nodejs.org/` (check *"Add to PATH"*).
3. Copy this project folder into:
   ```text
   C:\xampp\optiroute\
   ```
   *(Keep it outside `htdocs\` so `.env` and server code are never directly downloadable by Apache!)*

### Step 2: Configure `.env`
Copy `.env.example` to `.env` inside `C:\xampp\optiroute\`, then set:
```env
ADMIN_USERNAME=admin
ADMIN_PASSWORD=YourStrongPasswordHere
TRUST_PROXY=true
ALLOW_PRIVATE_LAN_PROBES=true

# Optional (enable real integrations):
GEMINI_API_KEY=
ESEWA_MODE=sandbox
ESEWA_PRODUCT_CODE=
ESEWA_SECRET_KEY=
KHALTI_MODE=sandbox
KHALTI_SECRET_KEY=
FONEPAY_MODE=sandbox
FONEPAY_MERCHANT_CODE=
FONEPAY_SECRET_KEY=
SMS_API_URL=
SMS_API_KEY=
WHATSAPP_API_URL=
WHATSAPP_ACCESS_TOKEN=
```

### Step 3: Start the Node.js Backend (One Click)
Double-click **`windows-start-xampp.bat`** inside `C:\xampp\optiroute\`.
It automatically installs packages, builds `dist/`, and starts the production backend on `http://127.0.0.1:3000`.

### Step 4: Enable Apache Reverse Proxy in XAMPP
Open **`C:\xampp\apache\conf\httpd.conf`** and uncomment these 3 lines (remove `#`):
```apache
LoadModule proxy_module modules/mod_proxy.so
LoadModule proxy_http_module modules/mod_proxy_http.so
LoadModule headers_module modules/mod_headers.so
```

Then open **`C:\xampp\apache\conf\extra\httpd-vhosts.conf`** and add:
```apache
<VirtualHost *:80>
    ServerName optiroute.local
    ServerAlias localhost

    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "http"

    # Real-time Employee Chat SSE stream (must flush immediately)
    ProxyPass /api/chat/stream http://127.0.0.1:3000/api/chat/stream flushpackets=on timeout=3600
    ProxyPassReverse /api/chat/stream http://127.0.0.1:3000/api/chat/stream

    # All API routes & React Console
    ProxyPass / http://127.0.0.1:3000/
    ProxyPassReverse / http://127.0.0.1:3000/
</VirtualHost>
```

*(Ensure `Include conf/extra/httpd-vhosts.conf` is uncommented in `httpd.conf`.)*

### Step 5: Start XAMPP Apache & Open
1. Open **XAMPP Control Panel** → click **Start** next to **Apache** (MySQL is **not** required).
2. Open **`http://localhost/`** in your browser.
3. For LAN access from other office PCs, allow **TCP Port 80** in Windows Defender Firewall (keep port `3000` local-only to `127.0.0.1` behind Apache).

### Optional Auto-Start on Windows Boot
```powershell
npm install -g pm2
cd C:\xampp\optiroute
pm2 start .\node_modules\.bin\tsx.cmd --name optiroute -- server.ts
pm2 save
```

### What External Tools Are Still Needed for Hardware-Level Live Control?
- **CCTV Live RTSP Video in Browser:** Run **MediaMTX** locally on Windows/Docker to convert `rtsp://` → `http://127.0.0.1:8888/<cam>/index.m3u8`.
- **CCTV FTP/SFTP Recording Storage:** Enable FileZilla Server (built into XAMPP as **FileZilla** module for LAN testing, or `atmoz/sftp` in Docker for encrypted SFTP).
- **Direct OLT/Switch/MikroTik Push:** Generated CLI scripts work immediately for copy/paste into PuTTY/WinBox; direct push requires adding SSH/API drivers (`ssh2`, `node-routeros`, `net-snmp`).
- **Live IP Phone Calls:** Connect an office PBX (FreePBX/Asterisk/Grandstream UCM) and SIP softphone.

---

## Option 2: Automated Linux Server Install / Upgrade (Ubuntu / Debian)
```bash
# First-time install (installs Node 22, PM2, Nginx, builds & verifies health)
sudo bash install.sh noc.yourisp.com.np

# Safe upgrade (preserves .env, rebuilds, reloads PM2, checks health & headers)
sudo bash install.sh --upgrade noc.yourisp.com.np
```

## Option 3: Docker Compose & Docker UI Dashboard (Portainer CE)
```bash
cp .env.example .env
chmod 600 .env

# Run OptiRoute Console in Docker
docker compose up -d --build

# Optional: Enable Portainer CE Docker UI (bound strictly to 127.0.0.1:9443)
docker compose --profile docker-ui up -d

# Optional: Enable Nginx reverse proxy on port 80
docker compose --profile proxy up -d
```
Access Portainer CE securely via SSH tunnel (`ssh -L 9443:127.0.0.1:9443 user@server`) and open `https://localhost:9443`. For security, never expose the Docker socket or Portainer port directly to the public internet.

## Security Notes for Local Startup
- **In-Memory Local Sessions**: Accounts created through the first-run setup form are stored in server memory with salted `scrypt` hashes and reset when the Node process restarts unless `ADMIN_USERNAME` and `ADMIN_PASSWORD` are set in `.env`.
- **Keep `.env` Private**: Never place `.env` or source files inside `C:\xampp\htdocs\`. On Linux run `chmod 600 .env`.
- **Reverse Proxy Trust**: Keep `TRUST_PROXY=false` when exposing port `3000` directly; set `TRUST_PROXY=true` only behind Apache or Nginx.
- **LAN Probe Safety**: Set `ALLOW_PRIVATE_LAN_PROBES=true` only on your trusted local office/ISP server to test private LAN cameras (`10.x` / `192.168.x`) and FTP/SFTP servers. Keep it `false` on public cloud servers.
- **Authorized Domains for Firebase**: `localhost` works out of the box. Add any LAN IP or custom domain under Firebase Console → Authentication → Settings → Authorized domains.
