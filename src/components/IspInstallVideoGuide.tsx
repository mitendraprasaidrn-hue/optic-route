import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';

type TrackId = 'windows-xampp' | 'linux' | 'docker-cctv';

interface VideoScene {
  id: string;
  durationSec: number;
  titleEn: string;
  titleNe: string;
  subtitleEn: string;
  subtitleNe: string;
  command: string;
  terminalLines: string[];
  visualBadge: string;
  checkNoteEn: string;
  checkNoteNe: string;
}

interface InstallTrack {
  id: TrackId;
  label: string;
  sublabel: string;
  scenes: VideoScene[];
}

const INSTALL_TRACKS: InstallTrack[] = [
  {
    id: 'windows-xampp',
    label: 'Windows + XAMPP',
    sublabel: '6 scenes · Full backend + Apache proxy',
    scenes: [
      {
        id: 'wx-1',
        durationSec: 8,
        titleEn: 'Install XAMPP & Node.js 22 LTS',
        titleNe: 'XAMPP र Node.js 22 LTS इन्स्टल गर्नुहोस्',
        subtitleEn: 'Install XAMPP to C:\\xampp and Node.js 22 LTS (check "Add to PATH") so the backend server can run.',
        subtitleNe: 'C:\\xampp मा XAMPP र nodejs.org बाट Node.js 22 LTS (Add to PATH टिक लगाएर) इन्स्टल गर्नुहोस्।',
        command: 'node -v && npm -v',
        terminalLines: [
          'C:\\> node -v',
          'v22.24.0',
          'C:\\> npm -v',
          '10.9.2',
          '[OK] Node.js 22 LTS ready for OptiRoute server.ts',
        ],
        visualBadge: 'STEP 1 / 6 · PREREQUISITES',
        checkNoteEn: 'MySQL is NOT required — only Apache module in XAMPP.',
        checkNoteNe: 'MySQL स्टार्ट गर्नु पर्दैन — XAMPP को Apache मात्र चाहिन्छ।',
      },
      {
        id: 'wx-2',
        durationSec: 7,
        titleEn: 'Place Project Outside htdocs',
        titleNe: 'प्रोजेक्ट C:\\xampp\\optiroute\\ मा राख्नुहोस्',
        subtitleEn: 'Extract OptiRoute into C:\\xampp\\optiroute\\ — never inside htdocs\\ so .env stays protected.',
        subtitleNe: 'पूरा फोल्डर C:\\xampp\\optiroute\\ मा राख्नुहोस् (htdocs भित्र नराख्नुहोस्, नत्र .env असुरक्षित हुन्छ)।',
        command: 'mkdir C:\\xampp\\optiroute && cd C:\\xampp\\optiroute',
        terminalLines: [
          'C:\\xampp\\optiroute\\',
          '  ├── server.ts',
          '  ├── package.json',
          '  ├── .env.example',
          '  ├── windows-start-xampp.bat',
          '  └── src\\  (React 19 + Tailwind v4)',
        ],
        visualBadge: 'STEP 2 / 6 · FOLDER SETUP',
        checkNoteEn: 'Keeping source code outside htdocs prevents public download of secrets.',
        checkNoteNe: 'htdocs बाहिर राख्दा पासवर्ड र .env फाइल ब्राउजरबाट डाउनलोड हुँदैन।',
      },
      {
        id: 'wx-3',
        durationSec: 9,
        titleEn: 'Create & Configure .env File',
        titleNe: '.env फाइल बनाएर पासवर्ड र LAN सेटिङ राख्नुहोस्',
        subtitleEn: 'Copy .env.example to .env, set Admin login, TRUST_PROXY=true, and ALLOW_PRIVATE_LAN_PROBES=true.',
        subtitleNe: '.env.example कपी गरी .env बनाउनुहोस् अनि Admin पासवर्ड, TRUST_PROXY=true र ALLOW_PRIVATE_LAN_PROBES=true राख्नुहोस्।',
        command: 'copy .env.example .env && notepad .env',
        terminalLines: [
          'ADMIN_USERNAME=admin',
          'ADMIN_PASSWORD=StrongPassword!2026',
          'TRUST_PROXY=true',
          'ALLOW_PRIVATE_LAN_PROBES=true',
          '# Optional: GEMINI_API_KEY, ESEWA_*, KHALTI_*, SMS_*',
        ],
        visualBadge: 'STEP 3 / 6 · ENVIRONMENT',
        checkNoteEn: 'ALLOW_PRIVATE_LAN_PROBES=true enables real LAN CCTV & FTP port tests.',
        checkNoteNe: 'ALLOW_PRIVATE_LAN_PROBES=true बाट अफिस LAN का रियल CCTV र FTP पोर्ट टेस्ट हुन्छन्।',
      },
      {
        id: 'wx-4',
        durationSec: 9,
        titleEn: 'Run windows-start-xampp.bat',
        titleNe: 'windows-start-xampp.bat डबल-क्लिक गर्नुहोस्',
        subtitleEn: 'Double-click the launcher script to install packages, build dist/, and start Express on port 3000.',
        subtitleNe: 'windows-start-xampp.bat चलाएपछि npm install र npm run build भई पोर्ट 3000 मा सर्भर स्टार्ट हुन्छ।',
        command: '.\\windows-start-xampp.bat',
        terminalLines: [
          '[OK] Found Node.js v22.24.0',
          '[INFO] Installing dependencies...',
          '[INFO] Building production frontend (vite build)...',
          '[STARTING] OptiRoute server on http://127.0.0.1:3000',
          'Server running on http://localhost:3000',
        ],
        visualBadge: 'STEP 4 / 6 · START BACKEND',
        checkNoteEn: 'Keep this command window open while using XAMPP.',
        checkNoteNe: 'XAMPP चलाउन्जेल यो कालो विन्डो बन्द नगर्नुहोस्।',
      },
      {
        id: 'wx-5',
        durationSec: 10,
        titleEn: 'Enable XAMPP Apache Reverse Proxy',
        titleNe: 'XAMPP Apache मा Reverse Proxy अन गर्नुहोस्',
        subtitleEn: 'Uncomment mod_proxy, mod_proxy_http, mod_headers in httpd.conf and paste VirtualHost into httpd-vhosts.conf.',
        subtitleNe: 'httpd.conf मा mod_proxy / mod_proxy_http / mod_headers अन गरी httpd-vhosts.conf मा VirtualHost पेस्ट गर्नुहोस्।',
        command: 'notepad C:\\xampp\\apache\\conf\\extra\\httpd-vhosts.conf',
        terminalLines: [
          '<VirtualHost *:80>',
          '  ProxyPreserveHost On',
          '  ProxyPass /api/chat/stream http://127.0.0.1:3000/api/chat/stream flushpackets=on',
          '  ProxyPass / http://127.0.0.1:3000/',
          '  ProxyPassReverse / http://127.0.0.1:3000/',
          '</VirtualHost>',
        ],
        visualBadge: 'STEP 5 / 6 · APACHE PROXY',
        checkNoteEn: 'flushpackets=on keeps real-time Employee Chat (SSE) instant.',
        checkNoteNe: 'flushpackets=on राख्दा Employee Live Chat तुरुन्तै अपडेट हुन्छ।',
      },
      {
        id: 'wx-6',
        durationSec: 8,
        titleEn: 'Start Apache & Open OptiRoute',
        titleNe: 'Apache Start गरी http://localhost/ खोल्नुहोस्',
        subtitleEn: 'Start Apache in XAMPP Control Panel, open http://localhost/, and sign in to use every live module.',
        subtitleNe: 'XAMPP Control Panel बाट Apache स्टार्ट गर्नुहोस्, ब्राउजरमा http://localhost/ खोल्नुहोस् र लगइन गर्नुहोस्।',
        command: 'start http://localhost/',
        terminalLines: [
          '[XAMPP] Apache (Port 80)        -> RUNNING',
          '[Node]  server.ts (Port 3000)   -> RUNNING',
          'GET http://localhost/           -> 200 OK',
          'GET /api/admin-auth/status      -> 200 OK',
          '[READY] Auth, 2FA, Chat, CCTV/FTP & PDF Blueprint live!',
        ],
        visualBadge: 'STEP 6 / 6 · LIVE READY',
        checkNoteEn: 'Open TCP Port 80 in Windows Firewall for office LAN PCs.',
        checkNoteNe: 'अफिसका अरू PC बाट चलाउन Windows Firewall मा Port 80 मात्र खोल्नुहोस्।',
      },
    ],
  },
  {
    id: 'linux',
    label: 'Linux / Ubuntu',
    sublabel: '4 scenes · Automated install.sh + Nginx',
    scenes: [
      {
        id: 'ln-1',
        durationSec: 7,
        titleEn: 'Upload Project & Prepare Ubuntu',
        titleNe: 'Ubuntu सर्भरमा प्रोजेक्ट राख्नुहोस्',
        subtitleEn: 'SSH into your Ubuntu 22.04/24.04 server and copy the OptiRoute folder to /opt/optiroute.',
        subtitleNe: 'Ubuntu सर्भरमा SSH गरी OptiRoute फोल्डर /opt/optiroute मा राख्नुहोस्।',
        command: 'cd /opt/optiroute && ls -la',
        terminalLines: [
          'root@noc-srv:/opt/optiroute# ls -la',
          'install.sh  nginx.optiroute.conf  server.ts  package.json',
          '[OK] Ready for automated installation',
        ],
        visualBadge: 'STEP 1 / 4 · PREPARE SERVER',
        checkNoteEn: 'Supports fresh install and safe --upgrade preserving .env.',
        checkNoteNe: 'नयाँ इन्स्टल र पुरानो .env जोगाउँदै --upgrade दुवै चल्छ।',
      },
      {
        id: 'ln-2',
        durationSec: 9,
        titleEn: 'Run Automated install.sh',
        titleNe: 'install.sh चलाउनुहोस् (Node 22 + PM2 + Nginx)',
        subtitleEn: 'One script installs Node.js 22, PM2, Nginx, builds dist/, locks .env permissions (chmod 600), and starts.',
        subtitleNe: 'एउटै स्क्रिप्टले Node.js 22, PM2, Nginx, बिल्ड र chmod 600 .env सेटअप आफैं गर्छ।',
        command: 'sudo bash install.sh noc.yourisp.com.np',
        terminalLines: [
          '[1/5] Installing Node.js 22 LTS & PM2...',
          '[2/5] Setting TRUST_PROXY=true & chmod 600 .env',
          '[3/5] Running npm install && npm run build',
          '[4/5] Configuring hardened Nginx reverse proxy',
          '[5/5] Health check /api/admin-auth/status -> 200 OK',
        ],
        visualBadge: 'STEP 2 / 4 · AUTO INSTALL',
        checkNoteEn: 'Nginx hides server version and adds nosniff + Referrer-Policy.',
        checkNoteNe: 'Nginx मा सुरक्षा हेडर र १ MB लिमिट स्वचालित रूपमा सेट हुन्छ।',
      },
      {
        id: 'ln-3',
        durationSec: 8,
        titleEn: 'Enable LAN Probing (Office Servers Only)',
        titleNe: 'अफिस LAN सर्भरमा मात्र TCP प्रोब खोल्नुहोस्',
        subtitleEn: 'Add ALLOW_PRIVATE_LAN_PROBES=true in .env so CCTV cameras and FTP servers on 10.x / 192.168.x respond.',
        subtitleNe: 'रियल CCTV र FTP पोर्ट चेक गर्न अफिस सर्भरको .env मा ALLOW_PRIVATE_LAN_PROBES=true राख्नुहोस्।',
        command: 'sudo pm2 restart optiroute --update-env',
        terminalLines: [
          'TRUST_PROXY=true',
          'ALLOW_PRIVATE_LAN_PROBES=true',
          '[PM2] optiroute restarted cleanly (PID 4182)',
          '[OK] Local LAN TCP port probes active',
        ],
        visualBadge: 'STEP 3 / 4 · LOCAL LAN MODE',
        checkNoteEn: 'Keep ALLOW_PRIVATE_LAN_PROBES=false on public VPS/cloud hosts.',
        checkNoteNe: 'पब्लिक क्लाउड VPS मा चाहिँ यो false नै राख्नुहोस्।',
      },
      {
        id: 'ln-4',
        durationSec: 7,
        titleEn: 'Safe Future Upgrades',
        titleNe: 'पछि अपडेट गर्न --upgrade चलाउनुहोस्',
        subtitleEn: 'Pull new files and run --upgrade; your .env secrets stay untouched and health checks run automatically.',
        subtitleNe: 'नयाँ अपडेट आएपछि --upgrade चलाउँदा पुरानो .env नबिग्रिकन सुरक्षित अपडेट हुन्छ।',
        command: 'sudo bash install.sh --upgrade noc.yourisp.com.np',
        terminalLines: [
          '[OK] Preserving existing .env (chmod 600)',
          '[OK] Rebuilding production bundle...',
          '[OK] PM2 reload complete (zero-downtime)',
          '[OK] Health check passed -> HTTP 200',
        ],
        visualBadge: 'STEP 4 / 4 · UPGRADE',
        checkNoteEn: 'Verify live status inside Docker UI Dashboard or Help Center.',
        checkNoteNe: 'अपडेट पछि Docker UI Dashboard बाट लाइभ हेल्थ चेक गर्नुहोस्।',
      },
    ],
  },
  {
    id: 'docker-cctv',
    label: 'Docker + CCTV Live',
    sublabel: '4 scenes · Container UI + MediaMTX + SFTP',
    scenes: [
      {
        id: 'dk-1',
        durationSec: 8,
        titleEn: 'Start OptiRoute in Docker',
        titleNe: 'Docker Compose बाट OptiRoute चलाउनुहोस्',
        subtitleEn: 'Runs as non-root node user with 512MB limit, no-new-privileges, and automatic healthchecks.',
        subtitleNe: 'नन-रुट node युजर, हेल्थचेक र सुरक्षासहित कन्टेनर स्टार्ट हुन्छ।',
        command: 'docker compose up -d --build',
        terminalLines: [
          'Building optiroute (USER node)...',
          '✔ Container optiroute-console  Started',
          '✔ Healthcheck /api/admin-auth/status -> healthy',
        ],
        visualBadge: 'STEP 1 / 4 · DOCKER APP',
        checkNoteEn: 'App responds immediately on http://localhost:3000.',
        checkNoteNe: 'http://localhost:3000 मा तुरुन्तै खुल्छ।',
      },
      {
        id: 'dk-2',
        durationSec: 8,
        titleEn: 'Optional Portainer Docker UI',
        titleNe: 'Portainer Docker UI (सुरक्षित लोकलहोस्ट मात्र)',
        subtitleEn: 'Launch the docker-ui profile bound strictly to 127.0.0.1:9443 — never exposed to the public internet.',
        subtitleNe: 'Portainer CE केवल 127.0.0.1:9443 मा चल्छ ताकि पब्लिक इन्टरनेटबाट सुरक्षित रहोस्।',
        command: 'docker compose --profile docker-ui up -d',
        terminalLines: [
          '✔ Container portainer  Started',
          'Port binding: 127.0.0.1:9443 -> 9443/tcp',
          'SSH tunnel: ssh -L 9443:127.0.0.1:9443 user@server',
        ],
        visualBadge: 'STEP 2 / 4 · DOCKER UI',
        checkNoteEn: 'Export custom compose files anytime from Docker UI Dashboard.',
        checkNoteNe: 'Docker UI Dashboard बाट कन्फिग डाउनलोड गर्न सकिन्छ।',
      },
      {
        id: 'dk-3',
        durationSec: 8,
        titleEn: 'Start CCTV SFTP/FTP Storage Server',
        titleNe: 'CCTV रेकर्डिङको लागि SFTP/FTP सर्भर चलाउनुहोस्',
        subtitleEn: 'Deploy atmoz/sftp (encrypted Port 22) or use FileZilla Server in XAMPP for isolated VLAN 500 storage.',
        subtitleNe: 'Encrypted SFTP (Port 22) को लागि atmoz/sftp वा XAMPP को FileZilla Server अन गर्नुहोस्।',
        command: 'docker run -d --name cctv-sftp -p 2222:22 -v ./rec:/home/cctv/recordings atmoz/sftp cctv:<PASS>:1001',
        terminalLines: [
          '✔ Container cctv-sftp Started (Port 2222 -> 22)',
          'Volume mounted: ./rec -> /home/cctv/recordings',
          'Cron retention: find /srv/rec -mtime +30 -delete',
        ],
        visualBadge: 'STEP 3 / 4 · FTP STORAGE',
        checkNoteEn: 'Isolate cameras on VLAN 500 with WAN blocked.',
        checkNoteNe: 'CCTV क्यामेरालाई VLAN 500 मा राखेर इन्टरनेट ब्लक गर्नुहोस्।',
      },
      {
        id: 'dk-4',
        durationSec: 9,
        titleEn: 'Convert RTSP → Browser Watch Live (MediaMTX)',
        titleNe: 'MediaMTX बाट RTSP क्यामेरा ब्राउजरमा लाइभ हेर्नुहोस्',
        subtitleEn: 'Run MediaMTX locally to convert ANY brand RTSP feed into HTTP HLS (/index.m3u8) for the Watch Live modal.',
        subtitleNe: 'कुनै पनि ब्रान्डको RTSP क्यामेरालाई MediaMTX बाट HLS (/index.m3u8) मा बदली Watch Live मा हेर्नुहोस्।',
        command: 'docker run -d --name mediamtx -p 8888:8888 -v ./mediamtx.yml:/mediamtx.yml bluenviron/mediamtx',
        terminalLines: [
          '[MediaMTX] Listening HLS on http://127.0.0.1:8888',
          '[RTSP]     rtsp://10.60.0.101:554/Streaming/Channels/102',
          '[HLS URL]  http://127.0.0.1:8888/hq-noc-rack-01/index.m3u8',
          '[READY]    Click "Use MediaMTX URL" inside Watch Live!',
        ],
        visualBadge: 'STEP 4 / 4 · WATCH LIVE',
        checkNoteEn: 'Generate ready-made mediamtx.yml inside CCTV, FTP & Watch Live.',
        checkNoteNe: 'CCTV पेजको RTSP→Web ट्याबबाट mediamtx.yml सिधै डाउनलोड गर्नुहोस्।',
      },
    ],
  },
];

export function IspInstallVideoGuide() {
  const [trackId, setTrackId] = useState<TrackId>('windows-xampp');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [lang, setLang] = useState<'ne' | 'en'>('ne');
  const [voiceOn, setVoiceOn] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const track = useMemo(
    () => INSTALL_TRACKS.find((t) => t.id === trackId) ?? INSTALL_TRACKS[0],
    [trackId]
  );
  const scene = track.scenes[sceneIdx] ?? track.scenes[0];

  // Auto-advance simulated video timeline
  useEffect(() => {
    if (!playing) return;
    const tickMs = 100;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + (tickMs / 1000) * speed;
        if (next >= scene.durationSec) {
          if (sceneIdx + 1 < track.scenes.length) {
            setSceneIdx(sceneIdx + 1);
          } else {
            setPlaying(false);
          }
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [playing, scene.durationSec, sceneIdx, speed, track.scenes.length]);

  // Optional browser speech narration on scene change
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (!voiceOn || !playing) return;
    try {
      const utter = new SpeechSynthesisUtterance(
        lang === 'ne' ? `${scene.titleEn}. ${scene.subtitleEn}` : `${scene.titleEn}. ${scene.subtitleEn}`
      );
      utter.rate = Math.min(Math.max(speed, 0.75), 1.5);
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech errors
    }
    return () => {
      try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
    };
  }, [lang, playing, scene.subtitleEn, scene.titleEn, sceneIdx, speed, voiceOn]);

  function selectTrack(id: TrackId) {
    setTrackId(id);
    setSceneIdx(0);
    setElapsedSec(0);
    setPlaying(false);
  }

  function jumpScene(idx: number) {
    const clamped = Math.max(0, Math.min(idx, track.scenes.length - 1));
    setSceneIdx(clamped);
    setElapsedSec(0);
  }

  async function copyCommand(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  const progressPct = Math.min(100, (elapsedSec / Math.max(scene.durationSec, 1)) * 100);
  const visibleLinesCount = playing
    ? Math.max(1, Math.ceil((progressPct / 100) * scene.terminalLines.length))
    : scene.terminalLines.length;

  return (
    <div className="space-y-6 max-w-[1320px] mx-auto">
      {/* Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Video className="w-3.5 h-3.5" />
            Interactive Step-by-Step Install Video
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Install Video Guide — Windows XAMPP, Linux &amp; Docker
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            {lang === 'ne'
              ? 'Play थिचेर हरेक चरणको एनिमेटेड डेमो हेर्नुहोस्, नेपाली वा English सबटाइटल बदल्नुहोस्, र तलबाट कमान्ड सिधै Copy गर्नुहोस्।'
              : 'Press Play to watch each step animated with live terminal demos, switch Nepali/English subtitles, and copy exact commands.'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setLang('ne')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${lang === 'ne' ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}
          >
            नेपाली
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${lang === 'en' ? 'bg-white text-slate-900' : 'bg-white/10 text-slate-200 hover:bg-white/20'}`}
          >
            English
          </button>
        </div>
      </div>

      {/* Track Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {INSTALL_TRACKS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTrack(t.id)}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
              t.id === track.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
            }`}
          >
            <div className="text-sm font-semibold">{t.label}</div>
            <div className={`text-[11px] mt-0.5 ${t.id === track.id ? 'text-slate-300' : 'text-slate-500'}`}>
              {t.sublabel}
            </div>
          </button>
        ))}
      </div>

      {/* Cinema Video Stage */}
      <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-lg">
        {/* Visual Screen */}
        <div className="p-6 sm:p-8 min-h-[340px] flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded bg-rose-700/90 text-white text-[10px] font-mono font-semibold tracking-wider">
              {scene.visualBadge}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {track.label} · Scene {sceneIdx + 1} / {track.scenes.length}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                {lang === 'ne' ? scene.titleNe : scene.titleEn}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {lang === 'ne' ? scene.subtitleNe : scene.subtitleEn}
              </p>
              <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-xs text-emerald-200">
                {lang === 'ne' ? scene.checkNoteNe : scene.checkNoteEn}
              </div>
            </div>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-800/80 flex items-center justify-between text-[11px] text-slate-300 font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  Live Setup Preview
                </span>
                <button
                  type="button"
                  onClick={() => void copyCommand(scene.id, scene.command)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
                >
                  {copiedKey === scene.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === scene.id ? 'Copied' : 'Copy Cmd'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-emerald-300 leading-relaxed min-h-[165px] overflow-x-auto whitespace-pre-wrap">
                {scene.terminalLines.slice(0, visibleLinesCount).join('\n')}
                {playing && <span className="animate-pulse text-amber-300"> ▌</span>}
              </pre>
            </div>
          </div>

          {/* Caption Bar */}
          <div className="text-center text-xs text-slate-200 bg-black/50 border border-white/10 rounded-lg px-4 py-2">
            <span className="font-mono text-amber-300">$ {scene.command}</span>
          </div>
        </div>

        {/* Scrubber & Controls */}
        <div className="bg-slate-900 border-t border-slate-800 px-5 py-3.5 space-y-3">
          {/* Scene Timeline Segments */}
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${track.scenes.length}, minmax(0, 1fr))` }}>
            {track.scenes.map((s, idx) => {
              const fill = idx < sceneIdx ? 100 : idx === sceneIdx ? progressPct : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpScene(idx)}
                  title={`${idx + 1}. ${s.titleEn}`}
                  className="h-2 rounded-full bg-slate-700 overflow-hidden cursor-pointer"
                >
                  <div className="h-full bg-rose-500 transition-all duration-100" style={{ width: `${fill}%` }} />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpScene(sceneIdx - 1)}
                disabled={sceneIdx === 0}
                className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                aria-label="Previous scene"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!playing && sceneIdx === track.scenes.length - 1 && elapsedSec === 0) {
                    setSceneIdx(0);
                  }
                  setPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {playing ? 'Pause' : 'Play Video'}
              </button>
              <button
                type="button"
                onClick={() => jumpScene(sceneIdx + 1)}
                disabled={sceneIdx === track.scenes.length - 1}
                className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                aria-label="Next scene"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSceneIdx(0);
                  setElapsedSec(0);
                  setPlaying(true);
                }}
                className="p-2 rounded-md bg-slate-800 hover:bg-slate-700 cursor-pointer"
                title="Replay from start"
                aria-label="Replay"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVoiceOn((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] cursor-pointer ${
                  voiceOn ? 'bg-emerald-700 border-emerald-600 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {voiceOn ? 'Voice On' : 'Voice Off'}
              </button>
              <select
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                aria-label="Playback speed"
                className="px-2 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-mono"
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.5}>1.5x</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Chapter List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {track.scenes.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              jumpScene(idx);
              setPlaying(true);
            }}
            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
              idx === sceneIdx
                ? 'bg-rose-50 border-rose-300'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-slate-500">
              <span>SCENE {idx + 1}</span>
              <span>{s.durationSec}s</span>
            </div>
            <div className="text-xs font-semibold text-slate-900">
              {lang === 'ne' ? s.titleNe : s.titleEn}
            </div>
            <div className="text-[11px] font-mono text-slate-600 truncate">$ {s.command}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
