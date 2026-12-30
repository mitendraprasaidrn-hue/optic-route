import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Gauge,
  RefreshCw,
  RotateCcw,
  Router,
  Sliders,
  Wifi,
} from 'lucide-react';
import type { NetworkDevice, OntRecord } from '../types/network';
import type { SubscriberRecord } from '../types/isp';

interface MatchedOntInfo {
  device: NetworkDevice;
  ont: OntRecord;
}

interface ClientOnuTr069TabProps {
  subscriber: SubscriberRecord;
  matchedOnt: MatchedOntInfo | null;
  supportHotline?: string;
  onOpenWifiSettings: () => void;
  onNotify: (msg: string) => void;
}

function getOpticalHealth(rxDbm: number | null, status: string) {
  if (status === 'LOS') {
    return {
      label: 'LOS — Fiber Signal Lost',
      neLabel: 'फाइबर सिग्नल काटियो (LOS)',
      color: 'text-red-700',
      badge: 'bg-red-50 text-red-800 border-red-200',
      bar: 'bg-red-500',
      pct: 8,
    };
  }
  if (rxDbm === null || !Number.isFinite(rxDbm)) {
    return {
      label: 'No Optical Reading',
      neLabel: 'अप्टिकल पावर रिडिङ उपलब्ध छैन',
      color: 'text-slate-600',
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
      bar: 'bg-slate-400',
      pct: 0,
    };
  }
  if (rxDbm > -8) {
    return {
      label: 'Signal Too Strong (> -8 dBm)',
      neLabel: 'सिग्नल अत्यधिक छ — एटेन्युएटर चाहिन्छ',
      color: 'text-amber-700',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      bar: 'bg-amber-500',
      pct: 96,
    };
  }
  if (rxDbm >= -24) {
    const pct = Math.max(45, Math.min(92, Math.round(((rxDbm + 30) / 22) * 100)));
    return {
      label: 'Healthy / Ideal Signal',
      neLabel: 'उत्कृष्ट सिग्नल (Healthy)',
      color: 'text-emerald-700',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      bar: 'bg-emerald-500',
      pct,
    };
  }
  if (rxDbm >= -26.5) {
    return {
      label: 'Weak Signal — Check Bending / Connector',
      neLabel: 'कमजोर सिग्नल — फाइबर/कनेक्टर जाँच्नुहोस्',
      color: 'text-amber-700',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      bar: 'bg-amber-500',
      pct: 32,
    };
  }
  return {
    label: 'Critical Optical Loss (< -27 dBm)',
    neLabel: 'अति कमजोर सिग्नल — तुरुन्त मर्मत चाहिन्छ',
    color: 'text-red-700',
    badge: 'bg-red-50 text-red-800 border-red-200',
    bar: 'bg-red-500',
    pct: 14,
  };
}

export function ClientOnuTr069Tab({
  subscriber,
  matchedOnt,
  supportHotline,
  onOpenWifiSettings,
  onNotify,
}: ClientOnuTr069TabProps) {
  const [lastRefreshed, setLastRefreshed] = useState<string>(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [copied, setCopied] = useState(false);
  const [queuedAction, setQueuedAction] = useState<string | null>(null);

  const ont = matchedOnt?.ont ?? null;
  const device = matchedOnt?.device ?? null;
  const rxDbm = ont?.rxPowerDbm ?? null;
  const txDbm = ont?.txPowerDbm ?? null;
  const status = ont?.status ?? (subscriber.pppoeOnline ? 'Online' : 'Offline');
  const health = getOpticalHealth(rxDbm, status);
  const acsUrl = ont?.clientRouter?.tr069AcsUrl || 'http://<ISP-ACS-IP>:7547/';
  const snLabel = ont?.sn || subscriber.ontSn || 'Not Linked';

  function handleQueue(label: string) {
    setQueuedAction(`${label} requested at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Syncs when ISP GenieACS / OLT server is connected.`);
    onNotify(`${label} queued for ${snLabel}.`);
  }

  async function copySummary() {
    const text = [
      `Subscriber: ${subscriber.fullName} (${subscriber.accountCode})`,
      `PPPoE: ${subscriber.username}`,
      `ONT Serial: ${snLabel}`,
      `Status: ${status}`,
      `Rx Power: ${rxDbm !== null ? `${rxDbm.toFixed(2)} dBm` : 'N/A'}`,
      `Tx Power: ${txDbm !== null ? `${txDbm.toFixed(2)} dBm` : 'N/A'}`,
      `Distance: ${ont?.distanceM != null ? `${ont.distanceM} m` : 'N/A'}`,
      `OLT: ${device ? `${device.name} (${ont?.frame}/${ont?.slot}/${ont?.port}:${ont?.ontId})` : subscriber.deviceName || 'N/A'}`,
      `TR-069 ACS: ${acsUrl}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Unable to copy automatically.');
    }
  }

  return (
    <div className="space-y-4">
      {/* Optical Power Hero Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-emerald-700" />
                ONU Optical Power &amp; Fiber Health
              </h3>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${matchedOnt ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                {matchedOnt ? 'OLT Inventory Matched' : 'No OLT Match Linked'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Last checked {lastRefreshed} · Serial <span className="font-mono text-slate-800">{snLabel}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copySummary()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Diagnostics'}
            </button>
            <button
              type="button"
              onClick={() => {
                setLastRefreshed(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
                handleQueue('Optical power refresh');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Power
            </button>
          </div>
        </div>

        {/* 4 Optical KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Rx Power (Receive)</div>
            <div className={`text-xl font-bold font-mono mt-1 ${health.color}`}>
              {rxDbm !== null ? `${rxDbm.toFixed(2)} dBm` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Ideal: -8 to -24 dBm</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Tx Power (Transmit)</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {txDbm !== null ? `${txDbm.toFixed(2)} dBm` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Ideal: +0.5 to +5 dBm</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Fiber Distance</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {ont?.distanceM != null ? `${ont.distanceM} m` : '—'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">OLT to home ONT</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">ONT Link Status</div>
            <div className="mt-1.5">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${health.badge}`}>
                {status === 'Online' && rxDbm !== null && rxDbm >= -24 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {status}
              </span>
            </div>
          </div>
        </div>

        {/* Visual Signal Gauge */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={`font-semibold ${health.color}`}>{health.label}</span>
            <span className="text-[11px] text-slate-600">{health.neLabel}</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div className={`h-full transition-all duration-300 ${health.bar}`} style={{ width: `${health.pct}%` }} />
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-400">
            <span>-30 dBm (LOS)</span>
            <span>-27 (Critical)</span>
            <span>-24 (Warn)</span>
            <span>-15 (Optimal)</span>
            <span>-8 dBm (High)</span>
          </div>
        </div>
      </div>

      {/* Hardware & TR-069 Self-Care Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* OLT / ONT Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Router className="w-4 h-4 text-indigo-600" />
            ONU &amp; OLT Port Details
          </h4>
          <div className="space-y-2">
            {[
              ['ONT Serial Number', snLabel, true],
              ['ONT Model', ont?.model || ont?.clientRouter?.cpeModel || 'Auto-detected via OLT', false],
              ['CPE Brand', ont?.clientRouter?.cpeBrand || device?.vendor || '—', false],
              ['OLT / POP Node', device?.name || subscriber.deviceName || '—', false],
              ['PON Port / ONT ID', ont ? `${ont.frame}/${ont.slot}/${ont.port} : ONT ${ont.ontId}` : '—', true],
              ['Service VLAN / GEM', ont ? `VLAN ${ont.serviceVlan ?? subscriber.vlanId} · GEM ${ont.gemPort}` : `VLAN ${subscriber.vlanId}`, true],
              ['WAN Mode', ont?.clientRouter?.wanMode || subscriber.connectionType, false],
              ['Router Gateway', ont?.clientRouter?.lanGatewayIp || '192.168.1.1', true],
            ].map(([label, val, mono]) => (
              <div key={String(label)} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                <span className="text-slate-500">{label}</span>
                <span className={`text-slate-900 font-medium text-right ${mono ? 'font-mono' : ''}`}>{val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* TR-069 / ACS Self-Care Actions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs flex flex-col justify-between">
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-700" />
              TR-069 / ACS Remote Management
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Manage your home ONT/router remotely through your ISP&apos;s TR-069 (GenieACS) server. Actions queue cleanly and run live once connected to your ISP&apos;s local GenieACS server.
            </p>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">ACS URL:</span>
                <span className="text-slate-900 truncate">{acsUrl}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Periodic Inform:</span>
                <span className="text-emerald-700">Enabled (300s)</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Management Port:</span>
                <span className="text-slate-900">TCP 7547 (CWMP)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleQueue('TR-069 Remote Reboot')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reboot Router
              </button>
              <button
                type="button"
                onClick={onOpenWifiSettings}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
              >
                <Wifi className="w-3.5 h-3.5" />
                Wi-Fi SSID &amp; Password
              </button>
            </div>

            {queuedAction && (
              <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-[11px] leading-relaxed">
                {queuedAction}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-950 leading-relaxed">
            <strong>छिटो समस्या समाधान (Fiber Help):</strong> रातो <strong>LOS</strong> बत्ती बलेको छ भने घरको पहेँलो/हरियो फाइबर तार मोडिएको छैन कि हेर्नुहोस्, र ONT लाई ३० सेकेन्ड बन्द गरी पुनः खोल्नुहोस्। समस्या नहटे सपोर्टमा फोन गर्नुहोस्: <strong>{supportHotline || 'Contact ISP'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
