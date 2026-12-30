import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  Layers,
  Lock,
  Network,
  Printer,
  Router,
  Server,
  ShieldCheck,
  Terminal,
  Video,
  Wrench,
} from 'lucide-react';
import { downloadTextFile } from '../data/initialIspData';
import {
  downloadLiveGuidePdf,
  LIVE_GUIDE_FILENAME,
} from '../utils/generateLiveGuidePdf';

interface IspBlueprintPdfProps {
  onNavigateTab: (tab: string) => void;
}

const VENDOR_CLI_SUMMARY = [
  { dialect: 'huawei-olt', vendor: 'Huawei MA5600/MA5800 OLT', save: 'save', sample: 'vlan 100 smart\nport vlan 100 0/19 0\nservice-port 10 vlan 100 gpon 0/1/0 ont 1 gemport 1 multi-service user-vlan 100 tag-transform translate' },
  { dialect: 'zte-olt', vendor: 'ZTE C300/C320/C600 OLT', save: 'write', sample: 'vlan 100\ninterface gpon-onu_1/2/1:1\n  tcont 1 profile UP-100M\n  gemport 1 tcont 1\n  service-port 1 vport 1 user-vlan 100 vlan 100' },
  { dialect: 'fiberhome-olt', vendor: 'FiberHome AN5516 OLT', save: 'save', sample: 'set vlan id 100 mode tag\nset authorization slot 1 pon 1 onuid 1 type HG8546M\nset epon slot 1 pon 1 onu 1 port 1 vlan 100' },
  { dialect: 'vsol-olt', vendor: 'V-SOL GPON/EPON OLT', save: 'write', sample: 'vlan 100\ninterface gpon 0/1\n  onu confirm 1\n  onu 1 lineprofile 1 srvprofile 1' },
  { dialect: 'bdcom-olt', vendor: 'BDCOM P3310/P3608 OLT', save: 'write all', sample: 'interface EPON0/1:1\n  epon onu port 1 ctc vlan mode tag 100\n  epon sla upstream pir 100000' },
  { dialect: 'mikrotik-ros', vendor: 'MikroTik CCR / RouterOS v7', save: 'auto-saved', sample: '/interface vlan add name=vlan100-pppoe vlan-id=100 interface=sfp-sfpplus1\n/ip pool add name=pool-pppoe ranges=100.64.0.10-100.64.3.254\n/ppp profile add name=100M local-address=100.64.0.1 remote-address=pool-pppoe rate-limit=100M/100M' },
  { dialect: 'cisco-ios', vendor: 'Cisco Catalyst / IOS-XE', save: 'write memory', sample: 'vlan 100\n name SUBSCRIBER-PPPOE\ninterface GigabitEthernet0/1\n switchport mode trunk\n switchport trunk allowed vlan 100,200,500' },
  { dialect: 'juniper-junos', vendor: 'Juniper MX / EX / QFX', save: 'commit', sample: 'set vlans SUBSCRIBER vlan-id 100\nset interfaces xe-0/0/0 unit 0 family ethernet-switching interface-mode trunk\nset interfaces xe-0/0/0 unit 0 family ethernet-switching vlan members [ 100 500 ]' },
  { dialect: 'huawei-vrp', vendor: 'Huawei NE40E / S5735', save: 'save', sample: 'vlan batch 100 500\ninterface GigabitEthernet0/0/1\n port link-type trunk\n port trunk allow-pass vlan 100 500' },
  { dialect: 'nokia-sros', vendor: 'Nokia 7750 SR / BNG', save: 'admin save', sample: 'configure service vpls 100 create\nconfigure service ies 10 subscriber-interface "SUB-IF"' },
];

const API_ROUTES_TABLE = [
  { group: 'Auth & 2FA', routes: '/api/admin-auth/status, /setup, /login, /login/verify-2fa, /logout, /change-password, /2fa/*, /operators/*', auth: 'Public (status/setup/login) · Bearer (rest)' },
  { group: 'Employee & Branch Chat', routes: 'GET /api/chat/state · POST /api/chat/messages · GET /api/chat/stream (SSE)', auth: 'Protected (401 without token)' },
  { group: 'CCTV & FTP Backend', routes: 'GET /api/cctv/state · POST /api/cctv/cameras · DELETE /api/cctv/cameras/:id · PUT /api/cctv/ftp · POST /api/cctv/test', auth: 'Protected (401 without token)' },
  { group: 'Notifications', routes: 'GET /api/notifications/status · POST /api/notifications/sms/send · POST /api/notifications/whatsapp/send', auth: 'Protected + .env gateway keys' },
  { group: 'Nepal Billing Payments', routes: 'GET /api/payments/nepal/status · /esewa/* · /khalti/* · /fonepay/sign', auth: 'Protected + .env merchant secrets' },
  { group: 'Voice AI Assistant', routes: 'POST /api/ai/voice-command', auth: 'Protected + GEMINI_API_KEY' },
  { group: 'API Error Guard', routes: 'ALL /api/*', auth: 'Always JSON 404 (no HTML leak)' },
];

const ENV_TABLE = [
  { key: 'ADMIN_USERNAME / ADMIN_PASSWORD', scope: 'Auth Override', needed: 'प्रोडक्सन एडमिन लगइन (नराखे पहिलो-पटक सेटअप फर्म खुल्छ)' },
  { key: 'TRUST_PROXY', scope: 'Nginx / Cloud Run', needed: 'Nginx / Cloud Run पछाडि चलाउँदा मात्र true' },
  { key: 'ALLOW_PRIVATE_LAN_PROBES', scope: 'CCTV & FTP LAN Test', needed: 'लोकल अफिस सर्भरमा रियल LAN IP (10.x / 192.168.x) टेस्ट गर्न true (क्लाउडमा false)' },
  { key: 'GEMINI_API_KEY', scope: 'Voice AI', needed: 'Voice AI कमान्ड र स्मार्ट नेभिगेसन चलाउन' },
  { key: 'SMS_API_URL / SMS_API_KEY / TWILIO_*', scope: 'SMS & Alerts', needed: 'ग्राहकलाई बिलिङ/आउटेज SMS पठाउन' },
  { key: 'WHATSAPP_API_URL / WHATSAPP_ACCESS_TOKEN', scope: 'WhatsApp', needed: 'WhatsApp Business सूचना पठाउन' },
  { key: 'ESEWA_* / KHALTI_* / FONEPAY_*', scope: 'Nepal Billing', needed: 'eSewa / Khalti / Fonepay रियल अनलाइन पेमेन्टको लागि' },
];

const PLAIN_TEXT_EXPORT = [
  'OPTIROUTE CONSOLE — COMPLETE TECHNICAL BLUEPRINT & OLT/SWITCH MANUAL',
  'Designed & Owned by Mitendra Prasai — All Rights Reserved',
  'यो सफ्टवेयर मितेन्द्र प्रसाईले डिजाइन गरेको हो — सम्पूर्ण स्वामित्व मितेन्द्र प्रसाईमा निहित छ।',
  '====================================================================',
  'Stack: React 19 + Vite 8 + Tailwind CSS v4 + Express server.ts + Firebase Auth/Firestore',
  '',
  '1. REAL LIVE RIGHT NOW:',
  '   - Admin/Operator Auth, scrypt hashing, TOTP 2FA, recovery keys (/api/admin-auth/*)',
  '   - Real-time Employee & Branch Chat over REST + SSE (/api/chat/*)',
  '   - Server-synced CCTV Camera Fleet, FTP config & TCP/HTTPS connectivity probe (/api/cctv/*)',
  '   - Complete CLI <-> GUI 10-vendor config engine (src/utils/cliEngine.ts)',
  '   - Security headers (nosniff, no-store on /api/*, 128 KB JSON cap, zero X-Frame-Options)',
  '',
  '2. NEEDS .ENV KEYS OR LOCAL OFFICE SERVER:',
  '   - Billing gateways (eSewa, Khalti, Fonepay) -> set merchant keys in .env',
  '   - SMS/WhatsApp & Voice AI -> set provider keys & GEMINI_API_KEY in .env',
  '   - LAN CCTV/FTP TCP probing -> host locally with ALLOW_PRIVATE_LAN_PROBES=true',
  '   - Live browser RTSP video -> run MediaMTX RTSP->HLS gateway locally',
  '   - Direct OLT/Router SSH/API push -> add ssh2 / node-routeros / net-snmp on local server',
  '   - Live browser SIP calls -> connect Asterisk/FreePBX + WebRTC (jssip/sip.js)',
  '',
  '3. OLT & SWITCH PROVISIONING ORDER:',
  '   1) Connect management VLAN & SSH/CLI access',
  '   2) Create service VLANs (PPPoE 100, IPoE 200, IPTV 300, VoIP 400, CCTV 500)',
  '   3) Configure uplink trunk ports (allowed VLANs)',
  '   4) Create DBA speed profiles & line/service profiles',
  '   5) Auto-discover & authorize ONT serial numbers (LOID/SN)',
  '   6) Map service-port / GEM port / user-vlan',
  '   7) Verify optical Rx power (-8 dBm to -25 dBm ideal)',
  '   8) Save running config to Flash (save / write memory / commit)',
].join('\n');

export function IspBlueprintPdf({ onNavigateTab }: IspBlueprintPdfProps) {
  return (
    <div className="max-w-[1040px] mx-auto space-y-6 print:max-w-none print:space-y-4">
      {/* Screen-Only Action Toolbar */}
      <div className="print:hidden bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <FileText className="w-3.5 h-3.5" />
            Printable A4 PDF Blueprint · पूर्ण प्राविधिक म्यानुअल
          </div>
          <h1 className="text-xl font-semibold">
            OptiRoute Console — पूर्ण डिजाइन, डायग्राम र OLT/Switch गाइड
          </h1>
          <p className="text-xs text-slate-300">
            तलको <strong>Save as PDF / Print PDF</strong> बटन थिचेर Destination मा <strong>Save as PDF</strong> छान्नुहोस्—सबै नेपाली अक्षर र वेक्टर डायग्राम सफा A4 PDF मा सेभ हुन्छन्।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('help-center')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-md cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Help Center
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile('optiroute-blueprint-summary.txt', PLAIN_TEXT_EXPORT)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            TXT Summary
          </button>
          <button
            type="button"
            onClick={() => downloadLiveGuidePdf()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download Easy PDF Guide
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-md cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Save as PDF / Print PDF
          </button>
        </div>
      </div>

      {/* Screen-Only Quick PDF Guide Summary */}
      <div className="print:hidden bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-emerald-900">
            Ready-to-Save 6-Page A4 PDF: <span className="font-mono">{LIVE_GUIDE_FILENAME}</span>
          </div>
          <p className="text-xs text-emerald-800">
            Includes easy Ubuntu &amp; Windows localhost commands, complete <code>.env</code> setup table, all 11 portal URLs, login branding &amp; V/A/E/D privilege steps, APK build, and troubleshooting.
          </p>
        </div>
        <a
          href="/api/guides/live-guide.pdf"
          download={LIVE_GUIDE_FILENAME}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100 rounded-md shrink-0"
        >
          <FileText className="w-3.5 h-3.5" />
          Direct PDF Link
        </a>
      </div>

      {/* PRINTABLE DOCUMENT START */}
      <article className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-10 shadow-sm print:border-0 print:rounded-none print:shadow-none print:p-0 print:space-y-6">
        {/* ==================== PAGE 1: COVER & OVERVIEW ==================== */}
        <section className="space-y-6 border-b border-slate-200 pb-8 print:break-after-page print:border-0 print:pb-0">
          <div className="bg-slate-900 text-white rounded-2xl p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-amber-300">
              <span>TECHNICAL ARCHITECTURE &amp; OPERATIONS MANUAL</span>
              <span>EDITION: A4 PRINT-READY PDF</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              OptiRoute Console
              <span className="block text-xl sm:text-2xl font-medium text-slate-300 mt-2">
                पूर्ण सफ्टवेयर डिजाइन, सिस्टम डायग्राम, OLT/Switch कन्फिगरेसन र लाइभ डिप्लोयमेन्ट गाइड
              </span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
              यो दस्तावेजमा OptiRoute Console भित्र के-के टेक्नोलोजी प्रयोग भएको छ, हर मोड्युल कसरी काम गर्छ, CLI ↔ GUI इन्जिनको भित्री प्रक्रिया, OLT/Switch/BNG कन्फिगरेसन गर्ने सम्पूर्ण स्टेप-बाइ-स्टेप तरिका, CCTV/FTP/IP Phone/Billing को वास्तविक स्थिति र लोकल अफिस सर्भरमा १००% लाइभ चलाउने पूर्ण चेकलिस्ट समेटिएको छ।
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/15 text-xs">
              <div>
                <div className="text-slate-400">Frontend</div>
                <div className="font-semibold">React 19 + Vite 8</div>
              </div>
              <div>
                <div className="text-slate-400">Styling</div>
                <div className="font-semibold">Tailwind CSS v4</div>
              </div>
              <div>
                <div className="text-slate-400">Backend Server</div>
                <div className="font-semibold">Express (server.ts)</div>
              </div>
              <div>
                <div className="text-slate-400">Cloud DB &amp; Auth</div>
                <div className="font-semibold">Firebase + scrypt/2FA</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-5 space-y-2.5 bg-slate-50">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BookOpen className="w-4 h-4 text-rose-700" />
                विषय-सूची (Contents)
              </div>
              <ol className="text-xs text-slate-700 space-y-1.5 list-decimal list-inside">
                <li>सफ्टवेयरको वास्तविक स्थिति (लाइभ vs लोकल सर्भर)</li>
                <li>डायग्राम १: Full-Stack सिस्टम आर्किटेक्चर</li>
                <li>डायग्राम २: ISP इन्टरनेट डाटा पाइपलाइन</li>
                <li>डायग्राम ३: CLI ↔ GUI इन्जिन र हार्डवेयर ब्रिज</li>
                <li>डायग्राम ४: OLT → Switch → ONT सेटअप फ्लो</li>
                <li>OLT, Switch, BNG र MikroTik (१० भेन्डर) CLI गाइड</li>
                <li>सबै सेक्टरको भित्री मोड्युल विवरण (४०+ कम्पोनेन्ट)</li>
                <li>API रूट र सुरक्षा आर्किटेक्चर (Auth, SSRF, 2FA)</li>
                <li>लाइभ चलाउन `.env`, Docker र लोकल हार्डवेयर चेकलिस्ट</li>
                <li>दैनिक NOC अपरेसन र समस्या समाधान (Troubleshooting)</li>
              </ol>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                इमानदार वास्तविकता (Summary Matrix)
              </div>
              <div className="text-xs space-y-2 text-slate-700">
                <div className="p-2 rounded bg-emerald-50 border border-emerald-200">
                  <strong className="text-emerald-900">✅ अहिले नै लाइभ चल्ने:</strong> Admin/Operator लगइन + 2FA, Employee &amp; Branch Real-Time Chat (SSE), CCTV/FTP सर्भर सिंक र सार्वजनिक HTTPS प्रोब, लोकल भिडियो टेस्ट प्लेयर, र १०-भेन्डर CLI ↔ GUI जेनेरेटर/सिम्युलेटर।
                </div>
                <div className="p-2 rounded bg-amber-50 border border-amber-200">
                  <strong className="text-amber-950">🟡 `.env` कि सेट गरेपछि चल्ने:</strong> eSewa, Khalti, Fonepay पेमेन्ट गेटवे, SMS/WhatsApp अलर्ट र Voice AI (`GEMINI_API_KEY`)।
                </div>
                <div className="p-2 rounded bg-slate-100 border border-slate-300">
                  <strong className="text-slate-900">🔧 लोकल सर्भर + ड्राइभर थपेपछि चल्ने:</strong> फिजिकल OLT/Switch/MikroTik मा सिधै SSH/API पुस (`ssh2`, `node-routeros`, `net-snmp`), LAN CCTV TCP टेस्ट (`ALLOW_PRIVATE_LAN_PROBES=true`), RTSP→HLS लाइभ भिडियो (`MediaMTX`), र ब्राउजर SIP कल (`Asterisk` + `WebRTC`)।
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SECTION 1: SYSTEM ARCHITECTURE DIAGRAM ==================== */}
        <section className="space-y-4 print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Layers className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              १. डायग्राम १ — Full-Stack सिस्टम आर्किटेक्चर (कसरी डिजाइन भयो?)
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            यो सफ्टवेयर तीन तह (3-Tier) मा डिजाइन गरिएको छ: (क) ब्राउजरमा चल्ने React 19 Single-Page Console, (ख) Express `server.ts` सुरक्षा र API तह (जसले पासवर्ड, 2FA, च्याट, CCTV/FTP प्रोब र पेमेन्ट साइन गर्छ), र (ग) Firebase Firestore + तपाईंको लोकल ISP/अफिस नेटवर्क हार्डवेयर।
          </p>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 overflow-x-auto">
            <svg viewBox="0 0 880 310" className="w-full h-auto min-w-[680px]" role="img" aria-label="OptiRoute full-stack system architecture diagram">
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#334155" />
                </marker>
              </defs>

              {/* Layer 1: Browser SPA */}
              <rect x="16" y="24" width="220" height="256" rx="12" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
              <rect x="16" y="24" width="220" height="34" rx="10" fill="#0f172a" />
              <text x="126" y="46" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">1. Browser UI (React 19 + Vite 8)</text>
              <rect x="30" y="72" width="192" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="126" y="92" textAnchor="middle" fill="#0f172a" fontSize="11">44+ Modular ISP Components</text>
              <rect x="30" y="114" width="192" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="126" y="134" textAnchor="middle" fill="#0f172a" fontSize="11">cliEngine.ts (10 Vendor Dialects)</text>
              <rect x="30" y="156" width="192" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="126" y="176" textAnchor="middle" fill="#0f172a" fontSize="11">AD/BS Billing · Optical · IPAM</text>
              <rect x="30" y="198" width="192" height="32" rx="6" fill="#fef2f2" stroke="#fecaca" />
              <text x="126" y="218" textAnchor="middle" fill="#991b1b" fontSize="11">Session-Only Secrets (No Storage)</text>
              <text x="126" y="262" textAnchor="middle" fill="#64748b" fontSize="10">Bearer Token / X-Firebase-Id-Token</text>

              {/* Layer 2: Express Server */}
              <rect x="310" y="24" width="260" height="256" rx="12" fill="#ffffff" stroke="#b91c1c" strokeWidth="2" />
              <rect x="310" y="24" width="260" height="34" rx="10" fill="#b91c1c" />
              <text x="440" y="46" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">2. Backend API (Express server.ts)</text>
              <rect x="326" y="72" width="228" height="28" rx="6" fill="#fff7ed" stroke="#fed7aa" />
              <text x="440" y="90" textAnchor="middle" fill="#9a3412" fontSize="10.5">/api/admin-auth/* (scrypt + 2FA TOTP)</text>
              <rect x="326" y="108" width="228" height="28" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
              <text x="440" y="126" textAnchor="middle" fill="#065f46" fontSize="10.5">/api/chat/* (REST + SSE Live Stream)</text>
              <rect x="326" y="144" width="228" height="28" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
              <text x="440" y="162" textAnchor="middle" fill="#1e40af" fontSize="10.5">/api/cctv/* (Fleet Sync + TCP/HTTPS Probe)</text>
              <rect x="326" y="180" width="228" height="28" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="440" y="198" textAnchor="middle" fill="#334155" fontSize="10.5">/api/payments/nepal/* &amp; /notifications/*</text>
              <rect x="326" y="216" width="228" height="28" rx="6" fill="#f8fafc" stroke="#cbd5e1" />
              <text x="440" y="234" textAnchor="middle" fill="#334155" fontSize="10.5">/api/ai/voice-command (Gemini Server)</text>
              <text x="440" y="264" textAnchor="middle" fill="#64748b" fontSize="10">Headers: nosniff · no-store · 128KB cap · JSON 404</text>

              {/* Layer 3: External & Local */}
              <rect x="644" y="24" width="220" height="118" rx="12" fill="#ffffff" stroke="#0369a1" strokeWidth="2" />
              <rect x="644" y="24" width="220" height="30" rx="10" fill="#0369a1" />
              <text x="754" y="43" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700">3A. Cloud Services</text>
              <text x="754" y="72" textAnchor="middle" fill="#0f172a" fontSize="10.5">Firebase Auth &amp; Firestore DB</text>
              <text x="754" y="92" textAnchor="middle" fill="#0f172a" fontSize="10.5">eSewa / Khalti / Fonepay (.env)</text>
              <text x="754" y="112" textAnchor="middle" fill="#0f172a" fontSize="10.5">SMS / WhatsApp / Gemini API</text>
              <text x="754" y="130" textAnchor="middle" fill="#64748b" fontSize="9.5">asia-southeast1 Region</text>

              <rect x="644" y="162" width="220" height="118" rx="12" fill="#ffffff" stroke="#0f766e" strokeWidth="2" strokeDasharray="5 3" />
              <rect x="644" y="162" width="220" height="30" rx="10" fill="#0f766e" />
              <text x="754" y="181" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700">3B. Local Office LAN Server</text>
              <text x="754" y="210" textAnchor="middle" fill="#0f172a" fontSize="10.5">OLT / Switch / MikroTik / BNG</text>
              <text x="754" y="230" textAnchor="middle" fill="#0f172a" fontSize="10.5">CCTV Cameras + SFTP/FTP + MediaMTX</text>
              <text x="754" y="250" textAnchor="middle" fill="#0f172a" fontSize="10.5">FreeRADIUS · GenieACS · FreePBX</text>
              <text x="754" y="268" textAnchor="middle" fill="#0f766e" fontSize="9.5">ALLOW_PRIVATE_LAN_PROBES=true</text>

              {/* Arrows */}
              <line x1="236" y1="145" x2="306" y2="145" stroke="#334155" strokeWidth="2" markerEnd="url(#arr)" markerStart="url(#arr)" />
              <text x="271" y="136" textAnchor="middle" fill="#334155" fontSize="9.5">HTTPS/SSE</text>

              <line x1="570" y1="90" x2="640" y2="85" stroke="#0369a1" strokeWidth="2" markerEnd="url(#arr)" />
              <text x="605" y="76" textAnchor="middle" fill="#0369a1" fontSize="9">API Keys</text>

              <line x1="570" y1="210" x2="640" y2="220" stroke="#0f766e" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#arr)" />
              <text x="605" y="205" textAnchor="middle" fill="#0f766e" fontSize="9">Local LAN</text>
            </svg>
          </div>
        </section>

        {/* ==================== SECTION 2: ISP DATA PIPELINE DIAGRAM ==================== */}
        <section className="space-y-4 print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Network className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              २. डायग्राम २ — ISP इन्टरनेट डाटा पाइपलाइन र VLAN पृथकीकरण
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            इन्टरनेट अपस्ट्रिम (BGP) बाट ग्राहकको घरको ONT, IPTV, IP Phone र अफिसको आइसोलेटेड CCTV सम्म डाटा कसरी बग्छ भन्ने पूर्ण नेटवर्क डिजाइन:
          </p>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 overflow-x-auto">
            <svg viewBox="0 0 880 230" className="w-full h-auto min-w-[680px]" role="img" aria-label="ISP end-to-end internet data pipeline diagram">
              <defs>
                <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#0f172a" />
                </marker>
              </defs>

              {[
                { x: 14, w: 105, bg: '#0f172a', fg: '#ffffff', t1: 'Upstream ISP', t2: 'eBGP / IXP', t3: 'Public /29-/24' },
                { x: 141, w: 112, bg: '#991b1b', fg: '#ffffff', t1: 'ISP Firewall', t2: 'Protect-RE', t3: 'Anti-DDoS / ACL' },
                { x: 275, w: 118, bg: '#1e3a8a', fg: '#ffffff', t1: 'BNG / NAT', t2: 'PPPoE / IPoE', t3: 'CGNAT 100.64/10' },
                { x: 415, w: 116, bg: '#334155', fg: '#ffffff', t1: 'Agg Switch', t2: 'QinQ / LACP', t3: 'VLAN Trunking' },
                { x: 553, w: 112, bg: '#0f766e', fg: '#ffffff', t1: 'OLT Chassis', t2: 'GPON / EPON', t3: 'DBA + ServicePort' },
              ].map((b) => (
                <g key={b.t1}>
                  <rect x={b.x} y="62" width={b.w} height="74" rx="10" fill={b.bg} />
                  <text x={b.x + b.w / 2} y="88" textAnchor="middle" fill={b.fg} fontSize="11.5" fontWeight="700">{b.t1}</text>
                  <text x={b.x + b.w / 2} y="106" textAnchor="middle" fill="#e2e8f0" fontSize="10">{b.t2}</text>
                  <text x={b.x + b.w / 2} y="123" textAnchor="middle" fill="#cbd5e1" fontSize="9.5">{b.t3}</text>
                </g>
              ))}

              {/* Arrows */}
              <line x1="119" y1="99" x2="139" y2="99" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr2)" />
              <line x1="253" y1="99" x2="273" y2="99" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr2)" />
              <line x1="393" y1="99" x2="413" y2="99" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr2)" />
              <line x1="531" y1="99" x2="551" y2="99" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr2)" />

              {/* Splitter + Services */}
              <circle cx="705" cy="99" r="20" fill="#f59e0b" stroke="#b45309" strokeWidth="2" />
              <text x="705" y="96" textAnchor="middle" fill="#451a03" fontSize="9" fontWeight="700">1:32 /</text>
              <text x="705" y="107" textAnchor="middle" fill="#451a03" fontSize="9" fontWeight="700">1:64</text>
              <line x1="665" y1="99" x2="683" y2="99" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr2)" />

              {/* Branch outputs */}
              {[
                { y: 16, label: 'VLAN 100 · PPPoE Internet (ONT)' },
                { y: 58, label: 'VLAN 200 · IPoE / DHCP Corporate' },
                { y: 100, label: 'VLAN 300 · IPTV Multicast / STB' },
                { y: 142, label: 'VLAN 400 · IP Phone / Branch PBX' },
                { y: 184, label: 'VLAN 500 · CCTV (No WAN Access)' },
              ].map((s, idx) => (
                <g key={s.label}>
                  <line x1="725" y1="99" x2="742" y2={s.y + 15} stroke="#475569" strokeWidth="1.5" markerEnd="url(#arr2)" />
                  <rect x="744" y={s.y} width="124" height="30" rx="6" fill={idx === 4 ? '#fef2f2' : '#ffffff'} stroke={idx === 4 ? '#dc2626' : '#94a3b8'} />
                  <text x="806" y={s.y + 19} textAnchor="middle" fill={idx === 4 ? '#991b1b' : '#0f172a'} fontSize="8.5" fontWeight="600">{s.label.split(' · ')[0]}</text>
                </g>
              ))}

              {/* RADIUS & ACS connected to BNG */}
              <rect x="275" y="168" width="118" height="44" rx="8" fill="#ecfdf5" stroke="#059669" />
              <text x="334" y="187" textAnchor="middle" fill="#065f46" fontSize="10" fontWeight="700">FreeRADIUS / AAA</text>
              <text x="334" y="202" textAnchor="middle" fill="#047857" fontSize="9">Auth · Speed · Quota</text>
              <line x1="334" y1="168" x2="334" y2="138" stroke="#059669" strokeWidth="1.5" markerEnd="url(#arr2)" />

              <rect x="553" y="168" width="112" height="44" rx="8" fill="#eff6ff" stroke="#2563eb" />
              <text x="609" y="187" textAnchor="middle" fill="#1e40af" fontSize="10" fontWeight="700">TR-069 / ACS</text>
              <text x="609" y="202" textAnchor="middle" fill="#1d4ed8" fontSize="9">CWMP · WiFi · FW</text>
              <line x1="609" y1="168" x2="609" y2="138" stroke="#2563eb" strokeWidth="1.5" markerEnd="url(#arr2)" />
            </svg>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
            <div className="p-2 border border-slate-200 rounded-lg bg-white"><strong className="font-mono text-slate-900">VLAN 100</strong><br />PPPoE ग्राहक इन्टरनेट</div>
            <div className="p-2 border border-slate-200 rounded-lg bg-white"><strong className="font-mono text-slate-900">VLAN 200</strong><br />IPoE / कर्पोरेट DHCP</div>
            <div className="p-2 border border-slate-200 rounded-lg bg-white"><strong className="font-mono text-slate-900">VLAN 300</strong><br />IPTV स्ट्रिमिङ / Multicast</div>
            <div className="p-2 border border-slate-200 rounded-lg bg-white"><strong className="font-mono text-slate-900">VLAN 400</strong><br />VoIP / Branch PBX QoS</div>
            <div className="p-2 border border-red-200 rounded-lg bg-red-50"><strong className="font-mono text-red-900">VLAN 500</strong><br />CCTV (WAN पूर्ण ब्लक)</div>
          </div>
        </section>

        {/* ==================== SECTION 3: CLI <-> GUI ENGINE DIAGRAM ==================== */}
        <section className="space-y-4 print:break-before-page print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Terminal className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ३. डायग्राम ३ — CLI ↔ GUI इन्जिन भित्रको काम र रियल हार्डवेयर ब्रिज
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            धेरैजसो अपरेटरलाई सोधिएको मुख्य प्रश्न: <em>"GUI मा बदल्दा CLI कन्फिगरेसन साँच्चिकै हुन्छ कि हुँदैन?"</em> तलको डायग्रामले अहिले सफ्टवेयरभित्र चल्ने भाग (Solid line) र रियल फिजिकल OLT/Switch मा पठाउन थप्नुपर्ने SSH/API ब्रिज (Dashed line) दुवै स्पष्ट देखाउँछ:
          </p>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 overflow-x-auto">
            <svg viewBox="0 0 880 185" className="w-full h-auto min-w-[680px]" role="img" aria-label="CLI to GUI synchronization engine and hardware bridge diagram">
              <defs>
                <marker id="arr3" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#0f172a" />
                </marker>
              </defs>

              <rect x="20" y="34" width="175" height="106" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
              <text x="107" y="60" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="700">GUI Forms</text>
              <text x="107" y="80" textAnchor="middle" fill="#475569" fontSize="10">VLAN / ONT / DBA</text>
              <text x="107" y="96" textAnchor="middle" fill="#475569" fontSize="10">Switch Port / Trunk</text>
              <text x="107" y="112" textAnchor="middle" fill="#475569" fontSize="10">BNG / NAT / Firewall</text>
              <text x="107" y="128" textAnchor="middle" fill="#059669" fontSize="9.5" fontWeight="600">✅ Working Now</text>

              <rect x="242" y="34" width="190" height="106" rx="10" fill="#0f172a" />
              <text x="337" y="60" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">src/utils/cliEngine.ts</text>
              <text x="337" y="80" textAnchor="middle" fill="#cbd5e1" fontSize="10">10 Vendor Syntax Builders</text>
              <text x="337" y="96" textAnchor="middle" fill="#cbd5e1" fontSize="10">CLI Parser + State Sync</text>
              <text x="337" y="112" textAnchor="middle" fill="#fbbf24" fontSize="10">executeCliCommand()</text>
              <text x="337" y="128" textAnchor="middle" fill="#34d399" fontSize="9.5" fontWeight="600">✅ Working Locally</text>

              <rect x="478" y="34" width="168" height="106" rx="10" fill="#ffffff" stroke="#0369a1" strokeWidth="2" />
              <text x="562" y="60" textAnchor="middle" fill="#0369a1" fontSize="12" fontWeight="700">CLI Console Dock</text>
              <text x="562" y="80" textAnchor="middle" fill="#475569" fontSize="10">Copy / Download Script</text>
              <text x="562" y="96" textAnchor="middle" fill="#475569" fontSize="10">Paste into PuTTY / SSH</text>
              <text x="562" y="112" textAnchor="middle" fill="#475569" fontSize="10">Track Unsaved Changes</text>
              <text x="562" y="128" textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="600">✅ Export Ready</text>

              <rect x="692" y="34" width="168" height="106" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="2" strokeDasharray="5 3" />
              <text x="776" y="60" textAnchor="middle" fill="#92400e" fontSize="12" fontWeight="700">Hardware Bridge</text>
              <text x="776" y="80" textAnchor="middle" fill="#78350f" fontSize="10">ssh2 (OLT / Switch)</text>
              <text x="776" y="96" textAnchor="middle" fill="#78350f" fontSize="10">node-routeros (MikroTik)</text>
              <text x="776" y="112" textAnchor="middle" fill="#78350f" fontSize="10">net-snmp (Rx Power)</text>
              <text x="776" y="128" textAnchor="middle" fill="#b45309" fontSize="9.5" fontWeight="600">🔧 Add on Local Server</text>

              <line x1="195" y1="87" x2="240" y2="87" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr3)" markerStart="url(#arr3)" />
              <line x1="432" y1="87" x2="476" y2="87" stroke="#0f172a" strokeWidth="2" markerEnd="url(#arr3)" markerStart="url(#arr3)" />
              <line x1="646" y1="87" x2="690" y2="87" stroke="#b45309" strokeWidth="2" strokeDasharray="4 3" markerEnd="url(#arr3)" />
              <text x="440" y="168" textAnchor="middle" fill="#475569" fontSize="10">
                Solid Line = अहिले सफ्टवेयरमा तुरुन्तै चल्ने सिंक  |  Dashed Line = लोकल अफिस सर्भरमा SSH/API ड्राइभर जोडेपछि मात्र फिजिकल पुस हुने
              </text>
            </svg>
          </div>
        </section>

        {/* ==================== SECTION 4: OLT & SWITCH CONFIGURATION FLOW ==================== */}
        <section className="space-y-4 print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Router className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ४. डायग्राम ४ — OLT र Switch कन्फिगरेसन गर्ने सम्पूर्ण स्टेप-बाइ-स्टेप गाइड
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            नयाँ OLT वा Aggregation Switch बक्सबाट निकालेर ग्राहकको घरमा इन्टरनेट चलाउँदासम्म OptiRoute बाट गर्नुपर्ने ८ चरणहरू:
          </p>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 overflow-x-auto">
            <svg viewBox="0 0 880 118" className="w-full h-auto min-w-[680px]" role="img" aria-label="8-step OLT and switch configuration sequence diagram">
              {[
                ['01', 'Mgmt IP & SSH', 'Console Port / VLAN'],
                ['02', 'Create VLANs', '100/200/300/400/500'],
                ['03', 'Uplink Trunk', 'Allow Tagged VLANs'],
                ['04', 'DBA Profile', 'Speed / Bandwidth'],
                ['05', 'Line & Srv Prof', 'T-CONT / GEM Port'],
                ['06', 'Auth ONT', 'Serial / LOID Bind'],
                ['07', 'Service-Port', 'User-VLAN Translate'],
                ['08', 'Optical & Save', '-8 to -25dBm · Flash'],
              ].map(([num, title, sub], i) => {
                const x = 10 + i * 108;
                return (
                  <g key={num}>
                    <rect x={x} y="16" width="98" height="84" rx="8" fill={i === 7 ? '#065f46' : '#ffffff'} stroke={i === 7 ? '#065f46' : '#0f172a'} strokeWidth="1.5" />
                    <text x={x + 49} y="37" textAnchor="middle" fill={i === 7 ? '#a7f3d0' : '#b91c1c'} fontSize="11" fontWeight="700">STEP {num}</text>
                    <text x={x + 49} y="57" textAnchor="middle" fill={i === 7 ? '#ffffff' : '#0f172a'} fontSize="10" fontWeight="700">{title}</text>
                    <text x={x + 49} y="76" textAnchor="middle" fill={i === 7 ? '#d1fae5' : '#64748b'} fontSize="8.5">{sub}</text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="p-2.5 font-semibold w-44">भेन्डर / प्लेटफर्म</th>
                  <th className="p-2.5 font-semibold w-28">Save Command</th>
                  <th className="p-2.5 font-semibold">मुख्य CLI कन्फिग उदाहरण (OptiRoute ले जेनेरेट गर्ने सिन्ट्याक्स)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {VENDOR_CLI_SUMMARY.map((v) => (
                  <tr key={v.dialect} className="align-top odd:bg-white even:bg-slate-50">
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-900">{v.vendor}</div>
                      <div className="font-mono text-[10px] text-slate-500">{v.dialect}</div>
                    </td>
                    <td className="p-2.5 font-mono text-rose-800 font-semibold">{v.save}</td>
                    <td className="p-2.5">
                      <pre className="font-mono text-[10px] text-slate-800 whitespace-pre-wrap leading-relaxed">{v.sample}</pre>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-600">
            <strong>OptiRoute बाट कसरी चलाउने?</strong> (१) साइडबारमा OLT/Switch डिभाइस छान्नुहोस् → (२) <strong>Simple Setup (Easy GUI)</strong> वा <strong>VLANs / ONT / Speed Profiles / Switch Ports</strong> मा परिवर्तन गर्नुहोस् → (३) तलको <strong>Expert CLI Console</strong> खोलेर जेनेरेट भएको स्क्रिप्ट <strong>Copy</strong> गर्नुहोस् → (४) PuTTY / SSH बाट वास्तविक OLT वा Switch मा पेस्ट गरी <strong>Save Flash</strong> (`save` / `write memory` / `commit`) गर्नुहोस्।
          </p>
        </section>

        {/* ==================== SECTION 5: ALL MODULES INSIDE-OUT ==================== */}
        <section className="space-y-4 print:break-before-page print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Cpu className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ५. सबै सेक्टरको भित्री विवरण (Inside-Out Modules Map)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              {
                title: 'Executive & Launch Sector',
                items: 'All-in-One Dashboard (IspExecutiveDashboard), ISP Command Center (IspCommandCenter), ISP Launch & Capacity Planner (IspLaunchHub)',
              },
              {
                title: 'Subscribers, Portal & Billing',
                items: 'Subscribers & Invoices (IspSubscriberManager), Client PPPoE Portal (ClientPppoePortal), Branch RADIUS & Roles (IspResellerRadiusManager), AD/BS Converter (AdBsDateConverter), eSewa/Khalti/Fonepay (NepalPaymentGatewayPanel)',
              },
              {
                title: 'Access, Core, TR-069 & IPTV',
                items: 'Dual-Stack PPPoE/IPoE Server, TR-069 / ACS (IspTr069AcsManager), Internet Data Pipeline (IspNetworkPipeline), IPTV Platform (IspIptvManager), IP Phone & Branch PBX (IspIpPhoneBranchHub), IPAM & CGNAT (IspIpamPlanner)',
              },
              {
                title: 'OLT, Switch, BNG & Firewall',
                items: 'Simple GUI Center, Chassis View, VLAN Manager, ONT Manager, DBA Profile Manager, Switch Port Manager, BNG Service Manager, NAT/CGNAT Manager, MikroTik Split NAS/NAT, ISP Firewall Manager, CLI Terminal',
              },
              {
                title: 'NOC, CCTV/FTP, Optical & HR',
                items: 'Link/Ping/Optical Monitor, CCTV Camera Fleet + FTP/SFTP + Watch Live (IspCctvFtpManager), Optical Calculators (IspCalculators), Fault Tickets, Hardware/CPE Inventory, Employees & Nepal Payroll',
              },
              {
                title: 'Comms, AI, Docker & Help',
                items: 'Real-Time Employee & Branch Chat (IspEmployeeChat), SMS/WhatsApp/Email Hub, Voice AI Assistant, API Reference, Docker UI Dashboard, Help Center, Drive Backup & Sync, This Printable PDF Blueprint',
              },
            ].map((s) => (
              <div key={s.title} className="border border-slate-200 rounded-xl p-4 bg-white space-y-1.5">
                <div className="font-semibold text-slate-900">{s.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{s.items}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== SECTION 6: API & SECURITY ==================== */}
        <section className="space-y-4 print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <ShieldCheck className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ६. API रूट र सुरक्षा आर्किटेक्चर (server.ts Safeguards)
            </h2>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-slate-100 text-slate-900 border-b border-slate-200">
                <tr>
                  <th className="p-2.5 font-semibold w-44">API सेक्टर</th>
                  <th className="p-2.5 font-semibold">लाइभ Endpoints</th>
                  <th className="p-2.5 font-semibold w-48">सुरक्षा / Auth स्थिति</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {API_ROUTES_TABLE.map((r) => (
                  <tr key={r.group} className="align-top">
                    <td className="p-2.5 font-semibold text-slate-900">{r.group}</td>
                    <td className="p-2.5 font-mono text-[10px] text-slate-700">{r.routes}</td>
                    <td className="p-2.5 text-slate-600">{r.auth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
            <div className="p-3 border border-emerald-200 bg-emerald-50 rounded-lg space-y-1">
              <div className="font-semibold text-emerald-900 flex items-center gap-1"><Lock className="w-3.5 h-3.5" /> Auth &amp; Secrets</div>
              <p className="text-emerald-800">scrypt पासवर्ड ह्यास, TOTP 2FA, रिकभरी की; राउटर/ACS/SIP/CCTV/FTP पासवर्ड कहिल्यै `localStorage` वा सर्भर फाइलमा सेभ हुँदैनन्।</p>
            </div>
            <div className="p-3 border border-sky-200 bg-sky-50 rounded-lg space-y-1">
              <div className="font-semibold text-sky-900 flex items-center gap-1"><Server className="w-3.5 h-3.5" /> Network &amp; SSRF Guard</div>
              <p className="text-sky-800">लूपब्याक (`127.*`) र क्लाउड मेटाडाटा (`169.254.*`) सदा ब्लक; `ALLOW_PRIVATE_LAN_PROBES=false` हुँदा क्लाउडबाट LAN स्क्यान रोकिन्छ।</p>
            </div>
            <div className="p-3 border border-slate-300 bg-slate-50 rounded-lg space-y-1">
              <div className="font-semibold text-slate-900 flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> HTTP Headers &amp; Limits</div>
              <p className="text-slate-700">`X-Content-Type-Options: nosniff`, `Cache-Control: no-store` (`/api/*`), १२८ KB JSON लिमिट, र सफा JSON `400/413/404` रेस्पोन्स।</p>
            </div>
          </div>
        </section>

        {/* ==================== SECTION 7: GO-LIVE DEPLOYMENT CHECKLIST ==================== */}
        <section className="space-y-4 print:break-before-page print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Wrench className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ७. पूरै लाइभ चलाउन के-के गर्नुपर्छ? (Deployment &amp; Hardware Checklist)
            </h2>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="p-2.5 font-semibold w-64">.env वेरिएबल</th>
                  <th className="p-2.5 font-semibold w-36">सेक्टर</th>
                  <th className="p-2.5 font-semibold">किन आवश्यक छ?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ENV_TABLE.map((e) => (
                  <tr key={e.key} className="odd:bg-white even:bg-slate-50">
                    <td className="p-2.5 font-mono text-[10px] font-semibold text-slate-900">{e.key}</td>
                    <td className="p-2.5 text-slate-700">{e.scope}</td>
                    <td className="p-2.5 text-slate-600">{e.needed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50">
              <div className="font-semibold text-slate-900">A. Ubuntu / Docker मा लोकल अफिस सर्भर सेटअप</div>
              <pre className="p-3 rounded-lg bg-slate-950 text-emerald-300 text-[10px] font-mono overflow-x-auto leading-relaxed">{`# 1. Install or upgrade via bundled script
bash install.sh --docker

# 2. Configure .env (chmod 600 .env)
TRUST_PROXY=true
ALLOW_PRIVATE_LAN_PROBES=true
GEMINI_API_KEY=<YOUR_KEY>

# 3. Run stack with optional Portainer Docker UI
docker compose --profile docker-ui up -d --build
# App: http://localhost:3000 | Portainer: 127.0.0.1:9443`}</pre>
            </div>
            <div className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50">
              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-rose-700" />
                B. CCTV, IP Phone &amp; Real Hardware Roadmap
              </div>
              <ul className="text-[11px] text-slate-700 space-y-1.5 list-disc list-inside leading-relaxed">
                <li><strong>CCTV लाइभ (RTSP → Web):</strong> लोकल सर्भरमा <strong>MediaMTX</strong> चलाएर RTSP लाई HLS (`/index.m3u8`) वा WebRTC मा बदल्नुहोस् अनि <strong>Watch Live</strong> मा पेस्ट गर्नुहोस्।</li>
                <li><strong>CCTV FTP/SFTP स्टोरेज:</strong> `atmoz/sftp` (Port 22) वा `fauria/vsftpd` (Port 21) कन्टेनर चलाएर ३०-दिनको क्रोन रिटेन्सन राख्नुहोस्।</li>
                <li><strong>OLT/Switch/MikroTik डाइरेक्ट पुस:</strong> लोकल `server.ts` मा `ssh2`, `node-routeros` र `net-snmp` ड्राइभर जोडेर सिधै CLI कमान्ड पठाउने र Rx optical पावर पढ्ने रूट थप्नुहोस्।</li>
                <li><strong>IP Phone (Live Call):</strong> अफिसमा FreePBX/Asterisk चलाएर `jssip` / `sip.js` (WebRTC) जोड्दा ब्राउजरबाटै एक्सटेन्सन कल चल्छ।</li>
              </ul>
            </div>
          </div>
        </section>

        {/* ==================== SECTION 8: TROUBLESHOOTING & OPTICAL REFERENCE ==================== */}
        <section className="space-y-4 print:break-inside-avoid">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Server className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              ८. अप्टिकल पावर मानक र सामान्य समस्या समाधान (Troubleshooting)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px]">
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-900 text-white px-3 py-2 font-semibold">GPON / EPON Optical Rx Power Guide</div>
              <table className="w-full text-left divide-y divide-slate-200">
                <tbody className="divide-y divide-slate-200">
                  <tr><td className="p-2 font-mono font-semibold text-amber-700">&gt; -8 dBm</td><td className="p-2">अत्यधिक सिग्नल — Optical Attenuator लगाउनुहोस्</td></tr>
                  <tr className="bg-emerald-50"><td className="p-2 font-mono font-semibold text-emerald-800">-8 to -22 dBm</td><td className="p-2">उत्कृष्ट (Healthy / Ideal Range)</td></tr>
                  <tr><td className="p-2 font-mono font-semibold text-amber-700">-23 to -26 dBm</td><td className="p-2">कमजोर — Splice, Connector वा Bending जाँच्नुहोस्</td></tr>
                  <tr className="bg-red-50"><td className="p-2 font-mono font-semibold text-red-800">&lt; -27 dBm / LOS</td><td className="p-2">फाइबर कट / High Loss — OTDR वा Visual Fault Locator प्रयोग गर्नुहोस्</td></tr>
                </tbody>
              </table>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-slate-900 text-white px-3 py-2 font-semibold">Common Issues &amp; Exact Fixes</div>
              <table className="w-full text-left divide-y divide-slate-200">
                <tbody className="divide-y divide-slate-200">
                  <tr><td className="p-2 font-mono font-semibold">HTTP 401</td><td className="p-2">Chat/CCTV प्रयोग गर्नुअघि Admin/Operator लगइन गर्नुहोस्</td></tr>
                  <tr><td className="p-2 font-mono font-semibold">Cloud LAN Block</td><td className="p-2">लोकल सर्भरमा `ALLOW_PRIVATE_LAN_PROBES=true` सेट गर्नुहोस्</td></tr>
                  <tr><td className="p-2 font-mono font-semibold">RTSP Not Playing</td><td className="p-2">VLC/ffplay मा खोल्नुहोस् वा MediaMTX बाट HTTP/HLS मा बदल्नुहोस्</td></tr>
                  <tr><td className="p-2 font-mono font-semibold">Payment Sandbox</td><td className="p-2">`.env` मा वास्तविक eSewa/Khalti/Fonepay मर्चेन्ट कि सेट गर्नुहोस्</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <footer className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-[10px] text-slate-600">
            <span className="font-semibold text-slate-900">
              © {new Date().getFullYear()} Mitendra Prasai · Designed &amp; Owned by Mitendra Prasai (All Rights Reserved)
            </span>
            <span>
              यो सफ्टवेयर मितेन्द्र प्रसाईले डिजाइन गरेको हो — सम्पूर्ण स्वामित्व मितेन्द्र प्रसाईमा निहित छ।
            </span>
          </footer>
        </section>
      </article>
    </div>
  );
}
