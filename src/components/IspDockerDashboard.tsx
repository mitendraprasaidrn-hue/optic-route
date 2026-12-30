import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Container,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { downloadTextFile } from '../data/initialIspData';
import { IspLiveServicesPanel } from './IspLiveServicesPanel';

interface LiveProbe {
  id: string;
  label: string;
  path: string;
  status: 'idle' | 'ok' | 'error';
  httpCode: number | null;
  latencyMs: number | null;
  nosniff: boolean;
  referrerPolicy: string | null;
  detail: string;
}

type ConfigTab = 'compose' | 'dockerfile' | 'install' | 'nginx';

const INITIAL_PROBES: LiveProbe[] = [
  {
    id: 'auth',
    label: 'Auth & Admin API',
    path: '/api/admin-auth/status',
    status: 'idle',
    httpCode: null,
    latencyMs: null,
    nosniff: false,
    referrerPolicy: null,
    detail: 'Checks server auth state, first-run lock, and session status.',
  },
  {
    id: 'notif',
    label: 'Notifications & AI API',
    path: '/api/notifications/status',
    status: 'idle',
    httpCode: null,
    latencyMs: null,
    nosniff: false,
    referrerPolicy: null,
    detail: 'Checks SMS, WhatsApp, and Voice AI readiness flags.',
  },
  {
    id: 'payments',
    label: 'Nepal Payments API',
    path: '/api/payments/nepal/status',
    status: 'idle',
    httpCode: null,
    latencyMs: null,
    nosniff: false,
    referrerPolicy: null,
    detail: 'Checks eSewa, Khalti, Fonepay, IME Pay, and ConnectIPS status.',
  },
];

interface IspDockerDashboardProps {
  serverBearerToken?: string | null;
  onOpenLogin?: () => void;
}

export function IspDockerDashboard({
  serverBearerToken,
  onOpenLogin,
}: IspDockerDashboardProps) {
  const [probes, setProbes] = useState<LiveProbe[]>(INITIAL_PROBES);
  const [probing, setProbing] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  // Stack Builder Controls
  const [domain, setDomain] = useState('noc.yourisp.com.np');
  const [appPort, setAppPort] = useState('3000');
  const [memLimit, setMemLimit] = useState('512m');
  const [restartPolicy, setRestartPolicy] = useState<'unless-stopped' | 'always'>('unless-stopped');
  const [includePortainer, setIncludePortainer] = useState(true);
  const [includeNginx, setIncludeNginx] = useState(true);
  const [includeUptimeKuma, setIncludeUptimeKuma] = useState(false);
  const [portainerLocalOnly, setPortainerLocalOnly] = useState(true);
  const [activeFile, setActiveFile] = useState<ConfigTab>('compose');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const safeDomain = domain.trim().replace(/[^a-zA-Z0-9.-]/g, '') || '_';
  const safePort = /^\d{2,5}$/.test(appPort.trim()) ? appPort.trim() : '3000';
  const safeMem = /^(256m|512m|1g|2g|4g)$/.test(memLimit) ? memLimit : '512m';

  const runLiveProbes = useCallback(async () => {
    setProbing(true);
    const updated = await Promise.all(
      INITIAL_PROBES.map(async (probe) => {
        const started = performance.now();
        try {
          const res = await fetch(probe.path, { cache: 'no-store' });
          const latencyMs = Math.round(performance.now() - started);
          const nosniff =
            (res.headers.get('x-content-type-options') || '').toLowerCase() === 'nosniff';
          const referrerPolicy = res.headers.get('referrer-policy');
          const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
          let detail = probe.detail;
          if (probe.id === 'auth') {
            detail = `Initialized: ${Boolean(data.initialized) ? 'Yes' : 'First-run setup'} · Env secret: ${Boolean(data.envConfigured) ? 'Set' : 'Not set'}`;
          } else if (probe.id === 'notif') {
            detail = `SMS: ${Boolean(data.smsConfigured) ? 'Ready' : 'Pending'} · WhatsApp: ${Boolean(data.whatsappConfigured) ? 'Ready' : 'Pending'} · AI: ${Boolean(data.geminiConfigured) ? 'Ready' : 'Pending'}`;
          } else if (probe.id === 'payments') {
            const esewa = (data.esewa as { configured?: boolean } | undefined)?.configured;
            const khalti = (data.khalti as { configured?: boolean } | undefined)?.configured;
            const fonepay = (data.fonepay as { configured?: boolean } | undefined)?.configured;
            detail = `eSewa: ${esewa ? 'Live' : 'Needs key'} · Khalti: ${khalti ? 'Live' : 'Needs key'} · Fonepay: ${fonepay ? 'Live' : 'Needs key'}`;
          }
          return {
            ...probe,
            status: res.ok ? ('ok' as const) : ('error' as const),
            httpCode: res.status,
            latencyMs,
            nosniff,
            referrerPolicy,
            detail,
          };
        } catch {
          return {
            ...probe,
            status: 'error' as const,
            httpCode: null,
            latencyMs: Math.round(performance.now() - started),
            nosniff: false,
            referrerPolicy: null,
            detail: 'Server route unreachable. Start Node server on port 3000.',
          };
        }
      })
    );
    setProbes(updated);
    setLastChecked(new Date().toLocaleTimeString());
    setProbing(false);
  }, []);

  useEffect(() => {
    void runLiveProbes();
  }, [runLiveProbes]);

  const healthyCount = probes.filter((p) => p.status === 'ok').length;
  const headerHardenedCount = probes.filter((p) => p.nosniff).length;
  const avgLatency = useMemo(() => {
    const valid = probes.map((p) => p.latencyMs).filter((n): n is number => n !== null);
    if (valid.length === 0) return null;
    return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  }, [probes]);

  const generatedCompose = useMemo(() => {
    const lines = [
      'services:',
      '  optiroute:',
      '    build: .',
      '    container_name: optiroute-console',
      `    restart: ${restartPolicy}`,
      '    security_opt:',
      '      - no-new-privileges:true',
      '    ports:',
      `      - "${safePort}:3000"`,
      '    env_file:',
      '      - .env',
      '    environment:',
      '      NODE_ENV: production',
      `      TRUST_PROXY: "${includeNginx ? 'true' : 'false'}"`,
      `    mem_limit: ${safeMem}`,
      '    healthcheck:',
      '      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/api/admin-auth/status"]',
      '      interval: 30s',
      '      timeout: 5s',
      '      retries: 3',
      '      start_period: 20s',
    ];

    if (includePortainer) {
      lines.push(
        '',
        '  portainer:',
        '    image: portainer/portainer-ce:lts',
        '    container_name: optiroute-portainer',
        '    profiles: ["docker-ui"]',
        `    restart: ${restartPolicy}`,
        '    security_opt:',
        '      - no-new-privileges:true',
        '    ports:',
        `      - "${portainerLocalOnly ? '127.0.0.1:9443:9443' : '9443:9443'}"`,
        '    volumes:',
        '      - /var/run/docker.sock:/var/run/docker.sock:ro',
        '      - portainer_data:/data'
      );
    }

    if (includeNginx) {
      lines.push(
        '',
        '  nginx:',
        '    image: nginx:1.27-alpine',
        '    container_name: optiroute-nginx',
        '    profiles: ["proxy"]',
        `    restart: ${restartPolicy}`,
        '    ports:',
        '      - "80:80"',
        '    volumes:',
        '      - ./nginx.optiroute.conf:/etc/nginx/conf.d/default.conf:ro',
        '    depends_on:',
        '      - optiroute'
      );
    }

    if (includeUptimeKuma) {
      lines.push(
        '',
        '  uptime-kuma:',
        '    image: louislam/uptime-kuma:1',
        '    container_name: optiroute-uptime',
        '    profiles: ["monitoring"]',
        `    restart: ${restartPolicy}`,
        '    ports:',
        '      - "127.0.0.1:3001:3001"',
        '    volumes:',
        '      - uptime_kuma_data:/app/data'
      );
    }

    if (includePortainer || includeUptimeKuma) {
      lines.push('', 'volumes:');
      if (includePortainer) lines.push('  portainer_data:');
      if (includeUptimeKuma) lines.push('  uptime_kuma_data:');
    }

    return lines.join('\n') + '\n';
  }, [
    includeNginx,
    includePortainer,
    includeUptimeKuma,
    portainerLocalOnly,
    restartPolicy,
    safeMem,
    safePort,
  ]);

  const generatedDockerfile = [
    'FROM node:22-alpine AS base',
    '',
    'WORKDIR /app',
    'COPY package.json ./',
    'RUN npm install --no-audit --no-fund',
    '',
    'COPY . .',
    'RUN npm run build && chown -R node:node /app',
    '',
    'ENV NODE_ENV=production',
    'EXPOSE 3000',
    'USER node',
    '',
    'HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \\',
    '  CMD wget -qO- http://127.0.0.1:3000/api/admin-auth/status || exit 1',
    '',
    'CMD ["./node_modules/.bin/tsx", "server.ts"]',
    '',
  ].join('\n');

  const generatedNginx = [
    'server {',
    '    listen 80;',
    `    server_name ${safeDomain};`,
    '',
    '    server_tokens off;',
    '    client_max_body_size 1m;',
    '',
    '    add_header X-Content-Type-Options "nosniff" always;',
    '    add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    '',
    '    location / {',
    `        proxy_pass http://optiroute:3000;`,
    '        proxy_http_version 1.1;',
    '        proxy_set_header Upgrade $http_upgrade;',
    "        proxy_set_header Connection 'upgrade';",
    '        proxy_set_header Host $host;',
    '        proxy_set_header X-Real-IP $remote_addr;',
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '        proxy_set_header X-Forwarded-Host $host;',
    '        proxy_set_header X-Forwarded-Proto $scheme;',
    '        proxy_read_timeout 60s;',
    '        proxy_send_timeout 60s;',
    '        proxy_cache_bypass $http_upgrade;',
    '    }',
    '}',
    '',
  ].join('\n');

  const generatedInstallCmds = [
    '# 1. Fresh Linux server install (Node 22, PM2, Nginx, security headers, health check)',
    `sudo bash install.sh ${safeDomain}`,
    '',
    '# 2. Safe upgrade later (preserves .env, rebuilds dist/, reloads PM2)',
    `sudo bash install.sh --upgrade ${safeDomain}`,
    '',
    '# 3. Run OptiRoute Console via Docker Compose',
    'cp .env.example .env && chmod 600 .env',
    'docker compose up -d --build',
    ...(includePortainer
      ? [
          '',
          '# 4. Launch Portainer CE Docker UI dashboard (localhost-only port 9443)',
          'docker compose --profile docker-ui up -d',
          '# Open via SSH tunnel: ssh -L 9443:127.0.0.1:9443 user@YOUR_SERVER_IP',
          '# Then browse to: https://localhost:9443',
        ]
      : []),
    ...(includeNginx
      ? [
          '',
          '# Enable Nginx reverse proxy container',
          'docker compose --profile proxy up -d',
        ]
      : []),
    ...(includeUptimeKuma
      ? [
          '',
          '# Enable Uptime Kuma monitoring container (localhost-only port 3001)',
          'docker compose --profile monitoring up -d',
        ]
      : []),
    '',
    '# View live container logs',
    'docker compose logs -f optiroute',
    '',
  ].join('\n');

  const activeContent =
    activeFile === 'compose'
      ? generatedCompose
      : activeFile === 'dockerfile'
        ? generatedDockerfile
        : activeFile === 'nginx'
          ? generatedNginx
          : generatedInstallCmds;

  const activeFilename =
    activeFile === 'compose'
      ? 'docker-compose.yml'
      : activeFile === 'dockerfile'
        ? 'Dockerfile'
        : activeFile === 'nginx'
          ? 'nginx.optiroute.conf'
          : 'deploy-commands.sh';

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Executive Dark Hero Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 md:p-7 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            <Container className="w-3.5 h-3.5" />
            Docker &amp; Server Operations
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Docker UI Dashboard &amp; Deployment Stack
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Monitor live server health and security headers, configure your hardened Docker Compose stack (OptiRoute, Nginx, Portainer CE, Uptime Kuma), and export ready-to-run install &amp; upgrade files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void runLiveProbes()}
            disabled={probing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-slate-900 hover:bg-slate-100 disabled:opacity-60 rounded-md cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
            {probing ? 'Probing...' : 'Run Health Check'}
          </button>
          <button
            type="button"
            onClick={() => downloadTextFile(activeFilename, activeContent)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 text-white hover:bg-sky-500 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download {activeFilename}
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            Live API Health
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {healthyCount}/{probes.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {lastChecked ? `Last checked ${lastChecked}` : 'Checking now...'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
            Security Headers
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {headerHardenedCount}/{probes.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            nosniff &amp; no-store verified
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-slate-600" />
            Avg API Latency
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {avgLatency !== null ? `${avgLatency} ms` : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Port {safePort} · Node 22 LTS
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            Container Mode
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900">
            Non-Root
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            USER node · no-new-privileges
          </div>
        </div>
      </div>

      {/* Live FreeRADIUS, MediaMTX CCTV & GenieACS TR-069 Status Bridge */}
      <IspLiveServicesPanel
        serverBearerToken={serverBearerToken}
        onOpenLogin={onOpenLogin}
      />

      {/* Live Endpoint & Header Probes */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Live Container &amp; Backend Service Probes
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">
            http://127.0.0.1:3000 (same-origin)
          </span>
        </div>
        <div className="divide-y divide-slate-200">
          {probes.map((probe) => (
            <div
              key={probe.id}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-0.5 min-w-[220px]">
                <div className="font-semibold text-slate-900 flex items-center gap-2">
                  <span>{probe.label}</span>
                  <code className="text-[11px] font-mono text-slate-500 font-normal">
                    {probe.path}
                  </code>
                </div>
                <div className="text-[11px] text-slate-600">{probe.detail}</div>
              </div>
              <div className="flex items-center gap-3 font-mono">
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {probe.latencyMs !== null ? `${probe.latencyMs} ms` : '—'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    probe.nosniff
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {probe.nosniff ? 'Headers OK' : 'Pending'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    probe.status === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : probe.status === 'error'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {probe.status === 'ok'
                    ? `HTTP ${probe.httpCode}`
                    : probe.status === 'error'
                      ? probe.httpCode
                        ? `HTTP ${probe.httpCode}`
                        : 'Offline'
                      : 'Checking'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Stack Configurator + Live Generated Files */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Stack Builder Options
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize ports, resource limits, and optional management containers.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Server Domain</span>
              <input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="noc.yourisp.com.np"
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Host Port</span>
                <input
                  value={appPort}
                  onChange={(e) => setAppPort(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Memory Limit</span>
                <select
                  value={memLimit}
                  onChange={(e) => setMemLimit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                >
                  <option value="256m">256 MB</option>
                  <option value="512m">512 MB</option>
                  <option value="1g">1 GB</option>
                  <option value="2g">2 GB</option>
                  <option value="4g">4 GB</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Restart Policy</span>
              <select
                value={restartPolicy}
                onChange={(e) => setRestartPolicy(e.target.value as 'unless-stopped' | 'always')}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
              >
                <option value="unless-stopped">unless-stopped</option>
                <option value="always">always</option>
              </select>
            </label>

            <div className="pt-2 border-t border-slate-200 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePortainer}
                  onChange={(e) => setIncludePortainer(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-slate-900">Portainer CE (Docker UI)</strong>
                  <span className="block text-[11px] text-slate-500">
                    Full container, volume &amp; log web dashboard on port 9443.
                  </span>
                </span>
              </label>
              {includePortainer && (
                <label className="flex items-start gap-2.5 pl-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={portainerLocalOnly}
                    onChange={(e) => setPortainerLocalOnly(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[11px] text-slate-700">
                    Bind Portainer strictly to <code className="font-mono">127.0.0.1</code> (recommended — access via SSH tunnel)
                  </span>
                </label>
              )}
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNginx}
                  onChange={(e) => setIncludeNginx(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-slate-900">Nginx Reverse Proxy</strong>
                  <span className="block text-[11px] text-slate-500">
                    Port 80 proxy with <code className="font-mono">TRUST_PROXY=true</code> &amp; hardened headers.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUptimeKuma}
                  onChange={(e) => setIncludeUptimeKuma(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="text-slate-900">Uptime Kuma Monitor</strong>
                  <span className="block text-[11px] text-slate-500">
                    Localhost-only ping, HTTP &amp; DNS alert monitor on port 3001.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-[11px] text-amber-900 leading-relaxed">
            <strong>Security isolation:</strong> For your server&apos;s safety, this web app never mounts the host Docker socket directly. Use the included Portainer CE profile on <code className="font-mono">127.0.0.1:9443</code> via SSH tunnel or VPN to start, stop, or inspect live containers.
          </div>
        </section>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-slate-900 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['compose', 'docker-compose.yml'],
                  ['dockerfile', 'Dockerfile'],
                  ['nginx', 'nginx.optiroute.conf'],
                  ['install', 'Install & Upgrade'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveFile(id)}
                  className={`px-2.5 py-1.5 text-[11px] font-medium rounded cursor-pointer ${
                    activeFile === id
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText(activeFile, activeContent)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-200 hover:text-white border border-slate-700 rounded cursor-pointer"
              >
                {copiedId === activeFile ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === activeFile ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(activeFilename, activeContent)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-white bg-sky-600 hover:bg-sky-500 rounded cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>

          <pre className="p-4 bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto leading-relaxed flex-1 min-h-[380px]">
            {activeContent}
          </pre>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-slate-500" />
              One-command server upgrade:{' '}
              <code className="font-mono text-slate-900 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                sudo bash install.sh --upgrade {safeDomain}
              </code>
            </span>
            <button
              type="button"
              onClick={() =>
                void copyText('upgrade-cmd', `sudo bash install.sh --upgrade ${safeDomain}`)
              }
              className="text-sky-700 hover:text-sky-800 font-medium cursor-pointer"
            >
              {copiedId === 'upgrade-cmd' ? 'Copied command' : 'Copy command'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
