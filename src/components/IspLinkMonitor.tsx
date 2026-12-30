import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  Radio,
  RefreshCw,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import {
  evaluateOpticalRx,
  MonitoredLink,
  OpticalReadingRecord,
  PingCheckRecord,
} from '../types/ispOps';
import { downloadTextFile, nowTimestampString } from '../data/initialIspData';

const LINKS_STORAGE_KEY = 'optiroute_isp_monitored_links_v1';
const PING_LOG_STORAGE_KEY = 'optiroute_isp_ping_logs_v1';
const OPTICAL_LOG_STORAGE_KEY = 'optiroute_isp_optical_logs_v1';

interface IspLinkMonitorProps {
  devices: NetworkDevice[];
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

type DiagVendor = 'mikrotik' | 'huawei' | 'zte' | 'cisco' | 'juniper' | 'fiberhome' | 'bdcom';

function buildDiagnosticCli(link: MonitoredLink, vendor: DiagVendor): string {
  const host = link.targetHost.trim() || '8.8.8.8';
  const iface = link.portInterface.trim() || 'sfp-sfpplus1';
  if (vendor === 'mikrotik') {
    return [
      `# MikroTik RouterOS — Ping & Optical DOM Check (${link.name})`,
      `/ping address=${host} count=10`,
      `/tool traceroute address=${host}`,
      `/interface ethernet monitor ${iface} once`,
    ].join('\n');
  }
  if (vendor === 'huawei') {
    return [
      `# Huawei VRP / OLT — Ping & Optical Power (${link.name})`,
      `ping -c 10 ${host}`,
      `tracert ${host}`,
      `display transceiver interface ${iface} verbose`,
      `display ont optical-info 0 all`,
    ].join('\n');
  }
  if (vendor === 'zte') {
    return [
      `# ZTE C300/C320/C600 — Ping & Optical Power (${link.name})`,
      `ping ${host}`,
      `show pon power onu-rx ${iface}`,
      `show pon power olt-tx ${iface}`,
      `show interface optical-module-info ${iface}`,
    ].join('\n');
  }
  if (vendor === 'cisco') {
    return [
      `! Cisco IOS-XE — Ping & Transceiver DOM (${link.name})`,
      `ping ${host} repeat 10`,
      `traceroute ${host}`,
      `show interfaces ${iface} transceiver detail`,
    ].join('\n');
  }
  if (vendor === 'juniper') {
    return [
      `# Juniper Junos — Ping & Diagnostics Optics (${link.name})`,
      `ping ${host} count 10`,
      `traceroute ${host}`,
      `show interfaces diagnostics optics ${iface}`,
    ].join('\n');
  }
  if (vendor === 'fiberhome') {
    return [
      `# FiberHome AN5516 — Ping & Optical Info (${link.name})`,
      `ping ${host}`,
      `show optic_module slot 1 pon 1`,
      `cd gpononu && show optic_module all`,
    ].join('\n');
  }
  return [
    `# BDCOM OLT — Ping & Optical DOM (${link.name})`,
    `ping ${host}`,
    `show interface ${iface} optical-transceiver-diagnosis`,
    `show gpon optical-transceiver-diagnosis interface ${iface}`,
  ].join('\n');
}

function parseOpticalCliOutput(raw: string): {
  txDbm: number | null;
  rxDbm: number | null;
  tempC: number | null;
  voltageV: number | null;
} {
  const rxMatch = raw.match(/(?:rx\s*(?:optical\s*)?power|onu-?rx|recv\s*power|receiver\s*power)[^-0-9+]*([-+]?\d+(?:\.\d+)?)\s*(?:dbm)?/i);
  const txMatch = raw.match(/(?:tx\s*(?:optical\s*)?power|olt-?tx|send\s*power|transmit\s*power)[^-0-9+]*([-+]?\d+(?:\.\d+)?)\s*(?:dbm)?/i);
  const tempMatch = raw.match(/(?:temp(?:erature)?)[^-0-9+]*([-+]?\d+(?:\.\d+)?)\s*(?:c|°c)?/i);
  const voltMatch = raw.match(/(?:volt(?:age)?|vcc)[^0-9]*(\d+(?:\.\d+)?)\s*v?/i);

  const toNum = (m: RegExpMatchArray | null) => {
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  };
  return {
    rxDbm: toNum(rxMatch),
    txDbm: toNum(txMatch),
    tempC: toNum(tempMatch),
    voltageV: toNum(voltMatch),
  };
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function IspLinkMonitor({ devices, onPushScriptToDevice }: IspLinkMonitorProps) {
  const [links, setLinks] = useState<MonitoredLink[]>(() => {
    const saved = loadJson<MonitoredLink[] | null>(LINKS_STORAGE_KEY, null);
    if (saved && Array.isArray(saved) && saved.length > 0) return saved;
    return devices.slice(0, 8).map((d) => ({
      id: `lnk-${d.id}`,
      name: d.name,
      targetHost: d.ipAddress,
      kind: d.type === 'olt' ? 'OLT' : d.type === 'bng' ? 'Core Router / BNG' : 'Switch',
      vendor: d.vendor,
      branchName: 'HQ / Core POP',
      portInterface: d.type === 'olt' ? 'gpon-0/1/0' : 'sfp-sfpplus1',
      ponClass: d.type === 'olt' ? 'GPON C+' : '1G/10G SFP',
      status: 'Unknown',
      lastLatencyMs: null,
      lastPacketLossPct: 0,
      lastTxDbm: null,
      lastRxDbm: null,
      lastTempC: null,
      lastCheckedAt: 'Not checked yet',
      notes: 'Imported from connected fleet',
    }));
  });

  const [pingLogs, setPingLogs] = useState<PingCheckRecord[]>(() =>
    loadJson<PingCheckRecord[]>(PING_LOG_STORAGE_KEY, [])
  );
  const [opticalLogs, setOpticalLogs] = useState<OpticalReadingRecord[]>(() =>
    loadJson<OpticalReadingRecord[]>(OPTICAL_LOG_STORAGE_KEY, [])
  );

  const [subView, setSubView] = useState<'links' | 'parser' | 'history'>('links');
  const [selectedLinkId, setSelectedLinkId] = useState<string>(links[0]?.id ?? '');
  const [diagVendor, setDiagVendor] = useState<DiagVendor>('mikrotik');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add/Edit link modal
  const [editingLink, setEditingLink] = useState<MonitoredLink | null>(null);
  const [isNewLink, setIsNewLink] = useState(false);

  // Record manual ping / optical modal
  const [recordLink, setRecordLink] = useState<MonitoredLink | null>(null);
  const [recLatency, setRecLatency] = useState('');
  const [recLoss, setRecLoss] = useState('0');
  const [recTx, setRecTx] = useState('');
  const [recRx, setRecRx] = useState('');
  const [recTemp, setRecTemp] = useState('');
  const [recNote, setRecNote] = useState('');

  // Raw CLI output parser
  const [parserText, setParserText] = useState('');
  const [parserTargetLinkId, setParserTargetLinkId] = useState<string>(links[0]?.id ?? '');

  useEffect(() => {
    try {
      localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(links));
    } catch {
      // Ignore storage quota errors
    }
  }, [links]);

  useEffect(() => {
    try {
      localStorage.setItem(PING_LOG_STORAGE_KEY, JSON.stringify(pingLogs.slice(0, 120)));
    } catch {
      // Ignore storage quota errors
    }
  }, [pingLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(OPTICAL_LOG_STORAGE_KEY, JSON.stringify(opticalLogs.slice(0, 120)));
    } catch {
      // Ignore storage quota errors
    }
  }, [opticalLogs]);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200);
  }

  const selectedLink = useMemo(
    () => links.find((l) => l.id === selectedLinkId) ?? links[0] ?? null,
    [links, selectedLinkId]
  );

  const parsedPreview = useMemo(() => parseOpticalCliOutput(parserText), [parserText]);

  const stats = useMemo(() => {
    let up = 0;
    let degraded = 0;
    let down = 0;
    let lowOptics = 0;
    for (const l of links) {
      if (l.status === 'Up') up += 1;
      else if (l.status === 'Degraded') degraded += 1;
      else if (l.status === 'Down') down += 1;
      const health = evaluateOpticalRx(l.lastRxDbm, l.ponClass);
      if (health === 'Critical / High Loss' || health === 'Overload') lowOptics += 1;
    }
    return { total: links.length, up, degraded, down, lowOptics };
  }, [links]);

  function openNewLink() {
    setIsNewLink(true);
    setEditingLink({
      id: `lnk-${Date.now()}`,
      name: '',
      targetHost: '',
      kind: 'Fiber Uplink',
      vendor: 'Huawei',
      branchName: 'HQ / Core POP',
      portInterface: 'gpon-0/1/0',
      ponClass: 'GPON C+',
      status: 'Unknown',
      lastLatencyMs: null,
      lastPacketLossPct: 0,
      lastTxDbm: null,
      lastRxDbm: null,
      lastTempC: null,
      lastCheckedAt: 'Not checked yet',
      notes: '',
    });
  }

  function saveLink(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLink || !editingLink.name.trim() || !editingLink.targetHost.trim()) return;
    if (isNewLink) {
      setLinks((prev) => [editingLink, ...prev]);
      setSelectedLinkId(editingLink.id);
    } else {
      setLinks((prev) => prev.map((l) => (l.id === editingLink.id ? editingLink : l)));
    }
    setEditingLink(null);
    flash(`Saved monitored link "${editingLink.name}".`);
  }

  function handleRecordReading(e: React.FormEvent) {
    e.preventDefault();
    if (!recordLink) return;
    const latency = recLatency.trim() === '' ? null : Number(recLatency);
    const loss = Math.min(100, Math.max(0, Number(recLoss) || 0));
    const tx = recTx.trim() === '' ? null : Number(recTx);
    const rx = recRx.trim() === '' ? null : Number(recRx);
    const temp = recTemp.trim() === '' ? null : Number(recTemp);
    const ts = nowTimestampString();

    const status: MonitoredLink['status'] =
      loss >= 100
        ? 'Down'
        : loss >= 20 || (latency !== null && latency >= 80)
          ? 'Degraded'
          : latency !== null || rx !== null
            ? 'Up'
            : recordLink.status;

    setLinks((prev) =>
      prev.map((l) =>
        l.id === recordLink.id
          ? {
              ...l,
              status,
              lastLatencyMs: latency ?? l.lastLatencyMs,
              lastPacketLossPct: loss,
              lastTxDbm: tx ?? l.lastTxDbm,
              lastRxDbm: rx ?? l.lastRxDbm,
              lastTempC: temp ?? l.lastTempC,
              lastCheckedAt: ts,
            }
          : l
      )
    );

    if (latency !== null || recLoss.trim() !== '') {
      setPingLogs((prev) => [
        {
          id: `ping-${Date.now()}`,
          linkId: recordLink.id,
          timestamp: ts,
          latencyMs: latency,
          packetLossPct: loss,
          status: status === 'Unknown' ? 'Up' : status,
          source: 'Manual / CLI',
          note: recNote.trim(),
        },
        ...prev,
      ]);
    }
    if (tx !== null || rx !== null) {
      setOpticalLogs((prev) => [
        {
          id: `opt-${Date.now()}`,
          linkId: recordLink.id,
          timestamp: ts,
          txDbm: tx,
          rxDbm: rx,
          temperatureC: temp,
          voltageV: null,
          note: recNote.trim(),
        },
        ...prev,
      ]);
    }
    setRecordLink(null);
    flash(`Logged reading for ${recordLink.name}.`);
  }

  function applyParsedToLink() {
    const target = links.find((l) => l.id === (parserTargetLinkId || links[0]?.id));
    if (!target) return;
    if (parsedPreview.rxDbm === null && parsedPreview.txDbm === null) {
      flash('No Tx or Rx dBm values found in the pasted output.');
      return;
    }
    const ts = nowTimestampString();
    setLinks((prev) =>
      prev.map((l) =>
        l.id === target.id
          ? {
              ...l,
              lastTxDbm: parsedPreview.txDbm ?? l.lastTxDbm,
              lastRxDbm: parsedPreview.rxDbm ?? l.lastRxDbm,
              lastTempC: parsedPreview.tempC ?? l.lastTempC,
              lastCheckedAt: ts,
              status: l.status === 'Unknown' ? 'Up' : l.status,
            }
          : l
      )
    );
    setOpticalLogs((prev) => [
      {
        id: `opt-${Date.now()}`,
        linkId: target.id,
        timestamp: ts,
        txDbm: parsedPreview.txDbm,
        rxDbm: parsedPreview.rxDbm,
        temperatureC: parsedPreview.tempC,
        voltageV: parsedPreview.voltageV,
        note: 'Parsed from pasted CLI output',
      },
      ...prev,
    ]);
    flash(`Applied optical reading to ${target.name}.`);
  }

  async function runBrowserHttpProbe(link: MonitoredLink) {
    const target = link.targetHost.trim();
    if (!/^https?:\/\//i.test(target)) {
      flash(
        'Private IPs require router CLI ping. Copy/push the diagnostic command below or enter an HTTPS URL to measure HTTP latency.'
      );
      return;
    }
    const start = performance.now();
    const ts = nowTimestampString();
    try {
      await fetch(target, { method: 'HEAD', mode: 'no-cors' });
      const rtt = Math.round(performance.now() - start);
      const status: MonitoredLink['status'] = rtt > 300 ? 'Degraded' : 'Up';
      setLinks((prev) =>
        prev.map((l) =>
          l.id === link.id ? { ...l, status, lastLatencyMs: rtt, lastPacketLossPct: 0, lastCheckedAt: ts } : l
        )
      );
      setPingLogs((prev) => [
        {
          id: `ping-${Date.now()}`,
          linkId: link.id,
          timestamp: ts,
          latencyMs: rtt,
          packetLossPct: 0,
          status,
          source: 'Browser HTTP',
          note: 'HEAD reachability check',
        },
        ...prev,
      ]);
      flash(`HTTP probe to ${target}: ${rtt} ms.`);
    } catch {
      setLinks((prev) =>
        prev.map((l) =>
          l.id === link.id ? { ...l, status: 'Down', lastPacketLossPct: 100, lastCheckedAt: ts } : l
        )
      );
      flash(`Could not reach ${target} from browser.`);
    }
  }

  async function copyCli(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Link, Ping &amp; Optical Power Monitor
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track OLTs, core routers, switches, fiber uplinks, and client ONTs. Record ping RTT and GPON Rx/Tx dBm readings, parse raw router CLI output, and push ping/optical diagnostics for all brands.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['links', `Monitored Links (${links.length})`],
                ['parser', 'Optical CLI Parser'],
                ['history', 'Ping & Optical Log'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubView(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={openNewLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Link / Device
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Total Monitored Links</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{stats.total}</div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Up / Degraded</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {stats.up} / <span className="text-amber-700">{stats.degraded}</span>
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Links Down</div>
          <div className="mt-1 text-2xl font-semibold text-red-700 font-mono tabular-nums">{stats.down}</div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Optical Power Alerts</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 font-mono tabular-nums">{stats.lowOptics}</div>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-900 flex items-center justify-between gap-2">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {subView === 'links' && (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Device / Link</th>
                    <th className="px-4 py-2.5 font-medium">Host / Interface</th>
                    <th className="px-4 py-2.5 font-medium">Ping / Loss</th>
                    <th className="px-4 py-2.5 font-medium">Optical Tx / Rx</th>
                    <th className="px-4 py-2.5 font-medium">Health</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {links.map((l) => {
                    const rxHealth = evaluateOpticalRx(l.lastRxDbm, l.ponClass);
                    return (
                      <tr
                        key={l.id}
                        onClick={() => setSelectedLinkId(l.id)}
                        className={`cursor-pointer ${
                          selectedLink?.id === l.id ? 'bg-red-50/50' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{l.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {l.vendor} · {l.kind} · {l.branchName}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono">
                          <div className="text-slate-800">{l.targetHost}</div>
                          <div className="text-[11px] text-slate-500">{l.portInterface} ({l.ponClass})</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                          <div className="text-slate-900">
                            {l.lastLatencyMs !== null ? `${l.lastLatencyMs} ms` : '—'}
                          </div>
                          <div className="text-[11px] text-slate-500">Loss: {l.lastPacketLossPct}%</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                          <div>
                            Tx: {l.lastTxDbm !== null ? `${l.lastTxDbm.toFixed(2)} dBm` : '—'}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Rx: {l.lastRxDbm !== null ? `${l.lastRxDbm.toFixed(2)} dBm` : '—'}
                            {l.lastTempC !== null ? ` · ${l.lastTempC}°C` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              l.status === 'Up'
                                ? 'text-emerald-700'
                                : l.status === 'Degraded'
                                  ? 'text-amber-700'
                                  : l.status === 'Down'
                                    ? 'text-red-700'
                                    : 'text-slate-500'
                            }`}
                          >
                            {l.status}
                          </div>
                          <div className="text-[11px] text-slate-500">{rxHealth}</div>
                        </td>
                        <td
                          className="px-4 py-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void runBrowserHttpProbe(l)}
                              title="Run HTTP reachability check (for HTTPS URLs)"
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Probe
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRecordLink(l);
                                setRecLatency(l.lastLatencyMs !== null ? String(l.lastLatencyMs) : '');
                                setRecLoss(String(l.lastPacketLossPct));
                                setRecTx(l.lastTxDbm !== null ? String(l.lastTxDbm) : '');
                                setRecRx(l.lastRxDbm !== null ? String(l.lastRxDbm) : '');
                                setRecTemp(l.lastTempC !== null ? String(l.lastTempC) : '');
                                setRecNote('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded cursor-pointer"
                            >
                              <Radio className="w-3 h-3" />
                              Log Reading
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewLink(false);
                                setEditingLink({ ...l });
                              }}
                              className="p-1 text-slate-600 border border-slate-200 hover:text-slate-900 rounded cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setLinks((prev) => prev.filter((item) => item.id !== l.id))}
                              className="p-1 text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Diagnostic CLI Generator */}
          {selectedLink && (() => {
            const cliText = buildDiagnosticCli(selectedLink, diagVendor);
            return (
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Terminal className="w-4 h-4 text-slate-700" />
                    Ping, Traceroute &amp; Optical DOM Script — {selectedLink.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['mikrotik', 'huawei', 'zte', 'fiberhome', 'bdcom', 'cisco', 'juniper'] as DiagVendor[]).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setDiagVendor(v)}
                        className={`px-2 py-1 text-[11px] font-medium rounded capitalize cursor-pointer ${
                          diagVendor === v ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void copyCli('diag', cliText)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
                  >
                    {copiedId === 'diag' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'diag' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`diag-${selectedLink.name.replace(/\s+/g, '-')}-${diagVendor}.txt`, cliText)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPushScriptToDevice(`Ping/Optical Check: ${selectedLink.name}`, cliText.split('\n'));
                      flash('Diagnostic commands pushed to active device console.');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Push to Terminal
                  </button>
                </div>
                <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                  {cliText}
                </pre>
              </section>
            );
          })()}
        </div>
      )}

      {subView === 'parser' && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Optical Power Output Parser (All OLT &amp; Switch Brands)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paste raw output from <code className="font-mono">display ont optical-info</code>, <code className="font-mono">show pon power</code>, <code className="font-mono">show interfaces transceiver</code>, or MikroTik monitor to automatically extract Tx/Rx dBm and temperature.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <textarea
              rows={8}
              value={parserText}
              onChange={(e) => setParserText(e.target.value)}
              placeholder={`Example:\nTx optical power(dBm): 2.85\nRx optical power(dBm): -21.40\nTemperature(C): 41.2\nVoltage(V): 3.28`}
              className="w-full p-3 border border-slate-300 rounded-md font-mono"
            />
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 p-4 bg-slate-50 border border-slate-200 rounded-md font-mono">
                <div><span className="text-slate-500 block font-sans text-[11px]">Tx Power</span><strong>{parsedPreview.txDbm !== null ? `${parsedPreview.txDbm} dBm` : '—'}</strong></div>
                <div><span className="text-slate-500 block font-sans text-[11px]">Rx Power</span><strong>{parsedPreview.rxDbm !== null ? `${parsedPreview.rxDbm} dBm` : '—'}</strong></div>
                <div><span className="text-slate-500 block font-sans text-[11px]">Temperature</span><strong>{parsedPreview.tempC !== null ? `${parsedPreview.tempC} °C` : '—'}</strong></div>
                <div><span className="text-slate-500 block font-sans text-[11px]">Health (GPON C+)</span><strong>{evaluateOpticalRx(parsedPreview.rxDbm, 'GPON C+')}</strong></div>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Save Reading To Link</span>
                <select
                  value={parserTargetLinkId || links[0]?.id || ''}
                  onChange={(e) => setParserTargetLinkId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {links.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({l.targetHost})</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={applyParsedToLink}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
              >
                Save Extracted Optical Reading
              </button>
            </div>
          </div>
        </section>
      )}

      {subView === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Ping Check Log ({pingLogs.length})
            </div>
            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium">Link</th>
                    <th className="px-3 py-2 font-medium">RTT / Loss</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pingLogs.length === 0 ? (
                    <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">No ping logs recorded yet.</td></tr>
                  ) : pingLogs.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-medium text-slate-800">{links.find((l) => l.id === p.linkId)?.name ?? p.linkId}</td>
                      <td className="px-3 py-2 font-mono">{p.latencyMs ?? '—'} ms / {p.packetLossPct}%</td>
                      <td className="px-3 py-2 font-semibold">{p.status}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{p.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
              Optical Power History ({opticalLogs.length})
            </div>
            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-medium">Link</th>
                    <th className="px-3 py-2 font-medium">Tx / Rx</th>
                    <th className="px-3 py-2 font-medium">Temp</th>
                    <th className="px-3 py-2 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {opticalLogs.length === 0 ? (
                    <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">No optical readings logged yet.</td></tr>
                  ) : opticalLogs.map((o) => (
                    <tr key={o.id}>
                      <td className="px-3 py-2 font-medium text-slate-800">{links.find((l) => l.id === o.linkId)?.name ?? o.linkId}</td>
                      <td className="px-3 py-2 font-mono">{o.txDbm ?? '—'} / {o.rxDbm ?? '—'} dBm</td>
                      <td className="px-3 py-2 font-mono">{o.temperatureC ?? '—'}°C</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{o.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ADD / EDIT LINK MODAL */}
      {editingLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setEditingLink(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={saveLink} className="w-full max-w-xl bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">{isNewLink ? 'Add Monitored Link / Device' : `Edit ${editingLink.name}`}</h3>
              <button type="button" onClick={() => setEditingLink(null)} className="cursor-pointer"><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1"><span className="font-medium text-slate-700">Name *</span><input required value={editingLink.name} onChange={(e) => setEditingLink({ ...editingLink, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">IP / Host / HTTPS URL *</span><input required value={editingLink.targetHost} onChange={(e) => setEditingLink({ ...editingLink, targetHost: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Type</span><select value={editingLink.kind} onChange={(e) => setEditingLink({ ...editingLink, kind: e.target.value as MonitoredLink['kind'] })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="OLT">OLT</option><option value="Core Router / BNG">Core Router / BNG</option><option value="Switch">Switch</option><option value="Fiber Uplink">Fiber Uplink</option><option value="Client ONT">Client ONT</option></select></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Vendor</span><input value={editingLink.vendor} onChange={(e) => setEditingLink({ ...editingLink, vendor: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Port / Interface</span><input value={editingLink.portInterface} onChange={(e) => setEditingLink({ ...editingLink, portInterface: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Optics Class</span><select value={editingLink.ponClass} onChange={(e) => setEditingLink({ ...editingLink, ponClass: e.target.value as MonitoredLink['ponClass'] })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="GPON B+">GPON B+</option><option value="GPON C+">GPON C+</option><option value="GPON C++">GPON C++</option><option value="1G/10G SFP">1G/10G SFP</option></select></label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingLink(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Save Link</button>
            </div>
          </form>
        </div>
      )}

      {/* LOG READING MODAL */}
      {recordLink && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setRecordLink(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={handleRecordReading} className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Log Ping &amp; Optical Reading — {recordLink.name}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1"><span className="font-medium text-slate-700">Ping Latency (ms)</span><input type="number" step="0.1" value={recLatency} onChange={(e) => setRecLatency(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Packet Loss (%)</span><input type="number" min="0" max="100" value={recLoss} onChange={(e) => setRecLoss(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Optical Tx (dBm)</span><input type="number" step="0.01" value={recTx} onChange={(e) => setRecTx(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Optical Rx (dBm)</span><input type="number" step="0.01" value={recRx} onChange={(e) => setRecRx(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Temp (°C)</span><input type="number" step="0.1" value={recTemp} onChange={(e) => setRecTemp(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Note</span><input value={recNote} onChange={(e) => setRecNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRecordLink(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer">Save Reading</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
