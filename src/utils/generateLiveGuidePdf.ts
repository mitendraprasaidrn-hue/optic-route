import { jsPDF } from 'jspdf';

export const LIVE_GUIDE_FILENAME = 'OptiRoute-Install-Configure-Live-Guide.pdf';

const PAGE_W = 210; // A4 width (mm)
const PAGE_H = 297; // A4 height (mm)
const MARGIN = 14;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_Y = PAGE_H - 9;

type Rgb = [number, number, number];

const COLORS = {
  slate900: [15, 23, 42] as Rgb,
  slate800: [30, 41, 59] as Rgb,
  slate700: [51, 65, 85] as Rgb,
  slate600: [71, 85, 105] as Rgb,
  slate500: [100, 116, 139] as Rgb,
  slate300: [203, 213, 225] as Rgb,
  slate200: [226, 232, 240] as Rgb,
  slate100: [241, 245, 249] as Rgb,
  slate50: [248, 250, 252] as Rgb,
  white: [255, 255, 255] as Rgb,
  amber600: [217, 119, 6] as Rgb,
  amber100: [254, 243, 199] as Rgb,
  amber800: [146, 64, 14] as Rgb,
  emerald700: [4, 120, 87] as Rgb,
  emerald50: [236, 253, 245] as Rgb,
  rose700: [190, 18, 60] as Rgb,
  rose50: [255, 241, 242] as Rgb,
  blue700: [29, 78, 216] as Rgb,
  blue50: [239, 246, 255] as Rgb,
};

function addHeaderFooter(doc: jsPDF, pageTitle: string, pageNum: number, totalPages: number) {
  if (pageNum > 1) {
    doc.setFillColor(...COLORS.slate900);
    doc.rect(0, 0, PAGE_W, 13, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.white);
    doc.text('OPTIROUTE CONSOLE', MARGIN, 8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.slate300);
    doc.text(pageTitle, PAGE_W - MARGIN, 8.5, { align: 'right' });
  }

  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, PAGE_H - 13, PAGE_W - MARGIN, PAGE_H - 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate500);
  doc.text('Designed & Owned by Mitendra Prasai  |  All Rights Reserved', MARGIN, FOOTER_Y);
  doc.setFont('helvetica', 'bold');
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y, { align: 'right' });
}

function drawSectionTitle(doc: jsPDF, y: number, badge: string, title: string, accent: Rgb = COLORS.rose700): number {
  doc.setFillColor(...accent);
  doc.roundedRect(MARGIN, y, 16, 6.2, 1.2, 1.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.white);
  doc.text(badge, MARGIN + 8, y + 4.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLORS.slate900);
  doc.text(title, MARGIN + 19, y + 4.8);

  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, y + 8.5, PAGE_W - MARGIN, y + 8.5);
  return y + 12.5;
}

function drawSubHeading(doc: jsPDF, y: number, text: string): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...COLORS.slate900);
  doc.text(text, MARGIN, y);
  return y + 5;
}

function drawParagraph(doc: jsPDF, y: number, text: string, color: Rgb = COLORS.slate700, fontSize = 8.4): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(text, CONTENT_W);
  doc.text(lines, MARGIN, y);
  return y + lines.length * (fontSize * 0.48) + 2;
}

function drawCodeBlock(doc: jsPDF, y: number, label: string, commands: string[]): number {
  const lineH = 4.2;
  const headerH = 5.5;
  const padY = 3.2;
  const boxH = headerH + commands.length * lineH + padY * 2;

  doc.setFillColor(...COLORS.slate900);
  doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 1.8, 1.8, 'F');

  doc.setFillColor(...COLORS.slate800);
  doc.roundedRect(MARGIN, y, CONTENT_W, headerH, 1.8, 1.8, 'F');
  doc.rect(MARGIN, y + 3, CONTENT_W, headerH - 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLORS.amber100);
  doc.text(label.toUpperCase(), MARGIN + 3.5, y + 3.9);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(226, 232, 240);
  commands.forEach((line, idx) => {
    doc.text(line, MARGIN + 3.5, y + headerH + padY + 2.5 + idx * lineH);
  });

  return y + boxH + 4;
}

function drawCallout(
  doc: jsPDF,
  y: number,
  title: string,
  body: string,
  bg: Rgb,
  border: Rgb,
  titleColor: Rgb
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const lines = doc.splitTextToSize(body, CONTENT_W - 9);
  const boxH = 8 + lines.length * 3.7 + 2.5;

  doc.setFillColor(...bg);
  doc.setDrawColor(...border);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN, y, CONTENT_W, boxH, 1.5, 1.5, 'FD');
  doc.setFillColor(...border);
  doc.rect(MARGIN, y + 0.5, 1.8, boxH - 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...titleColor);
  doc.text(title, MARGIN + 5, y + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLORS.slate700);
  doc.text(lines, MARGIN + 5, y + 9.4);

  return y + boxH + 4;
}

function drawStepList(
  doc: jsPDF,
  y: number,
  steps: Array<{ title: string; detail: string }>,
  accent: Rgb = COLORS.slate900
): number {
  let cursor = y;
  steps.forEach((step, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    const detailLines = doc.splitTextToSize(step.detail, CONTENT_W - 11);
    const rowH = Math.max(8, 4.6 + detailLines.length * 3.6 + 1.8);

    doc.setFillColor(...accent);
    doc.circle(MARGIN + 3.2, cursor + 3.4, 2.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.white);
    doc.text(String(idx + 1), MARGIN + 3.2, cursor + 4.4, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.slate900);
    doc.text(step.title, MARGIN + 9, cursor + 3.7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.slate600);
    doc.text(detailLines, MARGIN + 9, cursor + 7.6);

    cursor += rowH + 1.4;
  });
  return cursor + 1;
}

function drawTable(
  doc: jsPDF,
  y: number,
  headers: string[],
  colWidths: number[],
  rows: string[][],
  headerBg: Rgb = COLORS.slate900,
  fontSize = 7.4
): number {
  let cursor = y;
  const headerH = 6.8;

  doc.setFillColor(...headerBg);
  doc.rect(MARGIN, cursor, CONTENT_W, headerH, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(fontSize);
  doc.setTextColor(...COLORS.white);

  let x = MARGIN;
  headers.forEach((h, i) => {
    doc.text(h, x + 2.2, cursor + 4.6);
    x += colWidths[i];
  });
  cursor += headerH;

  rows.forEach((row, rIdx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    const wrappedCells = row.map((cell, cIdx) => doc.splitTextToSize(cell, colWidths[cIdx] - 4));
    const maxLines = Math.max(...wrappedCells.map((l) => l.length));
    const rowH = Math.max(5.8, maxLines * 3.5 + 2.8);

    if (rIdx % 2 === 1) {
      doc.setFillColor(...COLORS.slate50);
      doc.rect(MARGIN, cursor, CONTENT_W, rowH, 'F');
    }
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.2);
    doc.rect(MARGIN, cursor, CONTENT_W, rowH, 'S');

    let cx = MARGIN;
    wrappedCells.forEach((lines, cIdx) => {
      doc.setFont('helvetica', cIdx === 0 ? 'bold' : 'normal');
      doc.setTextColor(...(cIdx === 0 ? COLORS.slate900 : COLORS.slate700));
      doc.text(lines, cx + 2.2, cursor + 4.1);
      cx += colWidths[cIdx];
    });
    cursor += rowH;
  });

  return cursor + 4.5;
}

export function buildLiveGuidePdfDoc(): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalPages = 6;

  // =====================================================================
  // PAGE 1 — COVER & QUICK START OVERVIEW
  // =====================================================================
  doc.setFillColor(...COLORS.slate900);
  doc.rect(0, 0, PAGE_W, 108, 'F');

  // Subtle accent bar
  doc.setFillColor(...COLORS.amber600);
  doc.rect(0, 108, PAGE_W, 2.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.amber100);
  doc.text('OPTIROUTE CONSOLE  |  OFFICIAL EASY OPERATIONS HANDBOOK', MARGIN, 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(...COLORS.white);
  doc.text('Install, Configure &', MARGIN, 44);
  doc.text('Work Live Guide', MARGIN, 55);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    'Step-by-step instructions for Ubuntu & Windows localhost setup, .env configuration,',
    MARGIN,
    68
  );
  doc.text(
    'connected multi-portal URLs, custom login branding, role privileges, and live ISP operations.',
    MARGIN,
    74
  );

  // Meta bar inside cover
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 84, PAGE_W - MARGIN, 84);

  const coverStats = [
    { label: 'PLATFORMS', value: 'Ubuntu 22/24 & Windows' },
    { label: 'DEFAULT URL', value: 'http://localhost:3000' },
    { label: 'PORTALS', value: '10 Connected + Hub' },
    { label: 'PRIVILEGES', value: '23 Modules (V/A/E/D)' },
  ];
  coverStats.forEach((stat, i) => {
    const sx = MARGIN + i * (CONTENT_W / 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(148, 163, 184);
    doc.text(stat.label, sx, 92);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...COLORS.white);
    doc.text(stat.value, sx, 98.5);
  });

  let y = 122;
  y = drawSectionTitle(doc, y, 'START', 'What You Will Do in This Guide', COLORS.slate900);
  y = drawTable(
    doc,
    y,
    ['Page', 'Topic', 'What You Learn'],
    [18, 52, CONTENT_W - 70],
    [
      ['Page 2', 'Ubuntu Install (Easy)', 'Dev localhost, 1-command PM2 production, Docker & full ISP stack'],
      ['Page 3', 'Windows Install (Easy)', 'Node.js 22 LTS, double-click launcher, manual CMD/PowerShell mode'],
      ['Page 4', '.env Configuration', 'Admin login, proxy, LAN probes, FreeRADIUS, CCTV, TR-069, SMS & Pay'],
      ['Page 5', 'Portals & Privileges', 'All 11 portal URLs, login branding customizer, V/A/E/D permissions'],
      ['Page 6', 'Go-Live & Troubleshooting', 'Daily workflow, Android APK build, optical levels, quick error fixes'],
    ],
    COLORS.slate900,
    8
  );

  y += 2;
  y = drawSubHeading(doc, y, 'Minimum Requirements Before Starting');
  y = drawTable(
    doc,
    y,
    ['Component', 'For Localhost / Small Office', 'For Live Production ISP'],
    [40, 70, CONTENT_W - 110],
    [
      ['Operating System', 'Ubuntu 22.04/24.04 LTS or Windows 10/11', 'Ubuntu 22.04 or 24.04 LTS Server'],
      ['Runtime', 'Node.js 22 LTS (nodejs.org)', 'Node.js 22 LTS + PM2 / Docker'],
      ['Memory / Disk', '2 GB RAM, 5 GB free disk', '4-8 GB RAM, 40+ GB SSD'],
      ['Browser', 'Chrome, Edge, or Firefox (latest)', 'Chrome / Edge / Mobile PWA'],
      ['Network', 'Local port 3000 open on PC', 'Domain + HTTPS + Firewall (80/443)'],
    ],
    COLORS.slate800,
    7.8
  );

  y += 3;
  y = drawSubHeading(doc, y, '3-Minute Quick Start Flow');
  y = drawStepList(
    doc,
    y,
    [
      {
        title: 'Install Node.js 22 LTS & Copy .env',
        detail: 'Duplicate .env.example to .env and set your private ADMIN_USERNAME and ADMIN_PASSWORD.',
      },
      {
        title: 'Launch OptiRoute Console',
        detail: 'Ubuntu: run npm run dev (or sudo bash install.sh localhost). Windows: double-click windows-start-xampp.bat.',
      },
      {
        title: 'Sign In & Customize Portals + Privileges',
        detail: 'Open http://localhost:3000/?portal=hub, brand each login page, and assign Role/User V/A/E/D access.',
      },
      {
        title: 'Connect Real ISP Devices & Services',
        detail: 'Add FreeRADIUS, OLT/BNG/Switch, MediaMTX CCTV, GenieACS TR-069, and payment keys as needed.',
      },
    ],
    COLORS.amber600
  );

  y = drawCallout(
    doc,
    y + 1,
    'Golden Security Rule',
    'Never share or upload your .env file to GitHub or public chat. Keep ALLOW_PRIVATE_LAN_PROBES=false on public cloud hosting; turn it on (true) only on your private office/ISP LAN server.',
    COLORS.amber100,
    COLORS.amber600,
    COLORS.amber800
  );

  // =====================================================================
  // PAGE 2 — UBUNTU INSTALL GUIDE
  // =====================================================================
  doc.addPage();
  y = 22;
  y = drawSectionTitle(doc, y, 'STEP 1', 'Ubuntu Install Guide (Localhost & Production)', COLORS.rose700);
  y = drawParagraph(
    doc,
    y,
    'Choose Option A for comfortable desktop/laptop localhost work, Option B for an always-on server with auto-restart (PM2 + Nginx), or Option C to install the full live ISP hardware stack (FreeRADIUS, CCTV MediaMTX, GenieACS TR-069, and Asterisk IP-PBX).'
  );

  y = drawSubHeading(doc, y, 'Option A — Fastest Localhost Mode (Dev / Testing)');
  y = drawCodeBlock(doc, y, 'Ubuntu Terminal — Run inside the OptiRoute folder', [
    '# 1. Install Node.js 22 LTS (skip if node -v already shows v22.x)',
    'curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -',
    'sudo apt-get install -y nodejs',
    '',
    '# 2. Prepare environment file & edit your admin credentials',
    'cp .env.example .env',
    'nano .env        # Set ADMIN_USERNAME and ADMIN_PASSWORD, then Ctrl+X, Y, Enter',
    '',
    '# 3. Install dependencies and start localhost server',
    'npm install',
    'npm run dev      # Open http://localhost:3000 in your browser',
  ]);

  y = drawSubHeading(doc, y, 'Option B — 1-Command Always-On Server (PM2 + Auto-Restart)');
  y = drawCodeBlock(doc, y, 'Ubuntu Server — Runs in background even after SSH closes', [
    '# Fresh install on localhost (or replace localhost with noc.yourisp.com.np)',
    'sudo bash install.sh localhost',
    '',
    '# Pull-safe upgrade later (keeps your existing .env safe)',
    'sudo bash install.sh --upgrade localhost',
    '',
    '# Optional: Run with Docker Compose stack',
    'sudo bash install.sh --docker localhost',
  ]);

  y = drawSubHeading(doc, y, 'Option C — Full Live ISP Stack (Ubuntu 22.04 / 24.04 LTS)');
  y = drawCodeBlock(doc, y, 'Installs OptiRoute + FreeRADIUS + MariaDB + MediaMTX + GenieACS + Asterisk', [
    'sudo bash ubuntu-isp-stack.sh noc.yourisp.com.np 10.0.0.0/8',
    '# Argument 1: Your ISP domain or IP address',
    '# Argument 2: Your trusted private LAN CIDR for firewall rules',
  ]);

  y = drawSubHeading(doc, y, 'Handy PM2 Management Commands (After Option B)');
  y = drawTable(
    doc,
    y,
    ['Command', 'What It Does'],
    [66, CONTENT_W - 66],
    [
      ['pm2 status', 'Check if optiroute-console is online and healthy'],
      ['pm2 logs optiroute-console', 'View live server logs and startup messages'],
      ['pm2 restart optiroute-console', 'Restart after changing any setting inside .env'],
      ['curl http://127.0.0.1:3000/api/admin-auth/status', 'Confirm backend API responds cleanly'],
    ],
    COLORS.slate900,
    7.6
  );

  y = drawCallout(
    doc,
    y,
    'Firewall Ports for Full Live ISP Stack (UFW)',
    'Only open what you actually use: 80/443 (Web/HTTPS), 1812-1813/udp (RADIUS Auth/Acct), 3799/udp (CoA), 7547/tcp (TR-069 CWMP), 8888/tcp (MediaMTX HLS), and 5060/udp (SIP). Keep port 3000 behind Nginx or LAN-only.',
    COLORS.blue50,
    COLORS.blue700,
    COLORS.blue700
  );

  // =====================================================================
  // PAGE 3 — WINDOWS INSTALL GUIDE
  // =====================================================================
  doc.addPage();
  y = 22;
  y = drawSectionTitle(doc, y, 'STEP 2', 'Windows 10 / 11 / Server Install Guide (Localhost)', COLORS.blue700);
  y = drawParagraph(
    doc,
    y,
    'Running OptiRoute Console comfortably on Windows takes less than 5 minutes. You do not need Linux or complex tools for localhost usage.'
  );

  y = drawSubHeading(doc, y, 'Option A — Easiest Double-Click Launcher (Recommended)');
  y = drawStepList(
    doc,
    y,
    [
      {
        title: 'Install Node.js 22 LTS',
        detail: 'Download the Windows Installer (.msi) from https://nodejs.org/ and complete setup with default checkboxes.',
      },
      {
        title: 'Open the OptiRoute Project Folder',
        detail: 'Locate windows-start-xampp.bat inside the extracted project folder.',
      },
      {
        title: 'Double-Click windows-start-xampp.bat',
        detail: 'On first run it automatically creates .env from .env.example, runs npm install, builds the app, and starts on http://127.0.0.1:3000.',
      },
      {
        title: 'Set Your Admin Login Inside .env',
        detail: 'Open .env in Notepad, set ADMIN_USERNAME and ADMIN_PASSWORD, save, close the terminal window, and double-click the launcher again.',
      },
      {
        title: 'Keep the Black Terminal Window Open',
        detail: 'Closing that window stops the local server. Minimize it to your taskbar while working comfortably.',
      },
    ],
    COLORS.blue700
  );

  y += 1;
  y = drawSubHeading(doc, y, 'Option B — Manual PowerShell / CMD Mode (Dev / Testing)');
  y = drawCodeBlock(doc, y, 'Windows PowerShell or Command Prompt (inside project folder)', [
    'node -v                     # Verify Node.js v22.x is installed',
    'copy .env.example .env      # Create your local settings file',
    'notepad .env                # Set ADMIN_USERNAME & ADMIN_PASSWORD',
    'npm install                 # Install required packages once',
    'npm run dev                 # Starts server on http://localhost:3000',
  ]);

  y = drawSubHeading(doc, y, 'Access From Other Office PCs / Phones on Same Wi-Fi');
  y = drawTable(
    doc,
    y,
    ['Step', 'Action'],
    [22, CONTENT_W - 22],
    [
      ['1', 'Run ipconfig in CMD and note your IPv4 Address (example: 192.168.1.50).'],
      ['2', 'On Windows Defender Firewall, allow inbound TCP Port 3000 (Private Network only).'],
      ['3', 'From any office phone or laptop on the same Wi-Fi, open http://192.168.1.50:3000/?portal=hub'],
      ['4', 'For live CCTV/FTP LAN port checks from this PC, set ALLOW_PRIVATE_LAN_PROBES=true inside .env.'],
    ],
    COLORS.slate900,
    7.6
  );

  y = drawCallout(
    doc,
    y,
    'Useful Localhost URLs to Bookmark',
    'Main Console:  http://localhost:3000\nAll Portals Hub:  http://localhost:3000/?portal=hub\nClient App / APK View:  http://localhost:3000/?portal=client\nPDF Blueprint & Manual:  Inside Console -> PDF Blueprint & Diagrams',
    COLORS.emerald50,
    COLORS.emerald700,
    COLORS.emerald700
  );

  // =====================================================================
  // PAGE 4 — .ENV CONFIGURATION REFERENCE
  // =====================================================================
  doc.addPage();
  y = 22;
  y = drawSectionTitle(doc, y, 'STEP 3', 'Complete .env Configuration Reference', COLORS.emerald700);
  y = drawParagraph(
    doc,
    y,
    'Every secret key and server integration is stored safely inside .env on the server (never inside browser code). Restart the server after editing .env so new values take effect.'
  );

  y = drawTable(
    doc,
    y,
    ['Variable Name', 'Required?', 'Purpose & Safe Recommended Value'],
    [58, 22, CONTENT_W - 80],
    [
      ['ADMIN_USERNAME', 'Recommended', 'Super Admin login username (overrides first-run setup form).'],
      ['ADMIN_PASSWORD', 'Recommended', 'Strong unique password for Super Admin sign-in.'],
      ['TRUST_PROXY', 'Production', 'true behind Nginx or Cloud Run; false for direct localhost.'],
      ['ALLOW_PRIVATE_LAN_PROBES', 'LAN Only', 'true on private office/ISP server to test 10.x/192.168.x CCTV & FTP ports; MUST stay false on public cloud.'],
      ['RADIUS_HOST', 'If RADIUS', 'IP/host of your FreeRADIUS server (e.g. 127.0.0.1).'],
      ['RADIUS_AUTH_PORT / ACCT', 'If RADIUS', 'Defaults: 1812 (auth) and 1813 (accounting).'],
      ['RADIUS_DB_HOST / PORT', 'If RADIUS', 'MariaDB/MySQL server holding radcheck/radacct tables (port 3306).'],
      ['RADIUS_DB_NAME/USER/PASS', 'If RADIUS', 'Database name (radius) and dedicated DB account credentials.'],
      ['MEDIAMTX_API_URL', 'If CCTV', 'MediaMTX REST API endpoint for live RTSP-to-HLS streams.'],
      ['MEDIAMTX_HLS_URL', 'If CCTV', 'Base HLS playback URL shown in browser Watch Live player.'],
      ['GENIEACS_NBI_URL', 'If TR-069', 'GenieACS Northbound API URL (e.g. http://127.0.0.1:7557).'],
      ['SMS_API_PROVIDER / URL / KEY', 'Optional', 'Custom HTTPS SMS gateway or Twilio (TWILIO_ACCOUNT_SID/TOKEN/FROM).'],
      ['WHATSAPP_API_URL / TOKEN', 'Optional', 'WhatsApp Business Cloud API endpoint + access token + phone ID.'],
      ['ESEWA_MODE / PRODUCT / SECRET', 'Optional', 'eSewa ePay v2: sandbox for testing, live for real billing.'],
      ['KHALTI_MODE / SECRET_KEY', 'Optional', 'Khalti ePayment v2 merchant secret key.'],
      ['FONEPAY_MODE / CODE / SECRET', 'Optional', 'Fonepay Merchant QR & online payment credentials.'],
      ['IMEPAY_* / CONNECTIPS_*', 'Optional', 'IME Pay & ConnectIPS merchant credentials for Nepal ISP billing.'],
      ['GEMINI_API_KEY', 'Optional', 'Server-side AI key only if you enable voice/smart command features.'],
    ],
    COLORS.slate900,
    7.1
  );

  y = drawCallout(
    doc,
    y,
    'First-Time Security Setup Checklist',
    '1) Set strong ADMIN_USERNAME & ADMIN_PASSWORD inside .env (or complete first-run setup).   2) Enable TOTP 2FA inside Admin Panel and store recovery keys offline.   3) Create separate Operator accounts for Billing, NOC, Field Tech, and Resellers instead of sharing Super Admin login.   4) Never commit .env to Git.',
    COLORS.rose50,
    COLORS.rose700,
    COLORS.rose700
  );

  y = drawSubHeading(doc, y, 'Example Minimal .env for Comfortable Localhost Start');
  y = drawCodeBlock(doc, y, '.env (Starter Example — Replace values with your own)', [
    'ADMIN_USERNAME=your_admin_name',
    'ADMIN_PASSWORD=Use_A_Strong_Unique_Password_Here!',
    'TRUST_PROXY=false',
    'ALLOW_PRIVATE_LAN_PROBES=false',
    '',
    '# Turn on later only when connecting local Ubuntu ISP stack:',
    '# RADIUS_HOST=127.0.0.1',
    '# GENIEACS_NBI_URL=http://127.0.0.1:7557',
    '# MEDIAMTX_HLS_URL=http://127.0.0.1:8888',
  ]);

  // =====================================================================
  // PAGE 5 — CONNECTED PORTALS, LOGIN BRANDING & PRIVILEGES
  // =====================================================================
  doc.addPage();
  y = 22;
  y = drawSectionTitle(doc, y, 'STEP 4', 'Connected Portals, Login Branding & Privileges', COLORS.amber600);
  y = drawParagraph(
    doc,
    y,
    'Every ISP department has its own dedicated URL connected inside one platform. Each portal login page can be branded separately (logo, background image, colors, light/dark mode, and layout).'
  );

  y = drawTable(
    doc,
    y,
    ['Portal URL Query', 'Department / Role', 'Best Used For'],
    [40, 42, CONTENT_W - 82],
    [
      ['/?portal=hub', 'Connected Portals Hub', 'Directory landing page linking all portals together'],
      ['/?portal=admin', 'Admin & Core Console', 'Full system administration, config, security & backup'],
      ['/?portal=client', 'Client Self-Care / APK', 'Subscribers: ONU power, TR-069, invoices, renewal & PWA'],
      ['/?portal=billing', 'Billing & Collections', 'Invoices, eSewa/Khalti/Fonepay, expiry & payment receipts'],
      ['/?portal=noc', 'NOC & Network Ops', 'OLT/ONT, Switch, BNG, VLANs, IPAM, monitoring & CLI'],
      ['/?portal=field', 'Field Tech Desk', 'Tickets, splices, installations, ONT optical checks'],
      ['/?portal=reseller', 'Reseller / Branch Portal', 'Branch accounts, PPPoE NAS, sub-reseller balances'],
      ['/?portal=tr069', 'TR-069 / ACS Console', 'CPE Wi-Fi password, firmware, reboot & remote diagnostics'],
      ['/?portal=iptv', 'IPTV Broadcast Portal', 'Channel lineups, packages, set-top box & stream status'],
      ['/?portal=cctv', 'CCTV & FTP Security', 'Cameras, MediaMTX live streams & FTP/SFTP storage'],
      ['/?portal=hr', 'HR & Staff Workspace', 'Employees, attendance, branch chat & internal alerts'],
    ],
    COLORS.slate900,
    7.2
  );

  y = drawSubHeading(doc, y, 'How to Customize Each Login Page (Zero Code Needed)');
  y = drawStepList(
    doc,
    y,
    [
      {
        title: 'Open Portals & Login Branding',
        detail: 'Sign in as Super Admin and select "Portals & Login Branding" from the sidebar menu (or open /?portal=hub).',
      },
      {
        title: 'Pick a Portal & Edit Visual Style',
        detail: 'Choose theme preset (Warm Amber, Emerald Desk, Field Blue, Royal Indigo, Midnight NOC, Broadcast Gold), custom hex colors, light/dark surface, and layout (minimal / centered-card / split).',
      },
      {
        title: 'Add Logo, Background & Links',
        detail: 'Paste your HTTPS logo URL, optional background image, headline, subtitle, and support contact. Click Save (or Apply Theme to All). Changes sync to Firestore and server.',
      },
    ],
    COLORS.amber600
  );

  y += 1;
  y = drawSubHeading(doc, y, 'How to Control View / Add / Edit / Delete Privileges');
  y = drawParagraph(
    doc,
    y,
    'Open Admin Panel -> Privileges. You have full optional control over all 23 ISP modules — both globally By Role and individually By User override.'
  );
  y = drawTable(
    doc,
    y,
    ['Control', 'How It Works'],
    [40, CONTENT_W - 40],
    [
      ['V / A / E / D Toggles', 'Independently enable or disable View, Add, Edit, and Delete on each of the 23 modules.'],
      ['Auto-Dependency Safety', 'Enabling Add/Edit/Delete automatically turns View ON. Turning View OFF clears Add/Edit/Delete.'],
      ['Row Quick Buttons', 'Click All (full access), No Del (safe editing), View (read-only), or Off (completely hidden).'],
      ['View = Off Behavior', 'Module disappears from sidebar; opening directly shows only the "Access Restricted" screen.'],
      ['Role & User Precedence', 'Per-user overrides take priority over Role defaults. Super Admin cannot lock out admin.view/edit.'],
    ],
    COLORS.slate800,
    7.4
  );

  // =====================================================================
  // PAGE 6 — GO-LIVE CHECKLIST, APK BUILD & TROUBLESHOOTING
  // =====================================================================
  doc.addPage();
  y = 22;
  y = drawSectionTitle(doc, y, 'STEP 5', 'Go-Live Daily Operations & Troubleshooting', COLORS.slate900);

  y = drawSubHeading(doc, y, 'Live ISP Provisioning Sequence (Recommended Order)');
  y = drawStepList(
    doc,
    y,
    [
      {
        title: 'Management VLAN & Admin Security',
        detail: 'Verify SSH/CLI access to OLT/Switch/BNG, set unique operator logins, and turn on 2FA.',
      },
      {
        title: 'Service VLANs & Uplink Trunks',
        detail: 'Configure standard VLANs: PPPoE (100), IPoE (200), IPTV (300), VoIP (400), CCTV (500).',
      },
      {
        title: 'DBA Profiles, ONT Auth & Optical Power',
        detail: 'Create speed profiles, authorize ONT serials, map service-ports, and confirm Rx power is -8 to -22 dBm.',
      },
      {
        title: 'FreeRADIUS, TR-069 & Billing Gateways',
        detail: 'Link RADIUS/MariaDB, GenieACS NBI, SMS/WhatsApp, and Nepal payment keys inside .env and restart.',
      },
      {
        title: 'Save Config & Schedule Backups',
        detail: 'Always save device running-config to flash (save / write memory / commit) and export regular backups.',
      },
    ],
    COLORS.emerald700
  );

  y = drawSubHeading(doc, y, 'Build Client Android APK (Optional — Ubuntu / WSL2)');
  y = drawCodeBlock(doc, y, 'Requires Node.js 22, Java 17+, and Android SDK', [
    'bash android-apk/build-apk.sh https://portal.yourisp.com.np',
    '# Output APK: android/app/build/outputs/apk/debug/app-debug.apk',
  ]);

  y = drawSubHeading(doc, y, 'Quick Troubleshooting Table');
  y = drawTable(
    doc,
    y,
    ['Problem', 'Most Likely Cause', 'Fastest Fix'],
    [38, 48, CONTENT_W - 86],
    [
      ['Port 3000 already in use', 'Another app or old terminal running', 'Close old terminal, or stop old PM2/Node process and restart.'],
      ['HTTP 401 Unauthorized', 'Not signed in or expired session', 'Sign in again via Admin/Operator login; check bearer token.'],
      ['LAN CCTV/FTP probe blocked', 'Private IP guard active (cloud safe)', 'On private office server only, set ALLOW_PRIVATE_LAN_PROBES=true.'],
      ['RTSP stream blank in browser', 'Browsers cannot play raw RTSP', 'Use MediaMTX to convert RTSP to HLS (.m3u8) or open in VLC.'],
      ['Payment stuck in sandbox', 'Missing live merchant credentials', 'Add live eSewa/Khalti/Fonepay keys inside .env and restart.'],
      ['Access Restricted screen', 'Role lacks View permission', 'Super Admin enables View in Admin Panel -> Privileges.'],
      ['Optical Rx < -27 dBm / LOS', 'Fiber cut, bend, or dirty connector', 'Clean SC/APC connector, check splice tray, test with OTDR/VFL.'],
    ],
    COLORS.slate900,
    7.2
  );

  y = drawSubHeading(doc, y, 'GPON / EPON Optical Rx Power Quick Reference');
  y = drawTable(
    doc,
    y,
    ['Rx Signal Level', 'Status', 'Action Needed'],
    [42, 34, CONTENT_W - 76],
    [
      ['Stronger than -8 dBm', 'Too High', 'Add an optical attenuator to protect the ONT laser receiver.'],
      ['-8 dBm to -22 dBm', 'Healthy (Ideal)', 'No action needed — optimal signal range for stable service.'],
      ['-23 dBm to -26 dBm', 'Marginal / Weak', 'Inspect patch cord bending, splitter ratio, and dirty connectors.'],
      ['Below -27 dBm or LOS', 'Critical / Cut', 'Dispatch field team with VFL / OTDR to locate fiber loss or break.'],
    ],
    COLORS.slate800,
    7.3
  );

  y = drawCallout(
    doc,
    y,
    'Need the Bilingual (Nepali + English) Diagram Edition?',
    'Inside OptiRoute Console, open "PDF Blueprint & Diagrams" and click "Save as PDF / Print PDF" for full system architecture diagrams, 10-vendor CLI cheat sheets, and Nepali+English printed pages.',
    COLORS.slate100,
    COLORS.slate700,
    COLORS.slate900
  );

  // Stamp headers and footers on every page
  const pageTitles = [
    'Cover & Overview',
    'Ubuntu Install Guide',
    'Windows Localhost Guide',
    '.env Configuration Reference',
    'Portals, Branding & Privileges',
    'Go-Live & Troubleshooting',
  ];
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    addHeaderFooter(doc, pageTitles[p - 1], p, totalPages);
  }

  return doc;
}

export function downloadLiveGuidePdf(): void {
  const doc = buildLiveGuidePdfDoc();
  doc.save(LIVE_GUIDE_FILENAME);
}
