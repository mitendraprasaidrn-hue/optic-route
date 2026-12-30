import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  OPTICAL_SPECS,
  SPLITTER_LOSS_DB,
  WAVELENGTH_LOSS_PER_KM,
} from '../utils/ispMathEngine';
import { NetworkDevice } from '../types/network';
import { OpticalPowerMeterWidget } from './OpticalPowerMeterWidget';
import { AdBsDateConverter } from './AdBsDateConverter';

interface TroubleshootingBrand {
  id: string;
  brand: string;
  commands: { label: string; cmd: string }[];
}

const TROUBLESHOOT_CHEATSHEET: TroubleshootingBrand[] = [
  {
    id: 'huawei',
    brand: 'Huawei OLT / VRP',
    commands: [
      { label: 'Show all autofind ONTs', cmd: 'display ont autofind all' },
      { label: 'Check optical RX/TX power', cmd: 'interface gpon 0/1\ndisplay ont optical-info 1 all' },
      { label: 'Show PPPoE active users', cmd: 'display access-user summary' },
      { label: 'BGP peer status', cmd: 'display bgp peer' },
      { label: 'Save configuration', cmd: 'save' },
    ],
  },
  {
    id: 'zte',
    brand: 'ZTE ZXA10 OLT',
    commands: [
      { label: 'Show unconfigured ONUs', cmd: 'show gpon onu uncfg' },
      { label: 'Optical signal power', cmd: 'show pon power attenuation gpon-onu_1/1/1:1' },
      { label: 'Check ONU state', cmd: 'show gpon onu state gpon-olt_1/1/1' },
      { label: 'Save config', cmd: 'write' },
    ],
  },
  {
    id: 'mikrotik',
    brand: 'MikroTik RouterOS v7',
    commands: [
      { label: 'Active PPPoE sessions', cmd: '/ppp active print count-only\n/ppp active print' },
      { label: 'Firewall drop hits', cmd: '/ip firewall filter print stats where action=drop' },
      { label: 'Conntrack table usage', cmd: '/ip firewall connection tracking print' },
      { label: 'BGP session status', cmd: '/routing bgp session print' },
      { label: 'Torch live traffic', cmd: '/tool torch interface=sfp-sfpplus1 src-address=0.0.0.0/0' },
    ],
  },
  {
    id: 'juniper',
    brand: 'Juniper Junos MX / SRX',
    commands: [
      { label: 'Subscriber summary', cmd: 'show subscribers summary' },
      { label: 'BGP peer summary', cmd: 'show bgp summary' },
      { label: 'Optical DOM diagnostics', cmd: 'show interfaces diagnostics optics xe-0/0/0' },
      { label: 'Firewall filter counters', cmd: 'show firewall' },
      { label: 'Commit confirmed (safe)', cmd: 'commit confirmed 5' },
    ],
  },
  {
    id: 'cisco',
    brand: 'Cisco IOS-XE / IOS-XR',
    commands: [
      { label: 'PPPoE session count', cmd: 'show pppoe session' },
      { label: 'BGP summary', cmd: 'show bgp ipv4 unicast summary' },
      { label: 'Optics / transceiver DOM', cmd: 'show interfaces transceiver detail' },
      { label: 'CPU & control-plane', cmd: 'show policy-map control-plane' },
      { label: 'Save config', cmd: 'write memory' },
    ],
  },
  {
    id: 'nokia',
    brand: 'Nokia SR OS 7750',
    commands: [
      { label: 'Active subscriber hosts', cmd: 'show service active-subscribers summary' },
      { label: 'BGP summary', cmd: 'show router bgp summary' },
      { label: 'Port optical diagnostics', cmd: 'show port 1/1/1 optical' },
      { label: 'Save running config', cmd: 'admin save' },
    ],
  },
];

interface IspCalculatorsProps {
  activeDevice: NetworkDevice;
  onRunGuidedDiagnostic?: (title: string, command: string) => void;
}

export function IspCalculators({ activeDevice, onRunGuidedDiagnostic }: IspCalculatorsProps) {
  const [tab, setTab] = useState<'optical' | 'otdr' | 'bandwidth' | 'cli'>('optical');

  const [specId, setSpecId] = useState('gpon-cplus');
  const [txPowerOverride, setTxPowerOverride] = useState('');
  const [splitter1, setSplitter1] = useState('1:8');
  const [splitter2, setSplitter2] = useState('1:8');
  const [fiberKm, setFiberKm] = useState('4.5');
  const [wavelength, setWavelength] = useState('1490nm (GPON Down)');
  const [spliceCount, setSpliceCount] = useState('6');
  const [connectorCount, setConnectorCount] = useState('4');

  const [tier50, setTier50] = useState('400');
  const [tier100, setTier100] = useState('350');
  const [tier250, setTier250] = useState('120');
  const [tier500, setTier500] = useState('30');
  const [contention, setContention] = useState('16');
  const [concurrencyPct, setConcurrencyPct] = useState('65');
  const [overheadPct, setOverheadPct] = useState('15');
  const [costPerMbps, setCostPerMbps] = useState('0.85');

  const [selectedBrand, setSelectedBrand] = useState('huawei');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const opticalCalc = useMemo(() => {
    const spec = OPTICAL_SPECS.find((s) => s.id === specId) ?? OPTICAL_SPECS[1];
    const txDbm = txPowerOverride.trim() ? Number(txPowerOverride) : spec.typicalTxDbm;
    const sp1 = SPLITTER_LOSS_DB[splitter1] ?? 0;
    const sp2 = SPLITTER_LOSS_DB[splitter2] ?? 0;
    const km = Math.max(0, Number(fiberKm) || 0);
    const fiberLoss = km * (WAVELENGTH_LOSS_PER_KM[wavelength] ?? 0.25);
    const spliceLoss = Math.max(0, Number(spliceCount) || 0) * 0.1;
    const connectorLoss = Math.max(0, Number(connectorCount) || 0) * 0.3;
    const safetyAging = 2.0;

    const totalPassiveLoss = sp1 + sp2 + fiberLoss + spliceLoss + connectorLoss;
    const totalWithMargin = totalPassiveLoss + safetyAging;
    const expectedRxDbm = txDbm - totalPassiveLoss;
    const worstCaseRxDbm = txDbm - totalWithMargin;
    const remainingMargin = expectedRxDbm - spec.rxSensitivityDbm;
    const overloaded = expectedRxDbm > spec.rxOverloadDbm;
    const passed = !overloaded && worstCaseRxDbm >= spec.rxSensitivityDbm;
    const warning = !overloaded && !passed && expectedRxDbm >= spec.rxSensitivityDbm;

    return {
      spec,
      txDbm,
      sp1,
      sp2,
      fiberLoss,
      spliceLoss,
      connectorLoss,
      safetyAging,
      totalPassiveLoss,
      totalWithMargin,
      expectedRxDbm,
      worstCaseRxDbm,
      remainingMargin,
      verdict: overloaded
        ? 'Overload Risk — Add Optical Attenuator'
        : passed
          ? 'Pass — Healthy FTTH Signal Margin'
          : warning
            ? 'Marginal — Works Today, Low Aging Margin'
            : 'Fail — Exceeds Optical Sensitivity Limit',
      verdictColor: overloaded || (!passed && !warning) ? 'text-red-700' : warning ? 'text-amber-700' : 'text-emerald-700',
    };
  }, [specId, txPowerOverride, splitter1, splitter2, fiberKm, wavelength, spliceCount, connectorCount]);

  const bwCalc = useMemo(() => {
    const c50 = Math.max(0, Number(tier50) || 0);
    const c100 = Math.max(0, Number(tier100) || 0);
    const c250 = Math.max(0, Number(tier250) || 0);
    const c500 = Math.max(0, Number(tier500) || 0);
    const totalSubs = c50 + c100 + c250 + c500;
    const oversubscribedMbps = c50 * 50 + c100 * 100 + c250 * 250 + c500 * 500;
    const ratio = Math.max(1, Number(contention) || 1);
    const conc = Math.min(100, Math.max(1, Number(concurrencyPct) || 50)) / 100;
    const overhead = Math.max(0, Number(overheadPct) || 0) / 100;
    const requiredMbps = (oversubscribedMbps / ratio) * conc * (1 + overhead);
    const requiredGbps = requiredMbps / 1000;
    const recommendedPort =
      requiredGbps <= 0.8
        ? '1G SFP'
        : requiredGbps <= 8
          ? '10G SFP+ (LACP 2x10G recommended)'
          : requiredGbps <= 20
            ? '25G SFP28 or 2x10G LACP'
            : requiredGbps <= 80
              ? '100G QSFP28'
              : '2x100G QSFP28 Redundant';
    const monthlyTransitCost = requiredMbps * Math.max(0, Number(costPerMbps) || 0);
    return { totalSubs, oversubscribedMbps, requiredMbps, requiredGbps, recommendedPort, monthlyTransitCost };
  }, [tier50, tier100, tier250, tier500, contention, concurrencyPct, overheadPct, costPerMbps]);

  const activeBrandSheet =
    TROUBLESHOOT_CHEATSHEET.find((b) => b.id === selectedBrand) ?? TROUBLESHOOT_CHEATSHEET[0];

  async function handleCopyCmd(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Optical &amp; ISP Engineering Calculators
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Calculate GPON/XGS-PON optical link budgets, run OTDR fiber break traces, size upstream transit capacity, and copy multi-brand troubleshooting CLI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              ['optical', 'Optical Power Budget'],
              ['otdr', 'OTDR Break Finder'],
              ['bandwidth', 'Bandwidth & Contention'],
              ['cli', 'Quick Diagnostics CLI'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'optical' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">FTTH Link Parameters</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">OLT SFP Optical Class</span>
                <select value={specId} onChange={(e) => setSpecId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {OPTICAL_SPECS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Actual OLT TX Power (dBm, optional)</span>
                <input value={txPowerOverride} onChange={(e) => setTxPowerOverride(e.target.value)} placeholder={`Default typical: +${opticalCalc.spec.typicalTxDbm} dBm`} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Primary Splitter (OLT / FDT)</span>
                <select value={splitter1} onChange={(e) => setSplitter1(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono">
                  {Object.entries(SPLITTER_LOSS_DB).map(([k, v]) => <option key={k} value={k}>{k} ({v.toFixed(1)} dB)</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Secondary Splitter (NAP / FAT)</span>
                <select value={splitter2} onChange={(e) => setSplitter2(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono">
                  {Object.entries(SPLITTER_LOSS_DB).map(([k, v]) => <option key={k} value={k}>{k} ({v.toFixed(1)} dB)</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Fiber Distance (km)</span>
                <input type="number" step="0.1" value={fiberKm} onChange={(e) => setFiberKm(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Wavelength Attenuation</span>
                <select value={wavelength} onChange={(e) => setWavelength(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {Object.entries(WAVELENGTH_LOSS_PER_KM).map(([k, v]) => <option key={k} value={k}>{k} ({v} dB/km)</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">Fusion Splices (0.1 dB each)</span>
                <input type="number" value={spliceCount} onChange={(e) => setSpliceCount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600 font-medium">SC/APC Connectors (0.3 dB each)</span>
                <input type="number" value={connectorCount} onChange={(e) => setConnectorCount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Expected ONT RX Power</div>
              <div className="mt-1 text-3xl font-semibold font-mono text-slate-900 tabular-nums">{opticalCalc.expectedRxDbm.toFixed(2)} dBm</div>
              <div className={`mt-1 text-xs font-semibold ${opticalCalc.verdictColor}`}>{opticalCalc.verdict}</div>
            </div>
            <div className="border-t border-slate-200 pt-3 space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between"><span className="font-sans text-slate-600">OLT Launch Power</span><span className="text-slate-900">+{opticalCalc.txDbm.toFixed(2)} dBm</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">Splitter Loss ({splitter1} + {splitter2})</span><span className="text-slate-900">-{(opticalCalc.sp1 + opticalCalc.sp2).toFixed(2)} dB</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">Fiber Loss ({fiberKm} km)</span><span className="text-slate-900">-{opticalCalc.fiberLoss.toFixed(2)} dB</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">Splices &amp; Connectors</span><span className="text-slate-900">-{(opticalCalc.spliceLoss + opticalCalc.connectorLoss).toFixed(2)} dB</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold"><span className="font-sans text-slate-800">Total Passive Loss</span><span className="text-slate-900">{opticalCalc.totalPassiveLoss.toFixed(2)} dB</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">Worst-case (2.0 dB aging)</span><span className="text-slate-900">{opticalCalc.worstCaseRxDbm.toFixed(2)} dBm</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">ONT Sensitivity Floor</span><span className="text-slate-900">{opticalCalc.spec.rxSensitivityDbm.toFixed(1)} dBm</span></div>
              <div className="flex justify-between"><span className="font-sans text-slate-600">Margin Above Sensitivity</span><span className="text-slate-900">{opticalCalc.remainingMargin.toFixed(2)} dB</span></div>
            </div>
          </div>
        </div>
      )}

      {tab === 'otdr' && (
        <OpticalPowerMeterWidget
          device={activeDevice}
          onRunGuidedDiagnostic={onRunGuidedDiagnostic}
          defaultTab="otdr"
          showSectionNumber={false}
        />
      )}

      {tab === 'bandwidth' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">Subscriber Mix &amp; Contention Parameters</h2>
            <div className="grid grid-cols-2 gap-4">
              <label className="space-y-1"><span className="text-slate-600 font-medium">50 Mbps Subscribers</span><input type="number" value={tier50} onChange={(e) => setTier50(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">100 Mbps Subscribers</span><input type="number" value={tier100} onChange={(e) => setTier100(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">250 Mbps Subscribers</span><input type="number" value={tier250} onChange={(e) => setTier250(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">500 Mbps Subscribers</span><input type="number" value={tier500} onChange={(e) => setTier500(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Contention Ratio (1 : N)</span><input type="number" value={contention} onChange={(e) => setContention(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Peak Concurrency (%)</span><input type="number" value={concurrencyPct} onChange={(e) => setConcurrencyPct(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Protocol / Growth Buffer (%)</span><input type="number" value={overheadPct} onChange={(e) => setOverheadPct(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Upstream Cost / Mbps (USD)</span><input type="number" step="0.05" value={costPerMbps} onChange={(e) => setCostPerMbps(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Required Upstream CIR Transit</div>
              <div className="mt-1 text-3xl font-semibold font-mono text-slate-900 tabular-nums">{bwCalc.requiredGbps.toFixed(2)} Gbps</div>
              <div className="mt-1 text-xs font-mono text-slate-600 tabular-nums">({Math.round(bwCalc.requiredMbps).toLocaleString()} Mbps)</div>
            </div>
            <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-600">Total Subscribers</span><span className="font-mono font-semibold text-slate-900 tabular-nums">{bwCalc.totalSubs.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-slate-600">Total Sold (Oversubscribed)</span><span className="font-mono text-slate-900 tabular-nums">{(bwCalc.oversubscribedMbps / 1000).toFixed(2)} Gbps</span></div>
              <div className="flex justify-between"><span className="text-slate-600">Recommended Uplink Port</span><span className="font-semibold text-slate-900">{bwCalc.recommendedPort}</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><span className="text-slate-700 font-medium">Est. Monthly Transit Cost</span><span className="font-mono font-semibold text-slate-900 tabular-nums">${bwCalc.monthlyTransitCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span></div>
            </div>
          </div>
        </div>
      )}

      {tab === 'cli' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap gap-1.5 bg-slate-50">
            {TROUBLESHOOT_CHEATSHEET.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBrand(b.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedBrand === b.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {b.brand}
              </button>
            ))}
          </div>
          <div className="divide-y divide-slate-100">
            {activeBrandSheet.commands.map((item, idx) => {
              const key = `${activeBrandSheet.id}-${idx}`;
              const isCopied = copiedKey === key;
              return (
                <div key={key} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                    <pre className="p-3 bg-slate-950 text-slate-100 font-mono text-xs rounded-md overflow-x-auto">{item.cmd}</pre>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyCmd(key, item.cmd)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AdBsDateConverter />
    </div>
  );
}
