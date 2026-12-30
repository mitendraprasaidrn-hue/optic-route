import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code2,
  Container,
  CreditCard,
  FileText,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Lock,
  MessageSquare,
  Mic,
  Network,
  Package,
  PhoneCall,
  Radio,
  Rocket,
  Router,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  Terminal,
  Ticket,
  Tv,
  UserCheck,
  Users,
  Video,
  Wifi,
} from 'lucide-react';
import { UbuntuStepByStepGuide } from './UbuntuStepByStepGuide';

interface HelpModuleDoc {
  id: string;
  tabId: string;
  sector: string;
  title: string;
  icon: typeof Server;
  summary: string;
  howItWorks: string[];
  keyFunctions: string[];
  tips: string;
}

interface HelpFaq {
  q: string;
  a: string;
  category: string;
}

const HELP_MODULES: HelpModuleDoc[] = [
  {
    id: 'dashboard',
    tabId: 'dashboard',
    sector: 'Executive & Launch',
    title: 'All-in-One Executive Dashboard',
    icon: LayoutDashboard,
    summary: 'Central NOC and business command view combining live KPIs, AD/BS revenue charts, online PPPoE ratio, IPTV status, launch readiness, and priority alerts.',
    howItWorks: [
      'Reads live state from Subscribers, Resellers/NAS, Tickets, Inventory, Employees, Monitoring, IPTV, and Launch Hub.',
      'Displays today’s Nepali Bikram Sambat (BS) and Gregorian (AD) date alongside the Nepal Fiscal Year.',
      'Highlights overdue renewals, critical outage tickets, and low optical signals in the Priority Attention Feed.',
    ],
    keyFunctions: [
      '6 live executive KPI cards across subscribers, MRR, tickets, and network health',
      '6-month BS/AD revenue bar chart & online/offline PPPoE donut breakdown',
      '12-card sector bento grid to jump directly into any ISP module',
    ],
    tips: 'Open this dashboard first each morning to catch expiring subscribers and optical faults before customers call support.',
  },
  {
    id: 'isp-launch',
    tabId: 'isp-launch',
    sector: 'Executive & Launch',
    title: 'ISP Launch Hub & Capacity Planner',
    icon: Rocket,
    summary: 'Step-by-step launch readiness checklist, FAT/ODF fiber port feasibility & lead pipeline, and BGP/upstream bandwidth capacity planner.',
    howItWorks: [
      'Track licensing, peering, power backup, core routing, and billing readiness across launch stages.',
      'Log FAT/ODF splitter box locations with free vs. used ports to confirm feasibility before promising new installations.',
      'Plan upstream transit/IXP commit Mbps against peak utilization.',
    ],
    keyFunctions: [
      'Interactive readiness checklist with completion percentage ring',
      'FAT/ODF coverage feasibility tracker & customer lead pipeline',
      'BGP/upstream capacity table with vendor CLI push hooks',
    ],
    tips: 'Use the feasibility table with field sales so you never oversell a full 1:8 or 1:16 splitter box.',
  },
  {
    id: 'subscribers',
    tabId: 'subscribers',
    sector: 'Subscribers & Billing',
    title: 'Subscribers, Billing & Nepal Payments',
    icon: Users,
    summary: 'Full PPPoE/IPoE customer lifecycle management with NPR billing, TSC/VAT tax math, AD/BS expiry dates, online/offline status, and Nepal payment gateways.',
    howItWorks: [
      'Create or edit subscribers, assign service plans, branch/reseller owners, VLANs, and ONU serial numbers.',
      'Track online vs. offline PPPoE sessions, expiring bills, and renewal history with automatic AD/BS Nepali date conversion.',
      'Connect eSewa ePay v2, Khalti ePayment v2, Fonepay, IME Pay, and ConnectIPS with server-side HMAC signing and verification.',
    ],
    keyFunctions: [
      'One-click recharge/renewal with Nepal TSC + VAT breakdown',
      'Server-verified eSewa, Khalti & Fonepay checkout signing & lookup',
      'CSV export, invoice numbering, and PPPoE disconnect/reconnect tracking',
    ],
    tips: 'Payment merchant secrets belong strictly in server .env / Settings → Secrets — never enter private secret keys into browser code.',
  },
  {
    id: 'client-portal',
    tabId: 'client-portal',
    sector: 'Subscribers & Billing',
    title: 'Client PPPoE Self-Care Portal',
    icon: Wifi,
    summary: 'Dedicated customer-facing portal where subscribers view plan status, renew online, and update their 2.4 GHz / 5 GHz Wi-Fi SSID and password.',
    howItWorks: [
      'Access via the sidebar tab or append ?portal=client to the console URL.',
      'Customers sign in using their PPPoE username and password.',
      'Generates ready-to-apply ONT/TR-069 Wi-Fi provisioning commands for support teams.',
    ],
    keyFunctions: [
      'Account balance, expiry date (AD/BS), and active package overview',
      'Wi-Fi 2.4 GHz & 5 GHz SSID/password change workflow with strength check',
      'Customer renewal status and basic troubleshooting prompts',
    ],
    tips: 'Share the ?portal=client link for self-service demos without exposing admin navigation.',
  },
  {
    id: 'resellers',
    tabId: 'resellers',
    sector: 'Subscribers & Billing',
    title: 'Branch, Reseller Wallet & Role Privileges',
    icon: Building2,
    summary: 'Multi-branch reseller management with prepaid wallet ledger, credit limits, FreeRADIUS server settings, and fine-grained privilege assignments.',
    howItWorks: [
      'Create regional branches or sub-resellers with dedicated contact details and currency/wallet balances.',
      'Record wallet top-ups, debits, and commission settlements inside the immutable ledger.',
      'Assign granular role privileges across Admin, Engineer, Field Technician, and Viewer accounts.',
    ],
    keyFunctions: [
      'Branch wallet balance & transaction ledger',
      'Central FreeRADIUS server configuration & shared client mapping',
      'Per-user privilege matrix synced with RBAC policies',
    ],
    tips: 'Top up reseller wallets with reference IDs (bank deposit / ConnectIPS) for clean end-of-month audits.',
  },
  {
    id: 'pppoe-nas',
    tabId: 'pppoe-nas',
    sector: 'Access, Core & IPTV',
    title: 'Dual-Stack PPPoE & IPoE Server (NAS)',
    icon: Router,
    summary: 'Configure MikroTik, Huawei, Juniper, and Cisco BNG/NAS nodes in PPPoE, IPoE (DHCP Option 82), or Dual-Stack mode with instant CLI script generation.',
    howItWorks: [
      'Add each NAS router with loopback/IP, vendor OS, auth/acct/CoA ports (1812/1813/3799), and server mode.',
      'Toggle between PPPoE pools and IPoE DHCP Option 82 / MAC-auth subnet & relay settings.',
      'Generate copy-ready vendor CLI scripts for PPPoE Server, IPoE Server, and FreeRADIUS clients.conf.',
    ],
    keyFunctions: [
      'Dual-Stack (PPPoE + IPoE) mode per NAS entry',
      'Automatic CLI generator for MikroTik RouterOS, Huawei VRP, Juniper JunOS & Cisco IOS',
      'Session-only secret handling (router passwords & RADIUS secrets are NOT saved to browser storage)',
    ],
    tips: 'Re-enter NAS router passwords only when exporting scripts — for security they clear automatically on browser refresh.',
  },
  {
    id: 'network-pipeline',
    tabId: 'network-pipeline',
    sector: 'Access, Core & IPTV',
    title: 'Internet Data Pipeline (7-Hop Flow)',
    icon: Network,
    summary: 'Interactive visual trace from Upstream/IXP through Core Border/FW, BNG PPPoE/IPoE + CGNAT, Aggregation Switch, OLT, ODF/Splitter/FAT to Customer ONT/STB.',
    howItWorks: [
      'Click any of the 7 hops to inspect active devices, protocols, VLANs, and live counts from your inventory.',
      'Toggle traffic planes (Control, Data, IPTV Multicast, Management) to isolate how packets travel.',
      'Run the built-in GPON optical loss budget calculator across fiber distance, splices, connectors, and splitters.',
    ],
    keyFunctions: [
      'End-to-end interactive ISP topology flow map',
      'Plane filtering (PPPoE/IPoE, NAT, IPTV, SNMP/OMCI)',
      'Instant dBm optical budget estimator',
    ],
    tips: 'Use this screen during onboarding to train new NOC engineers on how subscriber traffic exits to IXP/upstream.',
  },
  {
    id: 'iptv',
    tabId: 'iptv',
    sector: 'Access, Core & IPTV',
    title: 'IPTV ISP Platform & STB Provisioning',
    icon: Tv,
    summary: 'Manage multicast/unicast channel lineups, DRM/VLAN tags, NPR bouquet packages, customer Android/IPTV STBs by MAC, and IGMP/MVLAN router CLI scripts.',
    howItWorks: [
      'Register live channels with multicast group IP, UDP port, bitrate, and VLAN ID (e.g., MVLAN 300).',
      'Bundle channels into NPR packages (Basic, HD, Sports, Premium) and link them to subscriber STBs.',
      'Generate vendor-ready IGMP snooping / Multicast VLAN CLI commands for OLTs and switches.',
    ],
    keyFunctions: [
      'Channel lineup & multicast IP directory',
      'STB MAC address activation, suspension & package switching',
      'MikroTik, Huawei, Juniper & Cisco IGMP/MVLAN script export',
    ],
    tips: 'Keep IPTV on a dedicated VLAN (such as VLAN 300) isolated from PPPoE Internet VLANs to avoid multicast flooding.',
  },
  {
    id: 'tr069-acs',
    tabId: 'tr069-acs',
    sector: 'Access, Core & IPTV',
    title: 'TR-069 / ACS Device Server',
    icon: Sliders,
    summary: 'Configure GenieACS / OpenACS / FreeCWMP servers, track ONT/CPE fleets, queue remote Wi-Fi or reboot tasks, and export CWMP XML, NBI API & OLT CLI.',
    howItWorks: [
      'Set your ACS Inform URL, NBI API endpoint, STUN server, and Management VLAN (e.g., VLAN 400).',
      'Select any CPE/ONT row to queue Wi-Fi push or reboot actions and generate vendor-specific OLT enable commands.',
    ],
    keyFunctions: [
      'Multi-vendor ONT fleet & optical signal watch',
      'CWMP SOAP XML, GenieACS NBI cURL & Docker stack export',
      'Session-only ACS and Connection Request passwords (never saved to browser storage)',
    ],
    tips: 'Keep GenieACS NBI API port 7557 bound strictly to localhost or a private management VLAN.',
  },
  {
    id: 'ip-phone-branch',
    tabId: 'ip-phone-branch',
    sector: 'Access, Core & IPTV',
    title: 'IP Phone Server & Branch PBX',
    icon: PhoneCall,
    summary: 'Interconnect regional offices via WireGuard/IPsec SIP trunks, assign employee IP phone extensions, click-to-dial via sip:, and export Asterisk/MikroTik QoS configs.',
    howItWorks: [
      'Set your FreePBX / Asterisk / Grandstream UCM IP, SIP domain, transport, and Voice VLAN.',
      'Map each branch dial prefix (e.g., 1XX HQ, 2XX Pokhara) over private VPN trunks.',
      'Export ready-to-paste pjsip.conf, extensions.conf, Grandstream XML auto-provisioning, and MikroTik SIP ALG disable + QoS rules.',
    ],
    keyFunctions: [
      'Branch-to-branch SIP/IAX2 trunk matrix',
      'Employee IP desk phone & softphone extension directory',
      'Session-only SIP secrets with zero browser password persistence',
    ],
    tips: 'Always disable SIP ALG on MikroTik routers and prioritize UDP 5060/RTP ports on a dedicated Voice VLAN.',
  },
  {
    id: 'employee-chat',
    tabId: 'employee-chat',
    sector: 'Comms, AI & API',
    title: 'Employee & Branch Live Chat',
    icon: MessageSquare,
    summary: 'Real-time authenticated server chat for HQ NOC, field teams, branch connections, TR-069/VoIP escalation, and direct staff conversations.',
    howItWorks: [
      'Messages broadcast instantly over an authenticated server event stream (/api/chat/stream) using HTTP headers — never tokens in URLs.',
      'Tag any message with a Ticket #, ONU Serial, or IP Phone extension for faster fault handovers.',
    ],
    keyFunctions: [
      'Live online presence list & instant message sync',
      'Operations, branch & direct employee channels',
      'Duplicate-safe message delivery across reconnections',
    ],
    tips: 'Use #incidents for fiber cuts and tag the affected ONU serial or ticket ID so field teams can act immediately.',
  },
  {
    id: 'cctv-ftp',
    tabId: 'cctv-ftp',
    sector: 'NOC, Field & HR',
    title: 'CCTV Camera Fleet, FTP Server & Watch Live',
    icon: Video,
    summary: 'Supports 16+ IP camera brands (Hikvision, Dahua, Uniview, CP Plus, Axis, Reolink, TP-Link, Ezviz, Imou, Bosch, Generic ONVIF) with SFTP/FTP storage and Watch Live.',
    howItWorks: [
      'Select a camera brand preset to auto-fill exact RTSP Main/Sub stream paths and ONVIF ports.',
      'Configure your encrypted SFTP/FTPS/FTP recording server, retention days, and isolated CCTV VLAN.',
      'Click Watch Live on any camera to play an HTTP/S browser stream or copy the RTSP URL / MediaMTX gateway config.',
    ],
    keyFunctions: [
      '16+ camera brand presets & ONVIF endpoint generator',
      'Watch Live modal with Sub/Main stream switching',
      'Session-only camera & FTP passwords with zero browser storage persistence',
    ],
    tips: 'Keep cameras isolated on a dedicated VLAN (e.g., VLAN 500) with outbound WAN blocked so only local storage and NOC viewing can reach them.',
  },
  {
    id: 'ipam',
    tabId: 'ipam',
    sector: 'Access, Core & IPTV',
    title: 'IPAM & CGNAT Planner',
    icon: Layers,
    summary: 'Plan public IPv4 blocks, RFC 6598 CGNAT ranges (100.64.0.0/10), management subnets, and deterministic NAT port-block allocations.',
    howItWorks: [
      'Allocate public IP blocks to BNG/NAT pools and calculate subscriber-per-IP ratios.',
      'Keep private management VLANs cleanly separated from customer CGNAT pools.',
    ],
    keyFunctions: [
      'Public / CGNAT subnet planning & ratio math',
      'NAT port-range calculation for compliance logging',
    ],
    tips: 'Record port-block size per subscriber (e.g., 1024 or 2048 ports) to meet ISP abuse/lawful logging requirements.',
  },
  {
    id: 'monitoring',
    tabId: 'monitoring',
    sector: 'NOC, Field & HR',
    title: 'Link, Ping & Optical Monitor',
    icon: Radio,
    summary: 'Track backbone links, ping latency, packet loss, and GPON/EPON Tx/Rx optical power thresholds with health logs.',
    howItWorks: [
      'Register core uplinks, OLT PON trunks, and POP links with warning/critical thresholds.',
      'Log optical readings (optimal -15 to -24 dBm, warn below -25 dBm, critical below -27 dBm).',
    ],
    keyFunctions: [
      'Latency & packet loss tracking history',
      'Optical power Rx/Tx trend logs & alert status',
    ],
    tips: 'Any ONU reading worse than -27 dBm usually indicates a bent patch cord, dirty SC/APC connector, or bad splice.',
  },
  {
    id: 'tools',
    tabId: 'tools',
    sector: 'NOC, Field & HR',
    title: 'Optical & ISP Calculators',
    icon: Calculator,
    summary: 'Quick engineering utilities for fiber loss budgets, splitter attenuation, subnet CIDR math, and bandwidth contention planning.',
    howItWorks: [
      'Enter fiber km, connector count, fusion splices, and splitter ratio (1:8 / 1:16 / 1:32 / 1:64) to get expected Rx dBm.',
    ],
    keyFunctions: [
      'GPON / EPON optical link budget estimator',
      'CIDR subnet & host calculator',
    ],
    tips: 'Always leave at least 2–3 dB safety margin for future fiber repairs and temperature aging.',
  },
  {
    id: 'tickets',
    tabId: 'tickets',
    sector: 'NOC, Field & HR',
    title: 'Fault Tickets & Incident Log',
    icon: Ticket,
    summary: 'Log fiber cuts, LOS alarms, power outages, and billing complaints with severity levels, assignee tracking, and resolution status.',
    howItWorks: [
      'Create incidents linked to specific subscribers, zones, or OLT/POP devices.',
      'Move tickets through Open → In Progress → Resolved while keeping notes for shift handovers.',
    ],
    keyFunctions: [
      'Severity-tagged incident queue (Critical / High / Medium / Low)',
      'Integration with Executive Dashboard priority feed',
    ],
    tips: 'Mark backbone fiber cuts as Critical so they immediately surface in the dashboard attention panel.',
  },
  {
    id: 'inventory',
    tabId: 'inventory',
    sector: 'NOC, Field & HR',
    title: 'Hardware & CPE Inventory',
    icon: Package,
    summary: 'Manage stock levels for ONTs, dual-band routers, Android STBs, SFP/SFP+ transceivers, fiber drums, splitters, and splice closures.',
    howItWorks: [
      'Record serial numbers/MACs, purchase cost, warehouse vs. deployed status, and low-stock reorder alerts.',
    ],
    keyFunctions: [
      'Serial/stock tracking across warehouse & field teams',
      'Valuation & reorder point indicators',
    ],
    tips: 'Track SFP optical transceivers (C+/C++) separately from standard fiber patch cords to avoid rollout delays.',
  },
  {
    id: 'employees',
    tabId: 'employees',
    sector: 'NOC, Field & HR',
    title: 'Employees & Nepal Payroll',
    icon: UserCheck,
    summary: 'Staff directory for NOC engineers, linemen, splicers, and sales with built-in Nepal salary calculator (SSF/PF, CIT, TDS slabs, Net Pay in NPR).',
    howItWorks: [
      'Add employee role, basic salary, allowances, marital status, and SSF/PF enrollment.',
      'Run monthly payroll calculations using progressive Nepal income tax brackets and export payslip records.',
    ],
    keyFunctions: [
      'Role & department directory',
      'Automated Nepal SSF, PF, CIT & TDS payroll math',
    ],
    tips: 'Double-check each employee’s fiscal year tax status (Single vs. Married) before locking the monthly payroll run.',
  },
  {
    id: 'notifications',
    tabId: 'notifications',
    sector: 'Comms, AI & API',
    title: 'SMS, WhatsApp & Email Hub',
    icon: MessageSquare,
    summary: 'Send outage notices, payment reminders, optical warnings, and welcome messages via Twilio/custom HTTPS SMS, WhatsApp Cloud API or wa.me links, and Gmail.',
    howItWorks: [
      'Select a recipient group (Subscriber, Branch, or Custom) and pick a variable template ({{subscriber}}, {{plan}}, {{amount}}, {{date}}).',
      'API dispatches route securely through the backend server using environment secrets.',
      'WhatsApp Web Click-to-Send (wa.me) works immediately even before API keys are configured.',
    ],
    keyFunctions: [
      'Live gateway readiness indicators (zero secrets sent to browser)',
      'Reusable templates & dispatch history log',
      'Client-side Gmail OAuth send with confirmation step',
    ],
    tips: 'Test new templates on a single staff phone number first before broadcasting outage alerts to a whole zone.',
  },
  {
    id: 'voice-ai',
    tabId: 'voice-ai',
    sector: 'Comms, AI & API',
    title: 'Voice AI Operations Assistant',
    icon: Mic,
    summary: 'Hands-free voice or text command center powered by a server-side AI route for instant navigation, vendor CLI scripts, fault diagnosis, and message drafts.',
    howItWorks: [
      'Speak or type a command such as "Generate MikroTik PPPoE VLAN 100 script" or "Open IPTV platform".',
      'Requests flow through /api/ai/voice-command with your signed-in session token; GEMINI_API_KEY stays strictly on the server.',
    ],
    keyFunctions: [
      'Direct tab navigation across all ISP & device screens',
      'Structured CLI scripts, SMS/WhatsApp drafts & ticket drafts',
    ],
    tips: 'Mention the target hardware brand (Huawei, ZTE, MikroTik, Juniper, Cisco) for exact vendor syntax.',
  },
  {
    id: 'api-reference',
    tabId: 'api-reference',
    sector: 'Comms, AI & API',
    title: 'API Reference & App Connection Blueprint',
    icon: Code2,
    summary: 'Verified documentation for live backend routes and future v1 blueprint endpoints with cURL, JavaScript, Python, Flutter snippets, and OpenAPI 3.0 export.',
    howItWorks: [
      'Filter endpoints tagged "Live Server Route" (active right now in server.ts) vs. "Future Blueprint" (ready-to-build contract).',
      'Switch language tabs to copy ready-to-run integration snippets with Bearer token headers.',
    ],
    keyFunctions: [
      'Accurate live routes for auth, notifications & Nepal payments',
      'One-click OpenAPI 3.0 JSON specification export',
    ],
    tips: 'Always send Authorization: Bearer <TOKEN> when calling protected POST routes from mobile apps or collectors.',
  },
  {
    id: 'docker-deploy',
    tabId: 'docker-deploy',
    sector: 'Comms, AI & API',
    title: 'Docker UI Dashboard & Deployment',
    icon: Container,
    summary: 'Live server health & security-header probes plus an interactive builder for docker-compose.yml, Dockerfile, nginx.optiroute.conf, and install.sh commands.',
    howItWorks: [
      'Automatically pings /api/admin-auth/status, /api/notifications/status, and /api/payments/nepal/status with latency and security header checks.',
      'Customize domain, port, memory limit, restart policy, Portainer CE Docker UI, Nginx proxy, and Uptime Kuma.',
      'Download ready-to-deploy configs with non-root container hardening and localhost-only Portainer binding.',
    ],
    keyFunctions: [
      'Real-time API & header health verification',
      'Hardened Docker Compose + Portainer CE UI generator',
      'One-command sudo bash install.sh --upgrade instructions',
    ],
    tips: 'Access Portainer CE securely via SSH tunnel (ssh -L 9443:127.0.0.1:9443 user@server) — never expose Docker sockets publicly.',
  },
  {
    id: 'backup',
    tabId: 'backup',
    sector: 'Comms, AI & API',
    title: 'Google Drive Backup & Sync',
    icon: Cloud,
    summary: 'Export full workspace configurations (devices, plans, templates, tickets) as JSON backups directly to your browser or connected Google Drive.',
    howItWorks: [
      'Use OAuth client-side sign-in to push dated JSON snapshots straight to Google Drive without storing server client secrets.',
    ],
    keyFunctions: [
      'Local JSON download & restore',
      'One-click Google Drive backup snapshot',
    ],
    tips: 'Export a backup snapshot before upgrading servers or resetting browser storage.',
  },
  {
    id: 'admin',
    tabId: 'admin',
    sector: 'System & Access',
    title: 'Admin Security, 2FA & RBAC',
    icon: ShieldCheck,
    summary: 'Manage Super Admin/Operator logins, salted scrypt password auth, TOTP 2FA authenticator codes, backup codes, recovery keys, and Cloud RBAC policies.',
    howItWorks: [
      'Local server accounts support TOTP 2FA (Google Authenticator / Authy) with 6 single-use backup codes and OR-XXXX recovery keys.',
      'When ADMIN_PASSWORD is set in .env, environment credentials always take precedence.',
      'Cloud sync uses verified Google Sign-In enforced by strict Firestore security rules.',
    ],
    keyFunctions: [
      'Operator creation, password resets & 2FA reset (Super Admin only)',
      'Role policy matrix (Super Admin, Engineer, Field Tech, Viewer)',
      'Append-only audit log for configuration changes',
    ],
    tips: 'Enable 2FA immediately on your Super Admin account and save your single-use recovery key offline.',
  },
];

const HELP_FAQS: HelpFaq[] = [
  {
    category: 'Local Server & Install',
    q: 'How do I start OptiRoute Console on my own local PC or Linux server?',
    a: 'Copy .env.example to .env (run chmod 600 .env), run npm install, then run npm run dev for local development on http://localhost:3000. On Ubuntu/Debian servers, run sudo bash install.sh yourdomain.com to install Node 22, PM2, Nginx, security headers, and health checks automatically.',
  },
  {
    category: 'Local Server & Install',
    q: 'How do I safely upgrade an existing server without losing my .env secrets?',
    a: 'Pull/upload the new project files and run sudo bash install.sh --upgrade yourdomain.com. Upgrade mode keeps your existing .env untouched, locks permissions to 600, rebuilds the production bundle, reloads PM2, updates Nginx, and runs a live health check.',
  },
  {
    category: 'Local Server & Install',
    q: 'Why do I have to sign in again when I restart the local Node server?',
    a: 'In-app created accounts and active Bearer tokens are held strictly in server memory (salted scrypt hashes only). Setting ADMIN_USERNAME and ADMIN_PASSWORD inside .env keeps your primary Super Admin account ready across every restart.',
  },
  {
    category: 'Docker UI',
    q: 'How does the Docker UI Dashboard work safely?',
    a: 'Inside OptiRoute Console, Docker UI Dashboard checks live API health, latency, and security headers and generates hardened Compose files. For full container start/stop/log control, enable the included Portainer CE profile bound strictly to 127.0.0.1:9443 and open it through an SSH tunnel or VPN so the host Docker socket is never exposed publicly.',
  },
  {
    category: 'Security & Privacy',
    q: 'Where are API keys, router passwords, and payment secrets stored?',
    a: 'All private API keys (Gemini, SMS, WhatsApp, eSewa, Khalti, Fonepay, IME Pay, ConnectIPS) live strictly in server-side process.env / .env and are never sent to the browser. Session tokens, 2FA challenges, backup codes, NAS router passwords, and RADIUS shared secrets stay only in active memory and are stripped from browser localStorage.',
  },
  {
    category: 'Security & Privacy',
    q: 'What happens if someone submits malformed JSON or hits an unknown /api/ route?',
    a: 'The hardened server returns clean JSON errors (HTTP 400 / 413 / 404) with zero HTML stack traces or filesystem paths. All protected endpoints verify either a server Bearer session or a verified Firebase ID token and return HTTP 401/403 when unauthenticated.',
  },
  {
    category: 'Payments & Billing',
    q: 'Why do eSewa, Khalti, and Fonepay show "Secrets Needed"?',
    a: 'Live and sandbox gateway keys are intentionally never hardcoded. Add ESEWA_PRODUCT_CODE / ESEWA_SECRET_KEY, KHALTI_SECRET_KEY, or FONEPAY_MERCHANT_CODE / FONEPAY_SECRET_KEY inside .env (or Settings → Secrets) and restart the server to activate live checkout signing and verification.',
  },
  {
    category: 'Device Configuration',
    q: 'What is the difference between PPPoE and IPoE in the NAS module?',
    a: 'PPPoE authenticates subscribers with a username and password over a PPP tunnel. IPoE authenticates automatically over DHCP Option 82 or MAC address without PPP overhead. Dual-Stack mode generates both CLI blocks for MikroTik, Huawei, Juniper, and Cisco routers.',
  },
];

interface IspHelpCenterProps {
  onNavigateTab: (tab: string) => void;
}

export function IspHelpCenter({ onNavigateTab }: IspHelpCenterProps) {
  const [search, setSearch] = useState('');
  const [sector, setSector] = useState('All');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [expandedId, setExpandedId] = useState<string | null>('dashboard');

  const sectors = useMemo(
    () => ['All', ...Array.from(new Set(HELP_MODULES.map((m) => m.sector)))],
    []
  );

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HELP_MODULES.filter((m) => {
      if (sector !== 'All' && m.sector !== sector) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.howItWorks.some((h) => h.toLowerCase().includes(q)) ||
        m.keyFunctions.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [search, sector]);

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return HELP_FAQS;
    return HELP_FAQS.filter(
      (f) =>
        f.q.toLowerCase().includes(q) ||
        f.a.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Dark Executive Hero */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 md:p-8 flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <HelpCircle className="w-3.5 h-3.5" />
            Complete Console Guide
          </div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            OptiRoute Help Center — How Everything Works
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Detailed walkthroughs of every menu, button, workflow, payment gateway, security safeguard, local server install, and Docker deployment tool — with one-click jumps to open any module.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any feature, button, or error..."
              className="w-full pl-9 pr-3 py-2.5 text-xs bg-white/10 border border-white/20 text-white placeholder:text-slate-400 rounded-md focus:outline-none focus:bg-white/15"
            />
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('blueprint-pdf')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-md whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF Blueprint
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('install-video')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            Install Video
          </button>
          <button
            type="button"
            onClick={() => {
              document.getElementById('ubuntu-step-by-step-guide')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-md whitespace-nowrap cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" />
            Ubuntu गाइड (नेपाली)
          </button>
        </div>
      </div>

      {/* Quick Start 4-Step Flow */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            step: '01',
            title: 'Secure Sign-In & 2FA',
            desc: 'Set up your Super Admin login, optional TOTP authenticator app, and save your recovery key.',
            icon: Lock,
            tab: 'admin',
          },
          {
            step: '02',
            title: 'Connect OLT, BNG & NAS',
            desc: 'Pick your vendor device and configure Dual-Stack PPPoE/IPoE, VLANs, ONTs, or IPTV MVLAN.',
            icon: Router,
            tab: 'pppoe-nas',
          },
          {
            step: '03',
            title: 'Add Subscribers & Billing',
            desc: 'Assign fiber plans, AD/BS expiry dates, Nepal TSC/VAT math, and eSewa/Khalti/Fonepay.',
            icon: CreditCard,
            tab: 'subscribers',
          },
          {
            step: '04',
            title: 'Monitor, Deploy & Upgrade',
            desc: 'Watch live health probes, security headers, Docker Compose stack, and install.sh upgrades.',
            icon: Container,
            tab: 'docker-deploy',
          },
        ].map((card) => (
          <button
            key={card.step}
            type="button"
            onClick={() => onNavigateTab(card.tab)}
            className="text-left bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-4 space-y-2 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-red-700">STEP {card.step}</span>
              <card.icon className="w-4 h-4 text-slate-400 group-hover:text-slate-900" />
            </div>
            <div className="text-sm font-semibold text-slate-900">{card.title}</div>
            <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 pt-1">
              Open module <ArrowRight className="w-3 h-3" />
            </div>
          </button>
        ))}
      </section>

      {/* Full Nepali Ubuntu Step-by-Step Guide */}
      <UbuntuStepByStepGuide onNavigateTab={onNavigateTab} />

      {/* Sector Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {sectors.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSector(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                sector === s
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="text-xs text-slate-500">
          Showing <strong className="text-slate-900">{filteredModules.length}</strong> modules
        </div>
      </div>

      {/* Module Function Guides */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredModules.map((mod) => {
          const isOpen = expandedId === mod.id || Boolean(search.trim());
          const Icon = mod.icon;
          return (
            <article
              key={mod.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setExpandedId(expandedId === mod.id ? null : mod.id)}
                className="w-full text-left p-5 flex items-start justify-between gap-4 hover:bg-slate-50/70 cursor-pointer"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-slate-800" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {mod.sector}
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 mt-0.5">
                      {mod.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {mod.summary}
                    </p>
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                )}
              </button>

              {isOpen && (
                <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-4 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 mb-1.5">How It Works</div>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4 leading-relaxed">
                      {mod.howItWorks.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-900 mb-1.5">Key Functions</div>
                    <ul className="space-y-1 text-slate-600 list-disc pl-4 leading-relaxed">
                      {mod.keyFunctions.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed">
                    <strong className="text-slate-900">Tip:</strong> {mod.tips}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(mod.tabId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                    >
                      Open {mod.title.split(' ')[0]}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Role Permissions Reference Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Access Roles &amp; Permissions Reference
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Connect Devices</th>
                <th className="px-4 py-2.5 font-semibold">VLAN / ONT / Ports</th>
                <th className="px-4 py-2.5 font-semibold">Run Raw CLI</th>
                <th className="px-4 py-2.5 font-semibold">Save Flash</th>
                <th className="px-4 py-2.5 font-semibold">Manage Users &amp; Roles</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Super Admin</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Network Engineer</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-emerald-700 font-medium">Yes</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Field Technician</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-amber-700 font-medium">ONT Provisioning</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-slate-900">Viewer (Read-Only)</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
                <td className="px-4 py-2.5 text-slate-400">No</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">
              Troubleshooting &amp; Frequently Asked Questions
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">{filteredFaqs.length} answers</span>
        </div>
        <div className="divide-y divide-slate-200">
          {filteredFaqs.map((faq, idx) => {
            const open = openFaq === idx || Boolean(search.trim());
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {faq.category}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-0.5">{faq.q}</div>
                  </div>
                  {open ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {open && (
                  <div className="px-5 pb-4 text-xs text-slate-600 leading-relaxed">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Local Install Strip */}
      <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700">
        <div className="inline-flex items-center gap-2">
          <Terminal className="w-4 h-4 text-slate-600 shrink-0" />
          <span>
            Need full CLI install steps or Docker setup? Visit{' '}
            <strong className="text-slate-900">Docker UI Dashboard</strong> or{' '}
            <strong className="text-slate-900">User Manual &amp; Server Install</strong>.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('docker-deploy')}
            className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-800 cursor-pointer"
          >
            Docker UI Dashboard
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('manual')}
            className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 font-medium text-white cursor-pointer"
          >
            Server Install Guide
          </button>
        </div>
      </div>

      {/* Ownership Credit */}
      <div className="text-center text-[11px] text-slate-500 space-y-0.5 pt-1">
        <p className="font-medium text-slate-700">
          © {new Date().getFullYear()} Mitendra Prasai · Designed &amp; Owned by Mitendra Prasai · All Rights Reserved
        </p>
        <p>यो सफ्टवेयर मितेन्द्र प्रसाईले डिजाइन गरेको हो — सम्पूर्ण स्वामित्व मितेन्द्र प्रसाईमा निहित छ।</p>
      </div>
    </div>
  );
}
