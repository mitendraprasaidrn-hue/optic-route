import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Download,
  Filter,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatBytesCompact,
  formatRawSyslogLine,
  matchesGraylogQuery,
  type SubscriberAccessType,
  type SubscriberLogEntry,
  type SubscriberLogEventType,
  type SubscriberLogSeverity,
} from '../types/subscriberLogs';
import { buildSampleSubscriberLogs } from '../data/subscriberLogSamples';
import { downloadTextFile } from '../data/initialIspData';

interface SubscriberGraylogExplorerProps {
  canAdd?: boolean;
  canDelete?: boolean;
  getAuthHeaders?: () => Promise<Record<string, string>>;
}

type TimeRangeKey = '15m' | '1h' | '6h' | '24h' | 'all';

const TIME_RANGES: Array<{ key: TimeRangeKey; label: string; minutes: number }> = [
  { key: '15m', label: '15 min', minutes: 15 },
  { key: '1h', label: '1 hour', minutes: 60 },
  { key: '6h', label: '6 hours', minutes: 360 },
  { key: '24h', label: '24 hours', minutes: 1440 },
  { key: 'all', label: 'All', minutes: 0 },
];

const QUICK_CHIPS = [
  { label: 'type:PPPoE', query: 'type:PPPoE' },
  { label: 'type:DHCP', query: 'type:DHCP' },
  { label: 'type:Static', query: 'type:Static' },
  { label: 'event:NAT_TRANSLATE', query: 'event:NAT_TRANSLATE' },
  { label: 'event:DNS_QUERY', query: 'event:DNS_QUERY' },
  { label: 'event:AUTH_FAIL', query: 'event:AUTH_FAIL' },
  { label: 'level:ALERT', query: 'level:ALERT' },
  { label: 'service:Streaming', query: 'service:Streaming' },
];

const ACCESS_BADGE: Record<SubscriberAccessType, string> = {
  PPPoE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DHCP: 'bg-blue-50 text-blue-800 border-blue-200',
  Static: 'bg-amber-50 text-amber-800 border-amber-200',
};

const SEVERITY_BADGE: Record<SubscriberLogSeverity, string> = {
  INFO: 'bg-slate-100 text-slate-700',
  NOTICE: 'bg-sky-100 text-sky-800',
  WARN: 'bg-amber-100 text-amber-800',
  ALERT: 'bg-rose-100 text-rose-800 font-bold',
};

const MIKROTIK_FORWARD_SCRIPT = `# MikroTik RouterOS v7 — Send PPPoE, DHCP & CGNAT logs to Graylog / rsyslog
/system logging action add name=graylog target=remote remote=10.10.0.50 remote-port=5140 src-address=10.10.0.1
/system logging add topics=pppoe,info action=graylog prefix="PPPOE"
/system logging add topics=dhcp,info action=graylog prefix="DHCP"
/system logging add topics=firewall,info action=graylog prefix="CGNAT"

# Log outgoing CGNAT translations (who used which public IP:port)
/ip firewall nat add chain=srcnat src-address=100.64.0.0/16 action=src-nat to-addresses=103.140.12.10 log=yes log-prefix="NAT_MAP"`;

const RSYSLOG_CURL_EXAMPLE = `# Send a real PPPoE / DHCP / Static NAT log entry directly to OptiRoute
curl -X POST https://your-optiroute-server/api/logs/ingest \\
  -H "Content-Type: application/json" \\
  -H "X-Log-Ingest-Token: YOUR_SYSLOG_INGEST_TOKEN" \\
  -d '{
    "accessType": "PPPoE",
    "eventType": "NAT_TRANSLATE",
    "severity": "INFO",
    "username": "ktm_user1",
    "mac": "A4:2B:8C:11:4E:02",
    "nasRouter": "BNG-KTM-01",
    "vlan": 100,
    "privateIp": "100.64.10.24",
    "publicIp": "103.140.12.10",
    "srcPort": 41208,
    "dstIp": "142.250.193.78",
    "dstPort": 443,
    "protocol": "TLS",
    "domain": "youtube.com",
    "serviceCategory": "Streaming / Video",
    "bytesUp": 52400,
    "bytesDown": 12450000,
    "message": "NAT session mapped via CGNAT pool"
  }'`;

const GRAYLOG_WEBHOOK_GUIDE = `Graylog 5/6 Output Webhook Setup:
1. Create a Graylog Stream matching: type:PPPoE OR type:DHCP OR type:Static
2. Add Event Notification -> HTTP Notification
3. URL: https://your-optiroute-server/api/logs/ingest
4. Header: X-Log-Ingest-Token: <set SYSLOG_INGEST_TOKEN in .env (min 16 chars)>
5. Keep real high-volume NAT retention (6-12 months) inside Graylog/OpenSearch;
   use OptiRoute for instant NOC lookup, subscriber correlation & compliance search.`;

function topFacets(entries: SubscriberLogEntry[], getter: (e: SubscriberLogEntry) => string, max = 5) {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const val = getter(e).trim();
    if (!val || val === '-') continue;
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max);
}

export function SubscriberGraylogExplorer({
  canAdd = true,
  canDelete = false,
  getAuthHeaders,
}: SubscriberGraylogExplorerProps) {
  const sampleLogs = useMemo(() => buildSampleSubscriberLogs(), []);
  const [liveLogs, setLiveLogs] = useState<SubscriberLogEntry[]>([]);
  const [ingestConfigured, setIngestConfigured] = useState(false);
  const [graylogConfigured, setGraylogConfigured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('all');
  const [sourceMode, setSourceMode] = useState<'all' | 'live' | 'sample'>('all');
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [showFacets, setShowFacets] = useState(true);
  const [selectedLog, setSelectedLog] = useState<SubscriberLogEntry | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add live log entry form state
  const [formAccess, setFormAccess] = useState<SubscriberAccessType>('PPPoE');
  const [formEvent, setFormEvent] = useState<SubscriberLogEventType>('NAT_TRANSLATE');
  const [formSeverity, setFormSeverity] = useState<SubscriberLogSeverity>('INFO');
  const [formUser, setFormUser] = useState('ktm_test.subscriber');
  const [formMac, setFormMac] = useState('AA:BB:CC:11:22:33');
  const [formNas, setFormNas] = useState('BNG-KTM-01');
  const [formVlan, setFormVlan] = useState('100');
  const [formPrivateIp, setFormPrivateIp] = useState('100.64.10.55');
  const [formPublicIp, setFormPublicIp] = useState('103.140.12.10');
  const [formSrcPort, setFormSrcPort] = useState('42010');
  const [formDstIp, setFormDstIp] = useState('142.250.193.78');
  const [formDstPort, setFormDstPort] = useState('443');
  const [formDomain, setFormDomain] = useState('youtube.com');
  const [formService, setFormService] = useState('Streaming / Video');
  const [formMessage, setFormMessage] = useState('Manual NAT/session test log pushed to server');
  const [savingEntry, setSavingEntry] = useState(false);

  const fetchLiveLogs = useCallback(async () => {
    setLoading(true);
    try {
      const headers = getAuthHeaders ? await getAuthHeaders() : {};
      if (!headers.Authorization && !headers['x-firebase-id-token']) {
        setSyncMessage('Showing sample preview — sign in to sync live server logs.');
        setLoading(false);
        return;
      }
      const res = await fetch('/api/logs/subscribers?limit=500', { headers });
      if (!res.ok) {
        setSyncMessage('Sign in as staff/admin to fetch live server logs.');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setLiveLogs(Array.isArray(data.logs) ? data.logs : []);
      setIngestConfigured(Boolean(data.ingestConfigured));
      setGraylogConfigured(Boolean(data.graylogConfigured));
      setSyncMessage(
        Array.isArray(data.logs) && data.logs.length > 0
          ? `Connected — ${data.logs.length} live log entries loaded.`
          : 'Live ingest API ready (0 live logs pushed yet — showing sample preview).'
      );
    } catch {
      setSyncMessage('Offline — showing local sample preview logs.');
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    void fetchLiveLogs();
  }, [fetchLiveLogs]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void fetchLiveLogs();
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchLiveLogs]);

  const combinedLogs = useMemo(() => {
    let base: SubscriberLogEntry[];
    if (sourceMode === 'live') {
      base = liveLogs;
    } else if (sourceMode === 'sample') {
      base = sampleLogs;
    } else {
      base = [...liveLogs, ...sampleLogs];
    }
    const rangeObj = TIME_RANGES.find((r) => r.key === timeRange);
    const cutoff = rangeObj && rangeObj.minutes > 0 ? Date.now() - rangeObj.minutes * 60_000 : 0;

    return base
      .filter((e) => (cutoff > 0 ? Date.parse(e.timestamp) >= cutoff : true))
      .filter((e) => matchesGraylogQuery(e, appliedQuery))
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }, [liveLogs, sampleLogs, sourceMode, timeRange, appliedQuery]);

  const stats = useMemo(() => {
    let pppoe = 0;
    let dhcp = 0;
    let staticCnt = 0;
    let alerts = 0;
    let totalUp = 0;
    let totalDown = 0;
    for (const e of combinedLogs) {
      if (e.accessType === 'PPPoE') pppoe += 1;
      else if (e.accessType === 'DHCP') dhcp += 1;
      else staticCnt += 1;
      if (e.severity === 'ALERT' || e.eventType === 'AUTH_FAIL') alerts += 1;
      totalUp += e.bytesUp;
      totalDown += e.bytesDown;
    }
    return { pppoe, dhcp, staticCnt, alerts, totalUp, totalDown };
  }, [combinedLogs]);

  // 20-bucket Graylog-style histogram
  const histogramBuckets = useMemo(() => {
    const bucketCount = 20;
    const buckets = Array.from({ length: bucketCount }, () => ({
      pppoe: 0,
      dhcp: 0,
      static: 0,
      alert: 0,
      label: '',
    }));
    if (combinedLogs.length === 0) return { buckets, maxTotal: 1 };

    const times = combinedLogs.map((e) => Date.parse(e.timestamp));
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const span = Math.max(maxT - minT, 60_000);

    for (const e of combinedLogs) {
      const t = Date.parse(e.timestamp);
      const idx = Math.min(bucketCount - 1, Math.floor(((t - minT) / span) * bucketCount));
      const b = buckets[idx];
      if (e.severity === 'ALERT' || e.eventType === 'AUTH_FAIL') b.alert += 1;
      else if (e.accessType === 'PPPoE') b.pppoe += 1;
      else if (e.accessType === 'DHCP') b.dhcp += 1;
      else b.static += 1;
    }
    buckets.forEach((b, i) => {
      const ts = new Date(minT + (span * i) / Math.max(bucketCount - 1, 1));
      b.label = ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    });
    const maxTotal = Math.max(
      1,
      ...buckets.map((b) => b.pppoe + b.dhcp + b.static + b.alert)
    );
    return { buckets, maxTotal };
  }, [combinedLogs]);

  const facets = useMemo(
    () => ({
      access: topFacets(combinedLogs, (e) => e.accessType, 3),
      events: topFacets(combinedLogs, (e) => e.eventType, 6),
      services: topFacets(combinedLogs, (e) => e.serviceCategory, 5),
      nas: topFacets(combinedLogs, (e) => e.nasRouter, 5),
      domains: topFacets(combinedLogs, (e) => e.domain, 5),
      users: topFacets(combinedLogs, (e) => e.username, 5),
    }),
    [combinedLogs]
  );

  function appendFilterToken(token: string) {
    setQueryInput((prev) => {
      const trimmed = prev.trim();
      if (trimmed.includes(token)) return trimmed;
      const next = trimmed ? `${trimmed} ${token}` : token;
      setAppliedQuery(next);
      return next;
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAppliedQuery(queryInput.trim());
  }

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleExportCsv() {
    const header = [
      'timestamp',
      'source',
      'accessType',
      'eventType',
      'severity',
      'username',
      'mac',
      'ontSerial',
      'nasRouter',
      'vlan',
      'privateIp',
      'publicIp',
      'srcPort',
      'dstIp',
      'dstPort',
      'protocol',
      'domain',
      'serviceCategory',
      'bytesUp',
      'bytesDown',
      'sessionId',
      'message',
    ].join(',');
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = combinedLogs.map((e) =>
      [
        e.timestamp,
        e.source,
        e.accessType,
        e.eventType,
        e.severity,
        e.username,
        e.mac,
        e.ontSerial,
        e.nasRouter,
        e.vlan,
        e.privateIp,
        e.publicIp,
        e.srcPort,
        e.dstIp,
        e.dstPort,
        e.protocol,
        e.domain,
        e.serviceCategory,
        e.bytesUp,
        e.bytesDown,
        e.sessionId,
        e.message,
      ]
        .map(esc)
        .join(',')
    );
    downloadTextFile('optiroute-user-logs.csv', [header, ...rows].join('\n'));
  }

  async function handleAddLiveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!canAdd) return;
    setSavingEntry(true);
    try {
      const headers = getAuthHeaders ? await getAuthHeaders() : {};
      const res = await fetch('/api/logs/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          accessType: formAccess,
          eventType: formEvent,
          severity: formSeverity,
          username: formUser.trim(),
          mac: formMac.trim(),
          nasRouter: formNas.trim(),
          vlan: Number(formVlan) || 100,
          privateIp: formPrivateIp.trim(),
          publicIp: formPublicIp.trim(),
          srcPort: Number(formSrcPort) || 0,
          dstIp: formDstIp.trim(),
          dstPort: Number(formDstPort) || 443,
          protocol: 'TLS',
          domain: formDomain.trim(),
          serviceCategory: formService,
          bytesUp: 128_000,
          bytesDown: 4_850_000,
          message: formMessage.trim(),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSyncMessage(err.error || 'Could not save live log entry (check sign-in / role).');
        return;
      }
      setShowAddModal(false);
      await fetchLiveLogs();
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleClearLiveLogs() {
    if (!canDelete) return;
    const headers = getAuthHeaders ? await getAuthHeaders() : {};
    const res = await fetch('/api/logs/subscribers', {
      method: 'DELETE',
      headers,
    });
    if (res.ok) {
      setLiveLogs([]);
      setSyncMessage('Live server log buffer cleared.');
    } else {
      const err = await res.json().catch(() => ({}));
      setSyncMessage(err.error || 'Only Super Admin can clear live logs.');
    }
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-900 text-amber-300">
              <ScrollText className="w-3.5 h-3.5" />
              Graylog-Style Explorer
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                liveLogs.length > 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {liveLogs.length > 0
                ? `${liveLogs.length} Live Logs Connected`
                : 'Sample Preview Mode'}
            </span>
            {ingestConfigured && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-sky-50 text-sky-800 border-sky-200">
                Syslog Token Ready
              </span>
            )}
            {graylogConfigured && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded border bg-indigo-50 text-indigo-800 border-indigo-200">
                Graylog Linked
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            PPPoE / DHCP / Static User Activity &amp; NAT Logs
          </h1>
          <p className="text-xs text-slate-600">
            ग्राहकले कुन IP, Port, Domain र Service प्रयोग गरे — Graylog जस्तै तुरुन्त search, filter र export गर्नुहोस्।
            {syncMessage ? ` · ${syncMessage}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
              autoRefresh
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {autoRefresh ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRefresh ? 'Live Stream ON' : 'Live Stream'}
          </button>
          <button
            type="button"
            onClick={() => void fetchLiveLogs()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-rose-700" />
            Connect MikroTik / Graylog
          </button>
          {canAdd && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ingest Log
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          {canDelete && liveLogs.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearLiveLogs()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Live
            </button>
          )}
        </div>
      </div>

      {/* Graylog Search Console Bar */}
      <div className="bg-slate-950 rounded-2xl p-4 space-y-3 border border-slate-800">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder='Search like Graylog: type:PPPoE user:ram ip:100.64 domain:youtube level:ALERT ...'
              className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm font-mono bg-slate-900 text-slate-100 placeholder:text-slate-500 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
            />
            {queryInput && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setAppliedQuery('');
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as TimeRangeKey)}
            className="px-3 py-2 text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-700 rounded-xl cursor-pointer"
          >
            {TIME_RANGES.map((t) => (
              <option key={t.key} value={t.key}>
                Range: {t.label}
              </option>
            ))}
          </select>

          <select
            value={sourceMode}
            onChange={(e) => setSourceMode(e.target.value as 'all' | 'live' | 'sample')}
            className="px-3 py-2 text-xs font-semibold bg-slate-900 text-slate-200 border border-slate-700 rounded-xl cursor-pointer"
          >
            <option value="all">Source: Live + Sample</option>
            <option value="live">Source: Live Only ({liveLogs.length})</option>
            <option value="sample">Source: Sample Preview</option>
          </select>

          <button
            type="submit"
            className="px-5 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl cursor-pointer whitespace-nowrap"
          >
            Search Logs
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Quick Filters:
          </span>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => appendFilterToken(chip.query)}
              className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Matched Logs</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums">{combinedLogs.length}</div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-3.5">
          <div className="text-[11px] text-emerald-700 font-medium">PPPoE Sessions</div>
          <div className="text-xl font-bold text-emerald-800 tabular-nums">{stats.pppoe}</div>
        </div>
        <div className="bg-white border border-blue-200 rounded-xl p-3.5">
          <div className="text-[11px] text-blue-700 font-medium">DHCP / IPoE</div>
          <div className="text-xl font-bold text-blue-800 tabular-nums">{stats.dhcp}</div>
        </div>
        <div className="bg-white border border-amber-200 rounded-xl p-3.5">
          <div className="text-[11px] text-amber-700 font-medium">Static IP Users</div>
          <div className="text-xl font-bold text-amber-800 tabular-nums">{stats.staticCnt}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-500 font-medium">Usage (Down / Up)</div>
          <div className="text-sm font-bold text-slate-900 tabular-nums mt-1">
            ↓ {formatBytesCompact(stats.totalDown)} · ↑ {formatBytesCompact(stats.totalUp)}
          </div>
        </div>
        <div className="bg-white border border-rose-200 rounded-xl p-3.5">
          <div className="text-[11px] text-rose-700 font-medium flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Alerts / Auth Fail
          </div>
          <div className="text-xl font-bold text-rose-700 tabular-nums">{stats.alerts}</div>
        </div>
      </div>

      {/* Graylog-style Time Histogram */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-slate-900 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-slate-700" />
            Message Volume Histogram
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />PPPoE</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />DHCP</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />Static</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />Alert</span>
          </div>
        </div>
        <div className="h-24 flex items-end gap-1 pt-2 border-b border-slate-200">
          {histogramBuckets.buckets.map((b, i) => {
            const total = b.pppoe + b.dhcp + b.static + b.alert;
            const heightPct = total > 0 ? Math.max(8, (total / histogramBuckets.maxTotal) * 100) : 0;
            return (
              <div
                key={i}
                title={`${b.label} — PPPoE: ${b.pppoe}, DHCP: ${b.dhcp}, Static: ${b.static}, Alert: ${b.alert}`}
                className="flex-1 h-full flex flex-col justify-end group"
              >
                {total > 0 && (
                  <div
                    className="w-full rounded-t overflow-hidden flex flex-col-reverse transition-opacity group-hover:opacity-80"
                    style={{ height: `${heightPct}%` }}
                  >
                    {b.pppoe > 0 && <div className="bg-emerald-500" style={{ flex: b.pppoe }} />}
                    {b.dhcp > 0 && <div className="bg-blue-500" style={{ flex: b.dhcp }} />}
                    {b.static > 0 && <div className="bg-amber-500" style={{ flex: b.static }} />}
                    {b.alert > 0 && <div className="bg-rose-500" style={{ flex: b.alert }} />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>{histogramBuckets.buckets[0]?.label || ''}</span>
          <span>{histogramBuckets.buckets[Math.floor(histogramBuckets.buckets.length / 2)]?.label || ''}</span>
          <span>{histogramBuckets.buckets[histogramBuckets.buckets.length - 1]?.label || ''}</span>
        </div>
      </div>

      {/* Main Split: Facet Sidebar + Log Stream Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Mobile Facet Toggle */}
        <div className="xl:hidden flex justify-end">
          <button
            type="button"
            onClick={() => setShowFacets((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white rounded-lg cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            {showFacets ? 'Hide Fields' : 'Show Fields'}
          </button>
        </div>

        {/* Left Graylog Fields Facet Sidebar */}
        {showFacets && (
          <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-amber-600" />
                Fields Breakdown
              </span>
              {appliedQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput('');
                    setAppliedQuery('');
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {(
              [
                ['Access Type', 'type', facets.access],
                ['Service Used', 'service', facets.services],
                ['Event Type', 'event', facets.events],
                ['NAS / BNG Router', 'nas', facets.nas],
                ['Top Domains', 'domain', facets.domains],
                ['Top Subscribers', 'user', facets.users],
              ] as const
            ).map(([title, key, list]) => (
              <div key={title} className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  {title}
                </div>
                <div className="space-y-1">
                  {list.length === 0 ? (
                    <div className="text-[11px] text-slate-400">No entries</div>
                  ) : (
                    list.map(([val, count]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          appendFilterToken(val.includes(' ') ? `${key}:"${val}"` : `${key}:${val}`)
                        }
                        className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded hover:bg-slate-100 text-left text-[11px] cursor-pointer"
                      >
                        <span className="font-mono text-slate-800 truncate">{val}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 tabular-nums shrink-0">
                          {count}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ))}
          </aside>
        )}

        {/* Log Stream Table */}
        <section
          className={`${showFacets ? 'xl:col-span-9' : 'xl:col-span-12'} bg-white border border-slate-200 rounded-2xl overflow-hidden`}
        >
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700">
              Click any log row to inspect full NAT / PPPoE / DNS fields &amp; raw syslog line
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              Showing {combinedLogs.length} events
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100/80 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Type / Level</th>
                  <th className="px-3 py-2.5">Subscriber &amp; MAC</th>
                  <th className="px-3 py-2.5">IP &amp; NAT Port Map</th>
                  <th className="px-3 py-2.5">What They Used</th>
                  <th className="px-3 py-2.5 text-right">Traffic</th>
                  <th className="px-2 py-2.5 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No logs match your current query or time range. Try clearing the search filter.
                    </td>
                  </tr>
                ) : (
                  combinedLogs.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      className={`hover:bg-amber-50/60 transition-colors cursor-pointer ${
                        selectedLog?.id === log.id ? 'bg-amber-50' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap align-top">
                        <div>{new Date(log.timestamp).toLocaleTimeString()}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleDateString()} · {log.source === 'live' ? 'LIVE' : 'DEMO'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap align-top space-y-1">
                        <div>
                          <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded border ${ACCESS_BADGE[log.accessType]}`}>
                            {log.accessType}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${SEVERITY_BADGE[log.severity]}`}>
                            {log.severity}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">{log.eventType}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="font-mono font-semibold text-slate-900">{log.username}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {log.mac} · {log.nasRouter} (VLAN {log.vlan})
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap align-top">
                        <div className="text-slate-900">
                          {log.privateIp}
                          {log.srcPort > 0 ? `:${log.srcPort}` : ''}
                        </div>
                        <div className="text-[10px] text-emerald-700">
                          NAT &rarr; {log.publicIp}
                          {log.srcPort > 0 ? `:${log.srcPort}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-top max-w-[260px]">
                        <div className="font-semibold text-slate-900 truncate">
                          {log.domain || `${log.dstIp}:${log.dstPort}`}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {log.serviceCategory} · {log.protocol} {log.dstPort > 0 ? `:${log.dstPort}` : ''}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate mt-0.5">{log.message}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] text-right whitespace-nowrap align-top text-slate-700">
                        <div>↓ {formatBytesCompact(log.bytesDown)}</div>
                        <div className="text-slate-500">↑ {formatBytesCompact(log.bytesUp)}</div>
                      </td>
                      <td className="px-2 py-2.5 align-middle text-slate-400">
                        <ChevronRight className="w-4 h-4" />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Selected Log Detail Inspector Drawer */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex justify-end" onClick={() => setSelectedLog(null)}>
          <div
            className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${ACCESS_BADGE[selectedLog.accessType]}`}>
                    {selectedLog.accessType}
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${SEVERITY_BADGE[selectedLog.severity]}`}>
                    {selectedLog.severity}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{selectedLog.source.toUpperCase()}</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-1 font-mono">{selectedLog.username}</h2>
                <p className="text-xs text-slate-600">{selectedLog.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Pivot Filters */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  appendFilterToken(`user:${selectedLog.username}`);
                  setSelectedLog(null);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Filter User
              </button>
              <button
                type="button"
                onClick={() => {
                  appendFilterToken(`ip:${selectedLog.privateIp}`);
                  setSelectedLog(null);
                }}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Filter Private IP
              </button>
              {selectedLog.domain && (
                <button
                  type="button"
                  onClick={() => {
                    appendFilterToken(`domain:${selectedLog.domain}`);
                    setSelectedLog(null);
                  }}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  Filter Domain
                </button>
              )}
            </div>

            {/* Structured Graylog Fields Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
              <table className="w-full divide-y divide-slate-100">
                <tbody className="divide-y divide-slate-100">
                  {[
                    ['Timestamp', selectedLog.timestamp],
                    ['Session ID', selectedLog.sessionId],
                    ['Event Type', selectedLog.eventType],
                    ['Access Mode', selectedLog.accessType],
                    ['MAC Address', selectedLog.mac],
                    ['ONT / ONU Serial', selectedLog.ontSerial],
                    ['NAS / BNG Router', `${selectedLog.nasRouter} (VLAN ${selectedLog.vlan} · ${selectedLog.interfaceName})`],
                    ['Private IP : Src Port', `${selectedLog.privateIp}:${selectedLog.srcPort}`],
                    ['Public NAT IP : Port', `${selectedLog.publicIp}:${selectedLog.srcPort}`],
                    ['Destination IP : Port', `${selectedLog.dstIp}:${selectedLog.dstPort} (${selectedLog.protocol})`],
                    ['Domain / Hostname', selectedLog.domain || '-'],
                    ['Service Category', selectedLog.serviceCategory],
                    ['Usage (Down / Up)', `${formatBytesCompact(selectedLog.bytesDown)} / ${formatBytesCompact(selectedLog.bytesUp)}`],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="px-3 py-2 bg-slate-50 font-semibold text-slate-600 w-40">{k}</td>
                      <td className="px-3 py-2 font-mono text-slate-900 break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Raw Syslog Line */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Raw Syslog Line</span>
                <button
                  type="button"
                  onClick={() => void handleCopy('syslog', formatRawSyslogLine(selectedLog))}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  {copiedId === 'syslog' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'syslog' ? 'Copied' : 'Copy Syslog'}
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap break-all">
                {formatRawSyslogLine(selectedLog)}
              </pre>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleCopy('json', JSON.stringify(selectedLog, null, 2))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                {copiedId === 'json' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'json' ? 'JSON Copied' : 'Copy Full JSON'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect MikroTik / rsyslog / Graylog Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setShowGuideModal(false)}>
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Server className="w-5 h-5 text-emerald-700" />
                  Connect Real PPPoE / DHCP / Static Logs (Graylog &amp; Syslog)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Configure <code>SYSLOG_INGEST_TOKEN</code> (min 16 chars) in your server <code>.env</code>, then forward live router &amp; Graylog logs to <code>/api/logs/ingest</code>.
                </p>
              </div>
              <button type="button" onClick={() => setShowGuideModal(false)} className="p-1.5 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {[
              ['1. MikroTik RouterOS v7 (PPPoE / DHCP / CGNAT Syslog)', 'mikrotik', MIKROTIK_FORWARD_SCRIPT],
              ['2. Direct HTTP Ingest API (curl / rsyslog / FreeRADIUS hook)', 'curl', RSYSLOG_CURL_EXAMPLE],
              ['3. Graylog 5/6 Webhook Forwarding', 'graylog', GRAYLOG_WEBHOOK_GUIDE],
            ].map(([title, key, code]) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>{title}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(key, code)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedId === key ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    {copiedId === key ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap">
                  {code}
                </pre>
              </div>
            ))}

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-start gap-2 text-xs text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Security note: <code>/api/logs/ingest</code> accepts either a signed-in non-viewer operator session or a secret <code>X-Log-Ingest-Token</code> matching <code>process.env.SYSLOG_INGEST_TOKEN</code>. Keep tokens private inside <code>.env</code>.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Manual Live Log Ingest Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setShowAddModal(false)}>
          <form
            onSubmit={handleAddLiveEntry}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-base font-bold text-slate-900">Push Live Subscriber Log Entry</h2>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1 hover:bg-slate-100 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Access</span>
                <select value={formAccess} onChange={(e) => setFormAccess(e.target.value as SubscriberAccessType)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md">
                  <option>PPPoE</option>
                  <option>DHCP</option>
                  <option>Static</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Event</span>
                <select value={formEvent} onChange={(e) => setFormEvent(e.target.value as SubscriberLogEventType)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md">
                  <option>NAT_TRANSLATE</option>
                  <option>APP_USAGE</option>
                  <option>DNS_QUERY</option>
                  <option>DHCP_LEASE</option>
                  <option>STATIC_BIND</option>
                  <option>SESSION_START</option>
                  <option>SESSION_STOP</option>
                  <option>AUTH_FAIL</option>
                  <option>QUOTA_ALERT</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Level</span>
                <select value={formSeverity} onChange={(e) => setFormSeverity(e.target.value as SubscriberLogSeverity)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md">
                  <option>INFO</option>
                  <option>NOTICE</option>
                  <option>WARN</option>
                  <option>ALERT</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Username</span>
                <input required value={formUser} onChange={(e) => setFormUser(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">MAC Address</span>
                <input value={formMac} onChange={(e) => setFormMac(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">NAS Router</span>
                <input value={formNas} onChange={(e) => setFormNas(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">VLAN</span>
                <input value={formVlan} onChange={(e) => setFormVlan(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Private IP</span>
                <input value={formPrivateIp} onChange={(e) => setFormPrivateIp(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Public NAT IP</span>
                <input value={formPublicIp} onChange={(e) => setFormPublicIp(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Src Port</span>
                <input value={formSrcPort} onChange={(e) => setFormSrcPort(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Dst IP / Port</span>
                <div className="flex gap-1">
                  <input value={formDstIp} onChange={(e) => setFormDstIp(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
                  <input value={formDstPort} onChange={(e) => setFormDstPort(e.target.value)} className="w-16 px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
                </div>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Domain Used</span>
                <input value={formDomain} onChange={(e) => setFormDomain(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-600">Service Category</span>
                <input value={formService} onChange={(e) => setFormService(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md" />
              </label>
            </div>
            <label className="space-y-1 block text-xs">
              <span className="font-semibold text-slate-600">Message</span>
              <input value={formMessage} onChange={(e) => setFormMessage(e.target.value)} className="w-full px-2 py-1.5 border border-slate-300 rounded-md" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={savingEntry} className="px-4 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer disabled:opacity-60">
                {savingEntry ? 'Saving...' : 'Push Live Log'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
