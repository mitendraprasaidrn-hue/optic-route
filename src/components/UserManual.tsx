import { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Check,
  Cloud,
  Copy,
  Download,
  FileCode2,
  Globe,
  HelpCircle,
  Layers,
  Maximize2,
  MessageSquare,
  Mic,
  Printer,
  Router,
  Server,
  Shield,
  ShieldAlert,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { VENDOR_CATALOG } from '../data/vendorCatalog';
import { DeviceType, NetworkDevice } from '../types/network';
import {
  buildAllBrandsMasterBundle,
  buildExportScriptForBrand,
  buildExportScriptForConnectedDevice,
  getDefaultHostnameForVendor,
  getDefaultIpForVendor,
} from '../utils/allBrandExportEngine';
import { MULTI_BRAND_OLT_PROFILES } from '../utils/ontProvisioningEngine';
import step1Img from '../assets/images/xampp_step1_build_1796876927081.jpg';
import step2Img from '../assets/images/xampp_step2_htdocs_1796876925646.jpg';
import step3Img from '../assets/images/xampp_step3_browser_1796876926712.jpg';
import step4Img from '../assets/images/xampp_step4_hardware_1796876928948.jpg';

interface UserManualProps {
  activeDevice: NetworkDevice;
  devices: NetworkDevice[];
}

type ManualTab = 'install' | 'how-it-works' | 'putty' | 'visual-faq';
type InstallMethod = 'vps' | 'docker' | 'windows' | 'xampp';

interface VisualStep {
  stepNumber: string;
  title: string;
  caption: string;
  imageSrc: string;
  alt: string;
  details: string[];
}

interface ModuleGuideItem {
  id: string;
  title: string;
  badge: string;
  icon: typeof Server;
  purpose: string;
  steps: string[];
  output: string;
}

const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  olt: 'Fiber OLT (GPON / EPON)',
  switch: 'L2 / L3 Managed Switch',
  bng: 'BNG / BRAS & NAT Router',
};

const ALL_VENDOR_NAMES = VENDOR_CATALOG.map((v) => v.name).join(', ');
const TOTAL_BRANDS = VENDOR_CATALOG.length;
const TOTAL_OLT_PROFILES = MULTI_BRAND_OLT_PROFILES.length;
const ALL_OLT_PROFILE_NAMES = MULTI_BRAND_OLT_PROFILES.map((p) => p.brand).join(', ');

const INSTALL_SH_CONTENT = `#!/usr/bin/env bash
set -euo pipefail
# OptiRoute Console — Simple 1-Command Ubuntu/Debian Server Installer
APP_DIR="$(pwd)"
APP_NAME="optiroute-console"
DOMAIN="\${1:-_}"

if [ ! -f "$APP_DIR/package.json" ] || [ ! -f "$APP_DIR/server.ts" ]; then
  echo "ERROR: Run this script inside the OptiRoute Console folder."
  exit 1
fi

SUDO=""; [ "$(id -u)" -ne 0 ] && SUDO="sudo"
$SUDO apt-get update -y
$SUDO apt-get install -y curl ca-certificates gnupg nginx

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v//' | cut -d. -f1)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
fi

command -v pm2 >/dev/null 2>&1 || $SUDO npm install -g pm2
[ -f "$APP_DIR/.env" ] || cp "$APP_DIR/.env.example" "$APP_DIR/.env"

npm install && npm run build
pm2 delete "$APP_NAME" >/dev/null 2>&1 || true
pm2 start "$APP_DIR/ecosystem.config.cjs" --update-env && pm2 save

NGINX_SITE="/etc/nginx/sites-available/optiroute"
$SUDO tee "$NGINX_SITE" >/dev/null <<EOF
server {
    listen 80;
    server_name \${DOMAIN};
    client_max_body_size 10m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \\$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \\$host;
        proxy_set_header X-Real-IP \\$remote_addr;
        proxy_set_header X-Forwarded-For \\$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \\$scheme;
    }
}
EOF
$SUDO ln -sf "$NGINX_SITE" /etc/nginx/sites-enabled/optiroute
$SUDO rm -f /etc/nginx/sites-enabled/default
$SUDO nginx -t && $SUDO systemctl enable nginx && $SUDO systemctl restart nginx
echo "SUCCESS! OptiRoute Console is live on port 80 (proxied to 3000)."
`;

const ECOSYSTEM_CONTENT = `module.exports = {
  apps: [
    {
      name: 'optiroute-console',
      script: './node_modules/.bin/tsx',
      args: 'server.ts',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
`;

const DOCKERFILE_CONTENT = `FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:3000/api/notifications/status || exit 1
CMD ["./node_modules/.bin/tsx", "server.ts"]
`;

const DOCKER_COMPOSE_CONTENT = `services:
  optiroute:
    build: .
    container_name: optiroute-console
    restart: unless-stopped
    ports:
      - "3000:3000"
    env_file:
      - .env
    environment:
      NODE_ENV: production
`;

const NGINX_CONF_CONTENT = `server {
    listen 80;
    server_name noc.yourisp.com.np;

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
`;

const APACHE_PROXY_SNIPPET = `# Optional: Add inside C:\\xampp\\apache\\conf\\extra\\httpd-vhosts.conf
# Keeps http://localhost/optiroute/ working WITH Node login, SMS, WhatsApp & Voice AI
ProxyPass /api http://127.0.0.1:3000/api
ProxyPassReverse /api http://127.0.0.1:3000/api`;

const VISUAL_STEPS: VisualStep[] = [
  {
    stepNumber: 'Step 01',
    title: 'Download Project & Build Production Files',
    caption: 'Run npm install and npm run build to generate the ready-to-host dist/ folder.',
    imageSrc: step1Img,
    alt: 'Step 1 diagram showing terminal running npm run build to create the dist folder with index.html and assets',
    details: [
      'Download the project ZIP from AI Studio and extract it on your PC or server.',
      'Open Command Prompt / Terminal inside the folder and run: npm install && npm run build',
      'Confirm the dist/ folder is created with index.html and assets/.',
    ],
  },
  {
    stepNumber: 'Step 02',
    title: 'Start Full Server (PM2 / Docker) or XAMPP Apache',
    caption: 'No MySQL or phpMyAdmin database is required. Use Node server for full SMS, WhatsApp & AI features.',
    imageSrc: step2Img,
    alt: 'Step 2 diagram showing files copied into C:\\xampp\\htdocs\\optiroute and XAMPP Control Panel with Apache running and MySQL not needed',
    details: [
      'Recommended (Full Features): Run bash install.sh on Ubuntu/Debian VPS or docker compose up -d --build.',
      'Static Option (XAMPP): Copy dist/ into C:\\xampp\\htdocs\\optiroute and start Apache ONLY.',
      'Do NOT start MySQL or create any database in phpMyAdmin.',
    ],
  },
  {
    stepNumber: 'Step 03',
    title: 'Open Browser, Sign In & Configure Your ISP',
    caption: `Manage subscribers, NPR billing, RADIUS/NAS, VLANs, and ${TOTAL_OLT_PROFILES} OLT brands from one screen.`,
    imageSrc: step3Img,
    alt: 'Step 3 illustration of a browser visiting localhost/optiroute showing the OptiRoute Simple Setup VLAN presets and Connected status',
    details: [
      'Open http://YOUR_SERVER_IP (VPS), http://localhost:3000 (Docker/Node), or http://localhost/optiroute/ (XAMPP).',
      'Sign in with Google or create your Super Admin username/password + optional 2FA Authenticator.',
      'Use Subscribers & Billing (NPR / 13% VAT), Branch RADIUS & NAS, and Simple Setup to build your network.',
    ],
  },
  {
    stepNumber: 'Step 04',
    title: 'Connect Cable to Real Hardware & Paste Script in PuTTY',
    caption: 'Link your PC to the device MGMT port and paste the exported brand CLI script via SSH/PuTTY.',
    imageSrc: step4Img,
    alt: 'Step 4 isometric diagram showing a desktop workstation wired to a rack-mounted 24-port switch and fiber OLT management ports sending a .cfg configuration file',
    details: [
      'Plug an Ethernet cable from your PC into the OLT, Switch, BNG, or MikroTik MGMT port.',
      'Open the PuTTY / SSH Exporter tab, select your brand & model, and copy/download the script.',
      'Open PuTTY or SSH terminal, log in to your real device, paste the commands, and save to flash.',
    ],
  },
];

const MODULE_GUIDES: ModuleGuideItem[] = [
  {
    id: 'noc',
    title: 'ISP Command Center (NOC)',
    badge: 'Home Dashboard',
    icon: Activity,
    purpose: 'Live overview of your entire ISP fleet, optical alarms, subscriber totals, revenue, and open fault tickets.',
    steps: [
      'Review active devices, unsaved flash changes, online/warning/offline ONTs, and active vs overdue subscribers.',
      'Click Save All Unsaved Flash after editing multiple devices to commit configs safely.',
      'Jump directly into any optical alert or create a fault ticket from a troubled ONT with one click.',
    ],
    output: 'Fast daily health check for NOC engineers and ISP managers.',
  },
  {
    id: 'billing',
    title: 'Subscribers, Plans, NPR Billing & Settings',
    badge: 'Full ERP Flow',
    icon: Users,
    purpose: 'Complete day-to-day ISP billing in Nepali Rupees (Rs. / NPR) with 13% Nepal VAT and local digital wallets.',
    steps: [
      'Internet Plans tab: Create, Edit, Save, or Delete plans with retail/wholesale pricing, validity days, VLAN, and optional sync to existing subscribers.',
      'Subscribers tab: Subscribe new customers, Edit/Save details, Delete, Recharge/Renew (Cash, eSewa, Khalti, IME Pay, Fonepay, ConnectIPS, Bank Transfer, Wallet Balance), Change Plan, Suspend/Restore, or Transfer branch/NAS or client credit.',
      'Payments tab: Filter the full transaction ledger, export CSV, or print/save PAN/VAT tax invoices.',
      'Billing & NPR Settings tab: Configure ISP name, PAN/VAT number, invoice prefix, 13% VAT toggle, grace days, merchant references, bank account info, and currency.',
    ],
    output: 'Tax-ready NPR receipts plus instant router/RADIUS subscriber provisioning scripts.',
  },
  {
    id: 'resellers',
    title: 'Branch / Reseller, Linked NAS & RADIUS Server',
    badge: 'Multi-Branch ISP',
    icon: Building2,
    purpose: 'Run head office POPs, branches, and resellers with prepaid wallets, linked NAS devices, and role permissions.',
    steps: [
      'Branches & Wallets tab: Add/edit/delete branches or resellers, set credit limit & commission %, recharge wallets, and transfer balance between branches with a full ledger.',
      'NAS & RADIUS Server tab: Save your global FreeRADIUS primary/backup IP, ports (1812/1813/3799), interim interval, and add/edit/delete NAS routers linked to RADIUS.',
      'Multi-Brand RADIUS Export tab: Copy or download FreeRADIUS SQL, clients.conf, and vendor CLI for 11 brands (MikroTik, Huawei, Juniper, Cisco, Nokia, ZTE, FiberHome, BDCOM, VSOL, Ubiquiti).',
      'User Privileges tab: Assign 10 granular ISP permissions per staff role or reseller profile.',
    ],
    output: 'Ready-to-paste clients.conf, SQL INSERT queries, and router AAA configs.',
  },
  {
    id: 'olt',
    title: 'OLT, ONTs, Wi-Fi 2.4G/5G & Optical / OTDR',
    badge: `${TOTAL_OLT_PROFILES} OLT Brands`,
    icon: Layers,
    purpose: 'Authorize fiber modems, push Wi-Fi/client router logins, test SFP Rx/Tx levels (-dBm), and locate fiber breaks.',
    steps: [
      'Open Simple Setup for quick VLAN presets and the GPON/EPON Optical Power Meter (-dBm) check.',
      'Open ONTs & Autofind to scan unconfigured modems, assign VLAN/DBA profile, set 2.4G/5G Wi-Fi SSIDs & passwords, and switch live between OLT brands.',
      'Open Optical & Calculators for the OTDR fiber break finder (distance estimation, splice loss budget, and splitter attenuation).',
    ],
    output: 'Per-brand OLT registration + TR-069 Wi-Fi commands and fault location estimates.',
  },
  {
    id: 'bng-firewall',
    title: 'BNG, NAT/CGNAT, MikroTik Split & ISP Firewall',
    badge: 'Core & Edge',
    icon: ShieldAlert,
    purpose: 'Design PPPoE/IPoE subscriber pools, Carrier-Grade NAT, split NAS/NAT MikroTik setups, and anti-DDoS firewall policies.',
    steps: [
      'BNG Services: Create PPPoE/IPoE profiles with S-VLAN/C-VLAN and IP pool CIDR across Huawei, Juniper, Cisco, Nokia, and MikroTik.',
      'NAT & CGNAT / MikroTik Split: Separate PPPoE/NAS authentication from high-throughput CGNAT routers to reduce CPU load.',
      'ISP Firewall: Choose core or edge router templates (anti-DDoS, BOGON filter, DNS amplification block, management lock, brute-force guard) and push scripts to the CLI dock.',
    ],
    output: 'Production-grade RouterOS / VRP / JunOS / IOS-XE / SR OS hardening & routing scripts.',
  },
  {
    id: 'notify',
    title: 'SMS API, WhatsApp & Gmail Notifications',
    badge: 'Multi-Channel Alerts',
    icon: MessageSquare,
    purpose: 'Send outage notices, payment reminders, suspension warnings, and welcome PPPoE details to customers and branches.',
    steps: [
      'Pick SMS API (Twilio or custom HTTPS JSON gateway), WhatsApp (Meta Cloud API / custom gateway OR instant WhatsApp Web click-to-send), or Gmail Email.',
      'Select a subscriber, branch, or custom number/email, choose a quick ISP template, and customize variables.',
      'Confirm outgoing Gmail sends inside the prompt; track all dispatches in the notification log.',
    ],
    output: 'Automated customer communication via server-protected APIs + zero-setup WhatsApp Web.',
  },
  {
    id: 'voice-ai',
    title: 'Voice Command AI Assistant',
    badge: 'Hands-Free NOC',
    icon: Mic,
    purpose: 'Speak or type natural ISP requests to navigate modules, draft SMS/WhatsApp/Email alerts, open tickets, or generate CLI scripts.',
    steps: [
      'Ensure GEMINI_API_KEY is configured on your server .env (already active in AI Studio).',
      'Click the microphone button (works on HTTPS or localhost) or type a command such as "Generate MikroTik anti-DDoS script".',
      'Toggle spoken replies on/off, push generated CLI scripts to the active device, or jump directly to drafted tickets/alerts.',
    ],
    output: 'Faster troubleshooting and script generation using voice or plain English.',
  },
  {
    id: 'backup',
    title: 'Google Drive Backup & Sync + Local JSON',
    badge: 'Disaster Recovery',
    icon: Cloud,
    purpose: 'Back up every device, subscriber, NPR payment, RADIUS/NAS record, and role profile to your Google Drive or local disk.',
    steps: [
      'Click Connect Google Drive & Gmail to authorize this session (access tokens stay strictly in memory).',
      'Upload a new snapshot, overwrite an existing Drive backup, restore a snapshot, or delete old files — every action asks for confirmation first.',
      'Use Download Local JSON / Import Local JSON anytime for offline air-gapped server backups.',
    ],
    output: 'Versioned cloud + offline backups protecting your entire ISP configuration.',
  },
  {
    id: 'auth',
    title: 'Login, User Roles, 2FA & Recovery Key',
    badge: 'Security',
    icon: Shield,
    purpose: 'Protect your console with Google Sign-In or server-verified Username/Password accounts, TOTP 2FA, and Recovery Keys.',
    steps: [
      'First-Run Setup: Create your Super Admin username/password and save the one-time Recovery Key (OR-XXXX-XXXX-XXXX-XXXX).',
      'If ADMIN_PASSWORD is set in your server .env, it overrides first-run setup; update .env and restart PM2/Docker to reset.',
      'Optional 2FA: Enable Google Authenticator / Authy inside Account / Password / 2FA and store the 6 single-use backup codes.',
    ],
    output: 'Role-restricted access across Super Admin, NOC Engineer, Field Technician, Reseller, and Viewer accounts.',
  },
];

const FEATURE_COMPARISON = [
  { feature: 'All ISP UI Modules, Billing (NPR / 13% VAT), Plans & Invoices', node: 'Yes', xampp: 'Yes' },
  { feature: 'Multi-Brand OLT, ONT, BNG, NAT, Firewall & PuTTY Script Export', node: 'Yes', xampp: 'Yes' },
  { feature: 'Optical Power Meter (-dBm) & OTDR Fiber Break Finder', node: 'Yes', xampp: 'Yes' },
  { feature: 'Branch/Reseller Wallets, Linked NAS & RADIUS Script Export', node: 'Yes', xampp: 'Yes' },
  { feature: 'Local JSON Backup / Import', node: 'Yes', xampp: 'Yes' },
  { feature: 'Google Sign-In, Google Drive Backup & Gmail Notifications', node: 'Yes (HTTPS/localhost)', xampp: 'Yes (with domain)' },
  { feature: 'Username / Password / 2FA Server Login (/api/auth/*)', node: 'Yes (Built-in)', xampp: 'Needs Node Proxy' },
  { feature: 'SMS API Gateway & WhatsApp Cloud API (/api/notifications/*)', node: 'Yes (with .env keys)', xampp: 'Needs Node Proxy' },
  { feature: 'Voice Command AI Assistant (/api/ai/voice-command)', node: 'Yes (with GEMINI_API_KEY)', xampp: 'Needs Node Proxy' },
  { feature: 'MySQL / phpMyAdmin Database Required?', node: 'No', xampp: 'No' },
];

const FULL_MANUAL_TEXT = `OPTIROUTE CONSOLE — COMPLETE USER MANUAL & SERVER INSTALLATION GUIDE
====================================================================

1. QUICKEST WAY TO INSTALL ON A LINUX SERVER (UBUNTU / DEBIAN VPS)
------------------------------------------------------------------
Recommended for 100% of features (Full UI + Login/2FA + SMS API + WhatsApp API + Voice AI).
No MySQL or phpMyAdmin database is required.

Step 1: Upload / extract the OptiRoute Console project folder onto your server
        (for example: /opt/optiroute).
Step 2: Run the automatic 1-command installer from inside that folder:
        cd /opt/optiroute
        bash install.sh
        (Or pass your domain name: bash install.sh noc.yourisp.com.np)
Step 3: What install.sh automatically does for you:
        - Installs Node.js 22 LTS, PM2 (auto-restart service), and Nginx.
        - Copies .env.example to .env (without overwriting existing .env).
        - Runs npm install && npm run build.
        - Starts OptiRoute Console via PM2 on port 3000 (auto-starts on reboot).
        - Configures Nginx on port 80 forwarding traffic to http://127.0.0.1:3000.
Step 4: Optional — Enable free HTTPS SSL (strongly recommended for Voice Mic & Google Drive/Gmail):
        sudo apt install -y certbot python3-certbot-nginx
        sudo certbot --nginx -d noc.yourisp.com.np
Step 5: Optional — Add SMS / WhatsApp / Gemini API keys on the server:
        nano /opt/optiroute/.env
        pm2 restart optiroute-console --update-env

2. ALTERNATIVE: 1-COMMAND DOCKER COMPOSE INSTALL
------------------------------------------------
Step 1: Make sure Docker and Docker Compose are installed on your server.
Step 2: Inside the project folder, create your .env file:
        cp .env.example .env
Step 3: Start the container:
        docker compose up -d --build
Step 4: Open http://YOUR_SERVER_IP:3000 (or put Nginx/Caddy HTTPS in front).

3. ALTERNATIVE: LOCAL WINDOWS / MAC PC (FULL NODE SERVER)
---------------------------------------------------------
Step 1: Install Node.js 20 or 22 LTS from https://nodejs.org/
Step 2: Open Terminal / Command Prompt inside the project folder and run:
        npm install
        npm run build
        npx tsx server.ts
Step 3: Open http://localhost:3000/ in Chrome, Edge, or Firefox.
        (For production mode on Windows PowerShell: $env:NODE_ENV="production"; npx tsx server.ts)

4. ALTERNATIVE: XAMPP APACHE ONLY (STATIC GUI — NO PHPMYADMIN)
--------------------------------------------------------------
Step 1: Run npm install && npm run build to generate dist/.
Step 2: Copy everything inside dist/ into C:\\xampp\\htdocs\\optiroute\\ (Windows)
        or /opt/lampp/htdocs/optiroute/ (Linux).
Step 3: Start Apache ONLY in XAMPP Control Panel (leave MySQL stopped).
Step 4: Open http://localhost/optiroute/
        NOTE: To also enable /api login, SMS, WhatsApp, and Voice AI under XAMPP,
        run Node on port 3000 and add these lines in httpd-vhosts.conf:
        ProxyPass /api http://127.0.0.1:3000/api
        ProxyPassReverse /api http://127.0.0.1:3000/api

5. ENVIRONMENT VARIABLES (.env ON SERVER — NEVER SHARE PUBLICLY)
----------------------------------------------------------------
GEMINI_API_KEY=           # Enables Voice Command AI Assistant
APP_URL=                  # Your public URL, e.g. https://noc.yourisp.com.np
ADMIN_USERNAME=           # Optional: overrides first-run admin setup
ADMIN_PASSWORD=           # Optional: overrides first-run admin setup
TWILIO_ACCOUNT_SID=       # Option A for SMS API
TWILIO_AUTH_TOKEN=
TWILIO_SMS_FROM=
SMS_API_PROVIDER=         # Option B: custom HTTPS SMS gateway
SMS_API_URL=
SMS_API_KEY=
SMS_SENDER_ID=
WHATSAPP_API_URL=         # Optional: Meta Cloud API or custom HTTPS gateway
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=

6. HOW THE SYSTEM WORKS & MODULE GUIDE
--------------------------------------
- ISP Command Center: Live fleet health, optical warnings, billing KPIs, open tickets, Save All Flash.
- Subscribers & Billing (NPR / 13% VAT): Add/Edit/Save/Delete internet plans & subscribers, recharge with Cash/eSewa/Khalti/IME Pay/Fonepay/ConnectIPS/Bank Transfer/Wallet, plan change, credit transfer, branch/NAS move, printable PAN/VAT tax invoices, full billing settings.
- Branch / Reseller, NAS & RADIUS: Prepaid branch/reseller wallets, balance transfer, global FreeRADIUS server settings, linked NAS add/edit/delete, clients.conf + SQL + 11-brand CLI exports, 10-permission user privilege matrix.
- Multi-Brand OLT, ONT & Optical/OTDR: Provision ONTs across ${TOTAL_OLT_PROFILES} OLT brands (${ALL_OLT_PROFILE_NAMES}), push Wi-Fi 2.4G/5G & client router logins, test SFP Rx/Tx power (-dBm), locate fiber breaks with OTDR calculator.
- BNG, NAT/CGNAT, MikroTik Split & ISP Firewall: Generate PPPoE/IPoE, CGNAT, split NAS/NAT, and core/edge firewall hardening scripts across ${TOTAL_BRANDS} brands (${ALL_VENDOR_NAMES}).
- SMS, WhatsApp & Gmail Notifications: Quick ISP templates, server-side SMS/WhatsApp API dispatch, instant WhatsApp Web click-to-send, Gmail sending with confirmation modal, dispatch log.
- Voice Command AI Assistant: Speech-to-text capture + spoken replies + Gemini command understanding for navigation, CLI scripts, ticket drafting, and alert drafting.
- Google Drive Backup & Sync: Save, overwrite, list, restore, and delete full ISP JSON snapshots on Google Drive (in-memory OAuth token only, confirmation prompts on all changes) plus local JSON import/export.

7. CONNECTING REAL HARDWARE VIA PUTTY / SSH
-------------------------------------------
1. Connect an Ethernet cable from your PC to the device MGMT port.
2. Assign a matching static IP on your PC (e.g. 10.10.0.2/24 for 10.10.0.10).
3. In OptiRoute Console -> User Manual -> PuTTY / SSH Exporter, select your brand/model.
4. Click Copy Full Script or Download (.cfg / .rsc / .set).
5. Open PuTTY (SSH, port 22), sign in to the hardware, paste the commands, and verify flash save.

8. MAINTENANCE & TROUBLESHOOTING
--------------------------------
- Check server status: pm2 status  |  View logs: pm2 logs optiroute-console
- Update app later: Upload new files (keep .env!), run npm install && npm run build && pm2 restart optiroute-console --update-env
- Port 3000 already in use: Stop old Node process or run pm2 restart optiroute-console
- Voice Mic or Google Drive button blocked: Make sure the site is opened via https:// or http://localhost.
- SMS / WhatsApp returns "Not configured": Add gateway variables to .env on the server and restart PM2/Docker.
- Forgot Admin Password: Use Recovery Key (OR-XXXX-XXXX-XXXX-XXXX) in Recovery Mode, or update ADMIN_PASSWORD in .env and restart.
`;

export function UserManual({ activeDevice, devices }: UserManualProps) {
  const [activeSubTab, setActiveSubTab] = useState<ManualTab>('install');
  const [installMethod, setInstallMethod] = useState<InstallMethod>('vps');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxStep, setLightboxStep] = useState<VisualStep | null>(null);

  // Interactive .env template builder (empty placeholders only — never asks for secrets)
  const [envDomain, setEnvDomain] = useState('https://noc.yourisp.com.np');
  const [envIncludeAdmin, setEnvIncludeAdmin] = useState(false);
  const [envSmsOption, setEnvSmsOption] = useState<'none' | 'twilio' | 'custom'>('twilio');
  const [envIncludeWhatsapp, setEnvIncludeWhatsapp] = useState(true);
  const [envIncludeGemini, setEnvIncludeGemini] = useState(true);

  const generatedEnvTemplate = useMemo(() => {
    const lines = [
      '# OptiRoute Console — Server Environment Template (.env)',
      '# Fill in your private values directly on your server using: nano .env',
      '# Never commit .env to GitHub or share secret keys publicly.',
      '',
      `APP_URL=${envDomain.trim() || 'https://noc.yourisp.com.np'}`,
    ];
    if (envIncludeGemini) {
      lines.push('', '# Voice Command AI Assistant (Gemini API)');
      lines.push('GEMINI_API_KEY=');
    }
    if (envIncludeAdmin) {
      lines.push('', '# Optional: Override first-run Super Admin setup');
      lines.push('ADMIN_USERNAME=admin');
      lines.push('ADMIN_PASSWORD=');
    }
    if (envSmsOption === 'twilio') {
      lines.push('', '# SMS API Gateway (Twilio)');
      lines.push('TWILIO_ACCOUNT_SID=');
      lines.push('TWILIO_AUTH_TOKEN=');
      lines.push('TWILIO_SMS_FROM=');
    } else if (envSmsOption === 'custom') {
      lines.push('', '# SMS API Gateway (Custom HTTPS JSON Provider — e.g. Local Nepal SMS)');
      lines.push('SMS_API_PROVIDER=');
      lines.push('SMS_API_URL=');
      lines.push('SMS_API_KEY=');
      lines.push('SMS_SENDER_ID=');
    }
    if (envIncludeWhatsapp) {
      lines.push('', '# WhatsApp Business Cloud API (or custom HTTPS gateway)');
      lines.push('WHATSAPP_API_URL=');
      lines.push('WHATSAPP_ACCESS_TOKEN=');
      lines.push('WHATSAPP_PHONE_NUMBER_ID=');
    }
    lines.push('');
    return lines.join('\n');
  }, [envDomain, envIncludeAdmin, envSmsOption, envIncludeWhatsapp, envIncludeGemini]);

  // Exporter mode: 'all-brands' (pick any of the 13 brands/models) or 'connected'
  const [exportMode, setExportMode] = useState<'all-brands' | 'connected'>('all-brands');
  const [selectedConnectedId, setSelectedConnectedId] = useState<string>(activeDevice.id);

  const initialVendor =
    VENDOR_CATALOG.find(
      (v) => v.id.toLowerCase() === activeDevice.vendor.toLowerCase()
    ) ??
    VENDOR_CATALOG.find((v) => v.id === 'Huawei') ??
    VENDOR_CATALOG[0];
  const initialRole: DeviceType = initialVendor.supportedTypes.includes(activeDevice.type)
    ? activeDevice.type
    : initialVendor.supportedTypes[0];

  const [selectedVendorId, setSelectedVendorId] = useState<string>(initialVendor.id);
  const [selectedRole, setSelectedRole] = useState<DeviceType>(initialRole);
  const [selectedModel, setSelectedModel] = useState<string>(
    initialVendor.models[initialRole]?.includes(activeDevice.model)
      ? activeDevice.model
      : initialVendor.models[initialRole]?.[0] ?? activeDevice.model
  );
  const [targetHostname, setTargetHostname] = useState<string>(activeDevice.hostname);
  const [targetIp, setTargetIp] = useState<string>(activeDevice.ipAddress);
  const [targetUser, setTargetUser] = useState<string>(activeDevice.username);
  const [targetPort, setTargetPort] = useState<number>(activeDevice.port || 22);
  const [useActiveData, setUseActiveData] = useState<boolean>(true);

  const selectedVendor =
    VENDOR_CATALOG.find((v) => v.id === selectedVendorId) ?? VENDOR_CATALOG[0];

  const selectedConnectedDevice =
    devices.find((d) => d.id === selectedConnectedId) ?? activeDevice;

  function handleSelectBrand(vendorId: string) {
    const idx = VENDOR_CATALOG.findIndex((v) => v.id === vendorId);
    const vendor = VENDOR_CATALOG[idx] ?? VENDOR_CATALOG[0];
    const nextRole = vendor.supportedTypes.includes(selectedRole)
      ? selectedRole
      : vendor.supportedTypes[0];
    const nextModel = vendor.models[nextRole]?.[0] ?? `${vendor.name} ${nextRole.toUpperCase()}`;

    setSelectedVendorId(vendor.id);
    setSelectedRole(nextRole);
    setSelectedModel(nextModel);
    setTargetHostname(getDefaultHostnameForVendor(vendor, nextRole));
    setTargetIp(getDefaultIpForVendor(Math.max(idx, 0)));
    setTargetUser(vendor.defaultUsername[nextRole]);
    setTargetPort(22);
  }

  function handleSelectRole(role: DeviceType) {
    setSelectedRole(role);
    const nextModel =
      selectedVendor.models[role]?.[0] ?? `${selectedVendor.name} ${role.toUpperCase()}`;
    setSelectedModel(nextModel);
    setTargetHostname(getDefaultHostnameForVendor(selectedVendor, role));
    setTargetUser(selectedVendor.defaultUsername[role]);
  }

  const exportResult = useMemo(() => {
    if (exportMode === 'connected') {
      return buildExportScriptForConnectedDevice(selectedConnectedDevice);
    }
    return buildExportScriptForBrand(
      {
        vendorId: selectedVendorId,
        deviceType: selectedRole,
        model: selectedModel,
        hostname: targetHostname,
        ipAddress: targetIp,
        username: targetUser,
        port: targetPort,
        useActiveDeviceData: useActiveData,
      },
      activeDevice
    );
  }, [
    exportMode,
    selectedConnectedDevice,
    selectedVendorId,
    selectedRole,
    selectedModel,
    targetHostname,
    targetIp,
    targetUser,
    targetPort,
    useActiveData,
    activeDevice,
  ]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  }

  function triggerDownload(filename: string, content: string) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const manualTabs: { id: ManualTab; label: string; icon: typeof Server }[] = [
    { id: 'install', label: 'Server Install (Easy)', icon: Server },
    { id: 'how-it-works', label: 'How It Works & Functions', icon: BookOpen },
    { id: 'putty', label: `PuTTY / SSH Exporter (${TOTAL_BRANDS})`, icon: Terminal },
    { id: 'visual-faq', label: 'Visual Guide & FAQ', icon: HelpCircle },
  ];

  const installCommandMap: Record<InstallMethod, { title: string; subtitle: string; cmd: string; notes: string[] }> = {
    vps: {
      title: '1-Command Ubuntu / Debian Linux VPS Install (Recommended)',
      subtitle: 'Gives you 100% of features: Login/2FA, SMS API, WhatsApp API, Voice AI, Google Drive Backup & Gmail.',
      cmd: `# 1. Upload & enter your OptiRoute Console project folder
cd /opt/optiroute

# 2. Run the automatic installer (installs Node 22, PM2, Nginx & builds the app)
bash install.sh noc.yourisp.com.np

# 3. (Optional) Enable free HTTPS SSL so Voice Mic & Google Drive/Gmail work smoothly
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d noc.yourisp.com.np

# 4. (Optional) Edit API keys on the server and reload
nano .env && pm2 restart optiroute-console --update-env`,
      notes: [
        'Works on Ubuntu 20.04/22.04/24.04 or Debian 11/12 (minimum 1 GB RAM, 10 GB disk).',
        'No MySQL, PostgreSQL, or phpMyAdmin needed — the installer sets up everything automatically.',
        'PM2 keeps OptiRoute Console running 24/7 and restarts it automatically after a server reboot.',
        'If you do not have a domain yet, simply run: bash install.sh and open http://YOUR_SERVER_IP.',
      ],
    },
    docker: {
      title: '1-Command Docker Compose Install',
      subtitle: 'Best if your server already uses Docker. Builds and runs the full Node server in one clean container.',
      cmd: `# 1. Go to the project folder
cd /opt/optiroute

# 2. Create your .env file (edit it to add SMS/WhatsApp/Gemini keys)
cp .env.example .env

# 3. Build and start OptiRoute Console in the background
docker compose up -d --build

# 4. Check container status & live logs
docker compose ps
docker compose logs -f optiroute`,
      notes: [
        'Open http://YOUR_SERVER_IP:3000 right after startup (or proxy port 3000 behind Nginx/Caddy for HTTPS).',
        'Health check automatically monitors http://127.0.0.1:3000/api/notifications/status.',
        'To update later: replace the source files (keep .env) and run docker compose up -d --build.',
      ],
    },
    windows: {
      title: 'Local Windows / Mac PC (Full Server Mode)',
      subtitle: 'Run the complete app including login, SMS API, WhatsApp API & Voice AI directly on your office computer.',
      cmd: `# 1. Install Node.js 20 or 22 LTS from https://nodejs.org/
# 2. Open Terminal / PowerShell inside the OptiRoute folder and run:
npm install
npm run build

# 3. Start the full production server (Windows PowerShell):
$env:NODE_ENV="production"; npx tsx server.ts

# (Or on Mac / Linux):
# NODE_ENV=production npx tsx server.ts`,
      notes: [
        'Open http://localhost:3000/ in Chrome, Edge, or Firefox.',
        'Using npx tsx server.ts works smoothly on Node.js 18, 20, and 22+ without any extra setup.',
        'Copy .env.example to .env in the same folder if you want to configure SMS, WhatsApp, or Gemini keys.',
      ],
    },
    xampp: {
      title: 'XAMPP Apache Only (Simple Static GUI Mode)',
      subtitle: 'Fastest offline option if you only need the GUI, NPR billing, and PuTTY script exports (no MySQL needed).',
      cmd: `# 1. Build the static frontend files:
npm install && npm run build

# 2. Copy everything inside dist/ into:
#    Windows: C:\\xampp\\htdocs\\optiroute\\
#    Linux  : /opt/lampp/htdocs/optiroute/

# 3. Start Apache ONLY in XAMPP Control Panel (keep MySQL stopped).
# 4. Open: http://localhost/optiroute/`,
      notes: [
        'Do NOT create any database in phpMyAdmin and keep MySQL stopped.',
        'For server-side Username/Password/2FA login, SMS API, WhatsApp API, and Voice AI under XAMPP, also start Node on port 3000 and add the Apache ProxyPass /api snippet below.',
      ],
    },
  };

  const activeInstallGuide = installCommandMap[installMethod];

  return (
    <div className="space-y-6">
      {/* Header & Global Export Actions */}
      <section className="border border-slate-200 bg-white rounded-lg p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 mb-1">
            <BookOpen className="w-4 h-4" />
            Complete Manual · 1-Command Server Install · {TOTAL_BRANDS} Hardware Brands &amp; {TOTAL_OLT_PROFILES} OLT Dialects
          </div>
          <h1 className="text-xl font-semibold text-slate-900">
            User Manual, Simple Server Installation &amp; Working Guide
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Step-by-step instructions to install OptiRoute Console on a Linux VPS, Docker server, Windows PC, or XAMPP — plus how every ISP module works from NPR billing and Branch RADIUS to Drive backups, SMS/WhatsApp alerts, Voice AI, and PuTTY hardware setup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              triggerDownload('OptiRoute-Complete-User-Manual-and-Server-Guide.txt', FULL_MANUAL_TEXT)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Full Manual (.txt)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </section>

      {/* Section Navigation Tabs */}
      <div className="border-b border-slate-200 flex flex-wrap gap-1">
        {manualTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-red-700 text-red-800 bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: SIMPLE SERVER INSTALLATION */}
      {activeSubTab === 'install' && (
        <div className="space-y-6">
          {/* 4-Step Quick Go-Live Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: '01', title: 'Upload Project', text: 'Extract the OptiRoute folder on your VPS (e.g. /opt/optiroute) or office PC.' },
              { step: '02', title: 'Run 1 Command', text: 'Execute bash install.sh (Ubuntu/Debian) or docker compose up -d --build.' },
              { step: '03', title: 'Add Keys in .env', text: 'Optionally paste SMS, WhatsApp, or Gemini keys inside .env on the server and restart.' },
              { step: '04', title: 'Open & Go Live', text: 'Sign in, set NPR/VAT settings, link NAS routers, and export scripts to hardware.' },
            ].map((item) => (
              <div key={item.step} className="border border-slate-200 bg-white rounded-lg p-4 space-y-1">
                <div className="text-[11px] font-mono font-semibold text-red-700">Step {item.step}</div>
                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </section>

          {/* Interactive Method Selector + Copyable Install Commands */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Choose Your Simplest Installation Method
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  No MySQL or phpMyAdmin database required for any method below.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'vps', label: 'Linux VPS (1-Click)' },
                    { id: 'docker', label: 'Docker Compose' },
                    { id: 'windows', label: 'Windows / Mac Node' },
                    { id: 'xampp', label: 'XAMPP Apache' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setInstallMethod(m.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      installMethod === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{activeInstallGuide.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{activeInstallGuide.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('install-cmd', activeInstallGuide.cmd)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {copiedKey === 'install-cmd' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedKey === 'install-cmd' ? 'Commands Copied' : 'Copy Commands'}
                </button>
              </div>

              <pre className="bg-slate-950 text-emerald-300 rounded-md p-4 font-mono text-xs leading-relaxed overflow-x-auto border border-slate-800">
                <code>{activeInstallGuide.cmd}</code>
              </pre>

              <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside leading-relaxed">
                {activeInstallGuide.notes.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>

              {installMethod === 'xampp' && (
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-2xl text-xs text-slate-600">
                    <strong className="text-slate-900">Want SMS, WhatsApp, Voice AI &amp; 2FA login inside XAMPP?</strong>{' '}
                    Add these two proxy lines inside <span className="font-mono text-slate-800">httpd-vhosts.conf</span> and run <span className="font-mono text-slate-800">npx tsx server.ts</span> in the background.
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText('proxy', APACHE_PROXY_SNIPPET)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    {copiedKey === 'proxy' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'proxy' ? 'Proxy Copied' : 'Copy Apache /api Proxy'}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Ready-Made Server Files Download Pack */}
          <section className="border border-slate-200 bg-white rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ready-Made Server Deployment Files (Included in Project Root)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                These exact files are already saved in your project folder. Download any file individually if you need a fresh copy.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { name: 'install.sh', desc: '1-click Ubuntu/Debian installer', content: INSTALL_SH_CONTENT },
                { name: 'ecosystem.config.cjs', desc: 'PM2 auto-restart config', content: ECOSYSTEM_CONTENT },
                { name: 'Dockerfile', desc: 'Node 22 Alpine container', content: DOCKERFILE_CONTENT },
                { name: 'docker-compose.yml', desc: '1-command Docker setup', content: DOCKER_COMPOSE_CONTENT },
                { name: 'nginx.optiroute.conf', desc: 'Nginx port 80 reverse proxy', content: NGINX_CONF_CONTENT },
              ].map((file) => (
                <div key={file.name} className="border border-slate-200 rounded-md p-3.5 flex flex-col justify-between gap-3 bg-slate-50/50">
                  <div>
                    <div className="font-mono text-xs font-semibold text-slate-900 truncate">{file.name}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">{file.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerDownload(file.name, file.content)}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Safe .env Template Generator (Empty Placeholders Only) */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Generate Clean <span className="font-mono">.env</span> Template for Your Server
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pick which optional features you plan to turn on. Secret values are intentionally left blank — fill them in privately on your server using <span className="font-mono">nano .env</span>.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText('env-tpl', generatedEnvTemplate)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                >
                  {copiedKey === 'env-tpl' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'env-tpl' ? 'Template Copied' : 'Copy Template'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload('.env.template', generatedEnvTemplate)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Template
                </button>
              </div>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Server URL / Domain
                  </label>
                  <input
                    type="text"
                    value={envDomain}
                    onChange={(e) => setEnvDomain(e.target.value)}
                    placeholder="https://noc.yourisp.com.np"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    SMS API Provider Option
                  </label>
                  <select
                    value={envSmsOption}
                    onChange={(e) => setEnvSmsOption(e.target.value as 'none' | 'twilio' | 'custom')}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="twilio">Twilio SMS API</option>
                    <option value="custom">Custom HTTPS JSON SMS Gateway (e.g. Local Nepal SMS)</option>
                    <option value="none">Not using SMS API right now</option>
                  </select>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={envIncludeGemini}
                      onChange={(e) => setEnvIncludeGemini(e.target.checked)}
                      className="w-4 h-4 accent-red-700"
                    />
                    Include Voice Command AI Assistant (<span className="font-mono">GEMINI_API_KEY</span>)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={envIncludeWhatsapp}
                      onChange={(e) => setEnvIncludeWhatsapp(e.target.checked)}
                      className="w-4 h-4 accent-red-700"
                    />
                    Include WhatsApp Business Cloud API placeholders
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={envIncludeAdmin}
                      onChange={(e) => setEnvIncludeAdmin(e.target.checked)}
                      className="w-4 h-4 accent-red-700"
                    />
                    Override in-app Super Admin setup with <span className="font-mono">ADMIN_USERNAME / PASSWORD</span>
                  </label>
                </div>
              </div>

              <div className="lg:col-span-7">
                <pre className="bg-slate-950 text-emerald-300 rounded-md p-4 font-mono text-xs leading-relaxed overflow-x-auto h-full border border-slate-800">
                  <code>{generatedEnvTemplate}</code>
                </pre>
              </div>
            </div>
          </section>

          {/* Feature Comparison Table: Full Node Server vs Static XAMPP */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Which Install Should I Use? (Node VPS / Docker vs XAMPP Apache)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Feature / Module</th>
                    <th className="px-6 py-3 font-semibold">VPS / Docker / Node Server</th>
                    <th className="px-6 py-3 font-semibold">XAMPP Apache Only</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {FEATURE_COMPARISON.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/70">
                      <td className="px-6 py-2.5 text-slate-800">{row.feature}</td>
                      <td className="px-6 py-2.5 font-medium text-emerald-800">{row.node}</td>
                      <td className="px-6 py-2.5 text-slate-600">{row.xampp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: HOW IT WORKS & ALL WORKING FUNCTIONS */}
      {activeSubTab === 'how-it-works' && (
        <div className="space-y-6">
          {/* Plain-English Architecture Flow */}
          <section className="border border-slate-200 bg-white rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                How OptiRoute Console Works (Simple 4-Layer Flow)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Designed so one lightweight web server runs your entire ISP console without heavy SQL database setup.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                {
                  icon: Globe,
                  title: '1. Web Console (Browser)',
                  text: 'Staff open the dashboard on desktop or mobile to manage plans, NPR billing, subscribers, VLANs, ONTs, optical checks, and tickets.',
                },
                {
                  icon: Server,
                  title: '2. Built-in Node Server (:3000)',
                  text: 'Verifies logins & 2FA, protects API keys on the server, proxies SMS/WhatsApp gateways, and connects Voice AI securely.',
                },
                {
                  icon: Cloud,
                  title: '3. Cloud Backup & Alerts',
                  text: 'Browser saves workspace instantly; optional Google Drive stores full backups, Gmail sends emails, and Twilio/Meta/custom APIs deliver alerts.',
                },
                {
                  icon: Router,
                  title: '4. Real ISP Hardware',
                  text: 'Export ready-to-paste CLI, FreeRADIUS SQL, clients.conf, and TR-069 scripts to Huawei, MikroTik, ZTE, Juniper, Cisco, Nokia & more.',
                },
              ].map((block) => {
                const Icon = block.icon;
                return (
                  <div key={block.title} className="border border-slate-200 rounded-lg p-4 bg-slate-50/60 space-y-2">
                    <div className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-red-50 text-red-700 border border-red-100">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{block.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{block.text}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Every Working Function Step-by-Step */}
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Working Function Guide (Every Module in the Console)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How staff use each section every day to operate a running Internet Service Provider.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {MODULE_GUIDES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <article key={mod.id} className="border border-slate-200 bg-white rounded-lg p-5 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-md bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                          <span className="text-[11px] font-mono text-red-700">{mod.badge}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{mod.purpose}</p>

                    <ul className="space-y-1.5 text-xs text-slate-700 list-disc list-inside leading-relaxed border-t border-slate-100 pt-3">
                      {mod.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                      <strong className="text-slate-700">Result:</strong> {mod.output}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: ALL-BRAND PUTTY & SSH SCRIPT EXPORTER */}
      {activeSubTab === 'putty' && (
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Terminal className="w-4 h-4 text-red-700" />
                All-Brand PuTTY &amp; SSH Script Exporter (All {VENDOR_CATALOG.length} Brands)
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick any hardware brand or connected device below and paste the exported script directly into PuTTY or SSH to configure real equipment.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setExportMode('all-brands')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  exportMode === 'all-brands'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Brands ({VENDOR_CATALOG.length})
              </button>
              <button
                type="button"
                onClick={() => setExportMode('connected')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  exportMode === 'connected'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Workspace Devices ({devices.length})
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {exportMode === 'all-brands' ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
                    1. Select Hardware Brand (OLT, Switch, BNG &amp; NAT)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-2">
                    {VENDOR_CATALOG.map((vendor) => {
                      const isActive = vendor.id === selectedVendorId;
                      return (
                        <button
                          key={vendor.id}
                          type="button"
                          onClick={() => handleSelectBrand(vendor.id)}
                          className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <div className="font-semibold truncate">{vendor.name}</div>
                          <div
                            className={`text-[10px] font-mono uppercase truncate mt-0.5 ${
                              isActive ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {vendor.supportedTypes.join(' / ')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 pt-4 border-t border-slate-200">
                  <div className="lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Device Role
                    </label>
                    <select
                      value={selectedRole}
                      onChange={(e) => handleSelectRole(e.target.value as DeviceType)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {selectedVendor.supportedTypes.map((role) => (
                        <option key={role} value={role}>
                          {DEVICE_TYPE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Hardware Model ({selectedVendor.name})
                    </label>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {(selectedVendor.models[selectedRole] ?? []).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Hostname
                    </label>
                    <input
                      type="text"
                      value={targetHostname}
                      onChange={(e) => setTargetHostname(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Device MGMT IP
                    </label>
                    <input
                      type="text"
                      value={targetIp}
                      onChange={(e) => setTargetIp(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div className="lg:col-span-1">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      SSH User
                    </label>
                    <input
                      type="text"
                      value={targetUser}
                      onChange={(e) => setTargetUser(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div className="lg:col-span-1">
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Port
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={65535}
                      value={targetPort}
                      onChange={(e) => setTargetPort(Number(e.target.value) || 22)}
                      className="w-full px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={useActiveData}
                      onChange={(e) => setUseActiveData(e.target.checked)}
                      className="w-4 h-4 accent-red-700 rounded cursor-pointer"
                    />
                    Translate active device ({activeDevice.hostname}) VLANs, ONTs, Wi-Fi, BNG &amp; NAT settings into{' '}
                    <strong>{selectedVendor.name}</strong> CLI syntax
                  </label>

                  <span className="text-xs text-slate-500">
                    Dialect: <span className="font-mono text-slate-800">{exportResult.dialectLabel}</span>
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  Select Any Configured Device in Your Workspace
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {devices.map((dev) => {
                    const isSelected = dev.id === selectedConnectedDevice.id;
                    return (
                      <button
                        key={dev.id}
                        type="button"
                        onClick={() => setSelectedConnectedId(dev.id)}
                        className={`p-3.5 rounded-md border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{dev.hostname}</span>
                          <span
                            className={`text-[10px] font-mono uppercase shrink-0 ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {dev.vendor} · {dev.type}
                          </span>
                        </div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {dev.model}
                        </div>
                        <div
                          className={`text-[11px] font-mono mt-1 ${
                            isSelected ? 'text-emerald-300' : 'text-slate-500'
                          }`}
                        >
                          {dev.username}@{dev.ipAddress}:{dev.port}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t border-slate-200">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">1. Build &amp; Run Command</div>
                <div className="bg-slate-950 text-emerald-300 rounded-md p-3 font-mono text-xs flex items-center justify-between gap-3">
                  <span className="truncate">npm install &amp;&amp; npm run build &amp;&amp; npx tsx server.ts</span>
                  <button
                    type="button"
                    onClick={() => void copyText('build', 'npm install && npm run build && npx tsx server.ts')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 rounded shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'build' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'build' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-900">
                  2. SSH / PuTTY Login for {exportResult.vendor} ({exportResult.model})
                </div>
                <div className="bg-slate-950 text-emerald-300 rounded-md p-3 font-mono text-xs flex items-center justify-between gap-3">
                  <span className="truncate">{exportResult.sshCommand}</span>
                  <button
                    type="button"
                    onClick={() => void copyText('ssh', exportResult.sshCommand)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-300 hover:text-white bg-slate-800 rounded shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'ssh' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'ssh' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <FileCode2 className="w-4 h-4 text-slate-600" />
                    Ready-to-Paste PuTTY / SSH Script — {exportResult.vendor} {exportResult.model}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {exportResult.puttySummary} · Flash Save Command:{' '}
                    <span className="font-mono text-slate-800">{exportResult.saveCommand}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText('script', exportResult.script)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    {copiedKey === 'script' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'script' ? 'Script Copied for PuTTY' : 'Copy Full Script for PuTTY'}
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerDownload(exportResult.filename, exportResult.script)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {exportResult.filename}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        `OptiRoute-All-${VENDOR_CATALOG.length}-Brands-PuTTY-SSH-Scripts.txt`,
                        buildAllBrandsMasterBundle(activeDevice)
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download All {VENDOR_CATALOG.length} Brands Bundle (.txt)
                  </button>
                </div>
              </div>

              <pre className="bg-slate-950 text-emerald-300 rounded-md p-4 font-mono text-xs leading-relaxed overflow-x-auto max-h-[380px] overflow-y-auto border border-slate-800">
                <code>{exportResult.script}</code>
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: VISUAL 4-STEP GUIDE & TROUBLESHOOTING FAQ */}
      {activeSubTab === 'visual-faq' && (
        <div className="space-y-6">
          <section className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Visual Walkthrough: Install &amp; Live Hardware Connection
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any step illustration to view full size
                </p>
              </div>
              <span className="text-xs text-slate-500">
                No MySQL / phpMyAdmin Required
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {VISUAL_STEPS.map((step) => {
                const imgFailed = failedImages[step.stepNumber];
                return (
                  <article
                    key={step.stepNumber}
                    className="border border-slate-200 bg-white rounded-lg overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-video bg-slate-100 border-b border-slate-200 overflow-hidden group">
                      {imgFailed ? (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-100">
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            {step.stepNumber}
                          </span>
                          <span className="text-sm font-semibold text-slate-800 mt-1">
                            {step.title}
                          </span>
                        </div>
                      ) : (
                        <>
                          <img
                            src={step.imageSrc}
                            alt={step.alt}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [step.stepNumber]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setLightboxStep(step)}
                            aria-label={`Enlarge ${step.stepNumber} diagram`}
                            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-950/80 hover:bg-slate-950 rounded-md opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            Zoom
                          </button>
                        </>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col space-y-3">
                      <div>
                        <div className="text-xs font-mono font-semibold text-red-700">
                          {step.stepNumber}
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                          {step.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">{step.caption}</p>
                      </div>

                      <ul className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-700 list-disc list-inside">
                        {step.details.map((line) => (
                          <li key={line} className="leading-relaxed">
                            {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Practical Troubleshooting & Maintenance FAQ */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Troubleshooting &amp; Server Maintenance FAQ
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Quick answers to the most common installation and daily operation questions
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-6 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Do I need MySQL or phpMyAdmin?</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    No. OptiRoute Console works out of the box with browser storage, optional Firebase Cloud sync, and Google Drive JSON backups. Only FreeRADIUS scripts export SQL statements for your separate RADIUS server.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">How do I check server status or errors?</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Run <span className="font-mono text-slate-900">pm2 status</span> and <span className="font-mono text-slate-900">pm2 logs optiroute-console</span> (or <span className="font-mono text-slate-900">docker compose logs -f</span>). Verify <span className="font-mono text-slate-900">/api/notifications/status</span> returns JSON.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">How do I update OptiRoute Console on my server?</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Back up your data via <strong>Drive Backup &amp; Sync</strong> (or Download Local JSON), copy the new code while keeping your existing <span className="font-mono text-slate-900">.env</span> file, then run <span className="font-mono text-slate-900">npm install &amp;&amp; npm run build &amp;&amp; pm2 restart optiroute-console --update-env</span>.
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Why does Voice Mic or Google Drive ask for HTTPS?</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Modern browsers block microphone access and OAuth popups on plain <span className="font-mono">http://IP</span> addresses. Run <span className="font-mono text-slate-900">sudo certbot --nginx -d yourdomain</span> on your VPS for free SSL, or test locally on <span className="font-mono">http://localhost</span>.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">SMS / WhatsApp says &ldquo;Not configured&rdquo;</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Add your Twilio or custom SMS gateway keys and/or Meta WhatsApp Cloud API tokens to <span className="font-mono text-slate-900">.env</span> on the server, then restart PM2/Docker. WhatsApp Web click-to-send works immediately even without API keys.
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Forgot Super Admin password?</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Use <strong>Forgot Password</strong> with your <span className="font-mono text-slate-900">OR-XXXX-XXXX-XXXX-XXXX</span> Recovery Key. If you configured <span className="font-mono text-slate-900">ADMIN_PASSWORD</span> in <span className="font-mono">.env</span>, change it there and restart the server.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Lightbox Modal for Full-Screen Diagram Inspection */}
      {lightboxStep && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${lightboxStep.stepNumber}: ${lightboxStep.title}`}
          onClick={() => setLightboxStep(null)}
        >
          <div
            className="bg-white rounded-lg max-w-5xl w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-mono font-semibold text-red-700 mr-2">
                  {lightboxStep.stepNumber}
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {lightboxStep.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightboxStep(null)}
                aria-label="Close zoomed diagram"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-100">
              <img
                src={lightboxStep.imageSrc}
                alt={lightboxStep.alt}
                referrerPolicy="no-referrer"
                className="w-full h-auto max-h-[75vh] object-contain mx-auto"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 text-xs text-slate-600">
              {lightboxStep.caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
