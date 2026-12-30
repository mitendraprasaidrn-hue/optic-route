import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, CheckCircle2, Clock, Copy, Globe, MapPin, Plus, Rocket, ShieldCheck, Terminal, Trash2 } from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { formatDualDate } from '../utils/nepaliDate';

export const LAUNCH_CHECKLIST_STORAGE_KEY = 'optiroute_isp_launch_checklist_v1';
export const COVERAGE_FATS_STORAGE_KEY = 'optiroute_isp_coverage_fats_v1';
export const BGP_UPSTREAMS_STORAGE_KEY = 'optiroute_isp_bgp_upstreams_v1';
export const INSTALL_LEADS_STORAGE_KEY = 'optiroute_isp_install_leads_v1';

export interface LaunchTask {
  id: string;
  phase: 'Regulatory & Legal' | 'Core & Transit' | 'Access & Billing' | 'Launch & NOC';
  title: string;
  owner: string;
  targetAd: string;
  status: 'Done' | 'In Progress' | 'Pending' | 'Blocked';
  critical: boolean;
  notes: string;
}

export interface CoverageFatBox {
  id: string;
  code: string;
  areaName: string;
  city: string;
  oltPort: string;
  splitterRatio: '1:8' | '1:16' | '1:32';
  totalPorts: number;
  usedPorts: number;
  signalDbm: number;
  status: 'Available' | 'Near Full' | 'Full' | 'Planned';
}

export interface InstallLead {
  id: string;
  customerName: string;
  phone: string;
  areaName: string;
  fatCode: string;
  requestedPlan: string;
  stage: 'New Lead' | 'Feasible' | 'Survey Pending' | 'Dispatched' | 'Installed';
  createdAtAd: string;
}

export interface UpstreamLink {
  id: string;
  provider: string;
  kind: 'Tier-1 IP Transit' | 'IXP Peering (NPIX)' | 'CDN Cache (GGC/FNA)' | 'Backup MPLS';
  asn: number;
  peerIp: string;
  capacityGbps: number;
  peakUsedGbps: number;
  latencyMs: number;
  monthlyCostUsd: number;
  status: 'Established' | 'Degraded' | 'Provisioning';
}

const DEFAULT_LAUNCH_TASKS: LaunchTask[] = [
  { id: 'lt-1', phase: 'Regulatory & Legal', title: 'NTA ISP Operating License & Frequency / RTDF Clearance', owner: 'Legal / Director', targetAd: '2026-12-25', status: 'Done', critical: true, notes: 'Company PAN/VAT registered & annual fee scheduled.' },
  { id: 'lt-2', phase: 'Regulatory & Legal', title: 'APNIC AS Number, IPv4 /22 & IPv6 /32 Allocation', owner: 'Network Architect', targetAd: '2026-12-30', status: 'Done', critical: true, notes: 'ROA/RPKI signed for origin validation.' },
  { id: 'lt-3', phase: 'Core & Transit', title: 'Primary & Backup Upstream BGP Transit Cross-Connect', owner: 'Core NOC', targetAd: '2027-01-05', status: 'Done', critical: true, notes: '10G primary + 10G backup live with NPIX peering.' },
  { id: 'lt-4', phase: 'Core & Transit', title: 'CGNAT Logging Server (RFC 6598 / 6-Month Retention)', owner: 'Security Lead', targetAd: '2027-01-10', status: 'In Progress', critical: true, notes: 'Syslog export verified for compliance.' },
  { id: 'lt-5', phase: 'Access & Billing', title: 'PPPoE & IPoE Dual-Stack BNG + FreeRADIUS CoA Verified', owner: 'NOC Engineer', targetAd: '2027-01-12', status: 'Done', critical: true, notes: 'Tested MikroTik CCR2116 & Juniper MX204 failover.' },
  { id: 'lt-6', phase: 'Access & Billing', title: 'Nepal Payment Gateways Live (eSewa / Khalti / Fonepay)', owner: 'Billing Lead', targetAd: '2027-01-15', status: 'In Progress', critical: true, notes: 'Sandbox callbacks passing; awaiting production keys.' },
  { id: 'lt-7', phase: 'Access & Billing', title: 'IRD-Compliant VAT (13%) & TSC Invoice Template Audit', owner: 'Finance / Accounts', targetAd: '2027-01-18', status: 'Done', critical: true, notes: 'Includes dual AD / BS Nepali billing dates.' },
  { id: 'lt-8', phase: 'Launch & NOC', title: '24/7 Call Center, Ticket SLA & Field Splicing Kit Ready', owner: 'Operations Manager', targetAd: '2027-01-22', status: 'Pending', critical: false, notes: 'OTDR, fusion splicer, and spare ONTs staged at POPs.' },
  { id: 'lt-9', phase: 'Launch & NOC', title: 'Commercial Soft Launch (First 100 Pilot Subscribers)', owner: 'Executive Team', targetAd: '2027-01-28', status: 'Pending', critical: true, notes: 'Validate speed profiles, IPTV multicast, and auto-expiry.' },
];

const DEFAULT_FATS: CoverageFatBox[] = [
  { id: 'fat-1', code: 'KTM-BAL-FAT-01', areaName: 'Baluwatar Ward 4', city: 'Kathmandu', oltPort: 'OLT-01 0/1/0', splitterRatio: '1:16', totalPorts: 16, usedPorts: 12, signalDbm: -19.2, status: 'Available' },
  { id: 'fat-2', code: 'KTM-BNS-FAT-04', areaName: 'Baneshwor Chowk', city: 'Kathmandu', oltPort: 'OLT-01 0/1/2', splitterRatio: '1:16', totalPorts: 16, usedPorts: 15, signalDbm: -21.8, status: 'Near Full' },
  { id: 'fat-3', code: 'LTP-JWL-FAT-02', areaName: 'Jawalakhel Ring', city: 'Lalitpur', oltPort: 'OLT-02 0/2/1', splitterRatio: '1:8', totalPorts: 8, usedPorts: 8, signalDbm: -20.1, status: 'Full' },
  { id: 'fat-4', code: 'PKR-LKS-FAT-09', areaName: 'Lakeside Road 6', city: 'Pokhara', oltPort: 'OLT-03 0/1/1', splitterRatio: '1:32', totalPorts: 32, usedPorts: 14, signalDbm: -22.6, status: 'Available' },
];

const DEFAULT_LEADS: InstallLead[] = [
  { id: 'ld-1', customerName: 'Prakash Adhikari', phone: '+977-9841223344', areaName: 'Baluwatar Ward 4', fatCode: 'KTM-BAL-FAT-01', requestedPlan: '200 Mbps + IPTV HD', stage: 'Feasible', createdAtAd: '2026-12-18' },
  { id: 'ld-2', customerName: 'Nisha Karki', phone: '+977-9851109988', areaName: 'Jawalakhel Ring', fatCode: 'LTP-JWL-FAT-02', requestedPlan: '300 Mbps Fiber', stage: 'Survey Pending', createdAtAd: '2026-12-19' },
  { id: 'ld-3', customerName: 'Everest Bakery Cafe', phone: '+977-9801122334', areaName: 'Lakeside Road 6', fatCode: 'PKR-LKS-FAT-09', requestedPlan: '150 Mbps Business SME', stage: 'Dispatched', createdAtAd: '2026-12-19' },
];

const DEFAULT_UPSTREAMS: UpstreamLink[] = [
  { id: 'up-1', provider: 'Tier-1 Global Transit (Airtel / Singtel)', kind: 'Tier-1 IP Transit', asn: 9498, peerIp: '203.10.20.1', capacityGbps: 20, peakUsedGbps: 14.2, latencyMs: 28, monthlyCostUsd: 4200, status: 'Established' },
  { id: 'up-2', provider: 'Nepal Internet Exchange (NPIX)', kind: 'IXP Peering (NPIX)', asn: 24542, peerIp: '198.32.172.1', capacityGbps: 40, peakUsedGbps: 18.6, latencyMs: 3.2, monthlyCostUsd: 450, status: 'Established' },
  { id: 'up-3', provider: 'Google GGC / Meta FNA Local Cache', kind: 'CDN Cache (GGC/FNA)', asn: 15169, peerIp: '10.250.10.2', capacityGbps: 30, peakUsedGbps: 21.4, latencyMs: 1.8, monthlyCostUsd: 0, status: 'Established' },
  { id: 'up-4', provider: 'Cross-Border Backup Transit', kind: 'Backup MPLS', asn: 45820, peerIp: '203.10.22.1', capacityGbps: 10, peakUsedGbps: 2.1, latencyMs: 34, monthlyCostUsd: 2100, status: 'Established' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface IspLaunchHubProps {
  activeDevice: NetworkDevice;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

export function IspLaunchHub({ activeDevice, onPushScriptToDevice }: IspLaunchHubProps) {
  const [subView, setSubView] = useState<'checklist' | 'coverage' | 'bgp'>('checklist');
  const [tasks, setTasks] = useState<LaunchTask[]>(() => loadJson(LAUNCH_CHECKLIST_STORAGE_KEY, DEFAULT_LAUNCH_TASKS));
  const [fats, setFats] = useState<CoverageFatBox[]>(() => loadJson(COVERAGE_FATS_STORAGE_KEY, DEFAULT_FATS));
  const [leads, setLeads] = useState<InstallLead[]>(() => loadJson(INSTALL_LEADS_STORAGE_KEY, DEFAULT_LEADS));
  const [upstreams, setUpstreams] = useState<UpstreamLink[]>(() => loadJson(BGP_UPSTREAMS_STORAGE_KEY, DEFAULT_UPSTREAMS));
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<LaunchTask['phase']>('Access & Billing');
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('+977-98');
  const [newLeadFat, setNewLeadFat] = useState(fats[0]?.code ?? '');
  const [newLeadPlan, setNewLeadPlan] = useState('200 Mbps Fiber');
  const [localAsn, setLocalAsn] = useState('139999');
  const [copied, setCopied] = useState(false);

  useEffect(() => { try { localStorage.setItem(LAUNCH_CHECKLIST_STORAGE_KEY, JSON.stringify(tasks)); } catch { /* ignore */ } }, [tasks]);
  useEffect(() => { try { localStorage.setItem(COVERAGE_FATS_STORAGE_KEY, JSON.stringify(fats)); } catch { /* ignore */ } }, [fats]);
  useEffect(() => { try { localStorage.setItem(INSTALL_LEADS_STORAGE_KEY, JSON.stringify(leads)); } catch { /* ignore */ } }, [leads]);
  useEffect(() => { try { localStorage.setItem(BGP_UPSTREAMS_STORAGE_KEY, JSON.stringify(upstreams)); } catch { /* ignore */ } }, [upstreams]);

  const doneCount = tasks.filter((t) => t.status === 'Done').length;
  const readinessPct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const totalFatPorts = fats.reduce((s, f) => s + f.totalPorts, 0);
  const usedFatPorts = fats.reduce((s, f) => s + f.usedPorts, 0);
  const totalCapGbps = upstreams.reduce((s, u) => s + u.capacityGbps, 0);
  const totalPeakGbps = upstreams.reduce((s, u) => s + u.peakUsedGbps, 0);

  const bgpCliLines = useMemo(() => [
    `# Core Border BGP & Peering Template — Local AS${localAsn}`,
    `router bgp ${localAsn}`,
    ` bgp router-id 103.100.1.1`,
    ` bgp log-neighbor-changes`,
    ...upstreams.slice(0, 2).flatMap((u) => [
      ` neighbor ${u.peerIp} remote-as ${u.asn}`,
      ` neighbor ${u.peerIp} description "${u.provider}"`,
    ]),
    ` address-family ipv4 unicast`,
    `  network 103.100.0.0/22`,
    `  maximum-paths 4`,
    ` exit-address-family`,
  ], [localAsn, upstreams]);

  function addLaunchTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [...prev, { id: `lt-${Date.now()}`, phase: newTaskPhase, title: newTaskTitle.trim(), owner: 'NOC Lead', targetAd: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10), status: 'Pending', critical: false, notes: '' }]);
    setNewTaskTitle('');
  }

  function addLead(e: React.FormEvent) {
    e.preventDefault();
    if (!newLeadName.trim()) return;
    const fat = fats.find((f) => f.code === newLeadFat);
    setLeads((prev) => [{ id: `ld-${Date.now()}`, customerName: newLeadName.trim(), phone: newLeadPhone.trim(), areaName: fat?.areaName || 'Unassigned Area', fatCode: newLeadFat, requestedPlan: newLeadPlan, stage: fat && fat.usedPorts < fat.totalPorts ? 'Feasible' : 'Survey Pending', createdAtAd: new Date().toISOString().slice(0, 10) }, ...prev]);
    setNewLeadName('');
  }

  async function copyCli() {
    try { await navigator.clipboard.writeText(bgpCliLines.join('\n')); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 mb-1"><Rocket className="w-3.5 h-3.5" />Commercial ISP Launch &amp; Growth Suite</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">ISP Launch Hub &amp; Capacity Planner</h1>
          <p className="text-sm text-slate-600 mt-1">Go-live regulatory checklist, FAT/ODF port feasibility &amp; lead dispatch, and BGP upstream peering capacity planning.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {([['checklist', `Launch Readiness (${readinessPct}%)`], ['coverage', `FAT Feasibility & Leads (${leads.length})`], ['bgp', `BGP & Upstream (${totalCapGbps}G)`]] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setSubView(id)} className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>{label}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4"><div className="text-xs font-medium text-slate-500">Launch Readiness</div><div className="mt-1.5 flex items-baseline gap-2"><span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">{readinessPct}%</span><span className="text-[11px] text-slate-500">({doneCount}/{tasks.length})</span></div><div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-600 rounded-full" style={{ width: `${readinessPct}%` }} /></div></div>
        <div className="p-4"><div className="text-xs font-medium text-slate-500">FAT Port Capacity</div><div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">{totalFatPorts - usedFatPorts} <span className="text-xs font-normal text-slate-500">free / {totalFatPorts}</span></div></div>
        <div className="p-4"><div className="text-xs font-medium text-slate-500">Pending Install Leads</div><div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">{leads.filter((l) => l.stage !== 'Installed').length}</div></div>
        <div className="p-4"><div className="text-xs font-medium text-slate-500">Upstream Peak Load</div><div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">{totalPeakGbps.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ {totalCapGbps} Gbps</span></div></div>
      </div>

      {subView === 'checklist' && (
        <div className="space-y-4">
          <form onSubmit={addLaunchTask} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-2 items-center">
            <select value={newTaskPhase} onChange={(e) => setNewTaskPhase(e.target.value as LaunchTask['phase'])} className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"><option value="Regulatory & Legal">Regulatory &amp; Legal</option><option value="Core & Transit">Core &amp; Transit</option><option value="Access & Billing">Access &amp; Billing</option><option value="Launch & NOC">Launch &amp; NOC</option></select>
            <input value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Add custom ISP launch milestone..." className="flex-1 min-w-[240px] px-3 py-2 text-xs border border-slate-300 rounded-md" />
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"><Plus className="w-3.5 h-3.5" />Add Gate</button>
          </form>
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600"><tr><th className="px-4 py-2.5 font-medium">Phase</th><th className="px-4 py-2.5 font-medium">Launch Milestone</th><th className="px-4 py-2.5 font-medium">Owner</th><th className="px-4 py-2.5 font-medium">Target (AD / BS)</th><th className="px-4 py-2.5 font-medium">Status</th><th className="px-4 py-2.5 font-medium text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-200">
                  {tasks.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600 font-medium">{t.phase}</td>
                      <td className="px-4 py-3"><div className="flex items-center gap-2"><span className="font-semibold text-slate-900">{t.title}</span>{t.critical && <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">Go-Live Blocker</span>}</div>{t.notes && <div className="text-[11px] text-slate-500 mt-0.5">{t.notes}</div>}</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{t.owner}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">{formatDualDate(t.targetAd)}</td>
                      <td className="px-4 py-3 whitespace-nowrap"><select value={t.status} onChange={(e) => setTasks((prev) => prev.map((x) => x.id === t.id ? { ...x, status: e.target.value as LaunchTask['status'] } : x))} className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${t.status === 'Done' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : t.status === 'In Progress' ? 'bg-blue-50 text-blue-800 border-blue-200' : t.status === 'Blocked' ? 'bg-red-50 text-red-800 border-red-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}><option value="Done">Done</option><option value="In Progress">In Progress</option><option value="Pending">Pending</option><option value="Blocked">Blocked</option></select></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap"><button type="button" onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))} className="p-1.5 text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"><Trash2 className="w-3 h-3" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subView === 'coverage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><MapPin className="w-4 h-4 text-red-700" />Fiber Distribution Boxes (FAT / FDB) &amp; Splitter Capacity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fats.map((fat) => {
                const pct = Math.round((fat.usedPorts / fat.totalPorts) * 100);
                return (
                  <div key={fat.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2"><div><div className="font-mono text-xs font-bold text-slate-900">{fat.code}</div><div className="text-xs text-slate-600">{fat.areaName}, {fat.city}</div></div><span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${fat.status === 'Available' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : fat.status === 'Near Full' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>{fat.status}</span></div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-md p-2 font-mono"><div><span className="text-slate-400 block">Splitter</span><strong className="text-slate-800">{fat.splitterRatio}</strong></div><div><span className="text-slate-400 block">Signal</span><strong className="text-slate-800">{fat.signalDbm} dBm</strong></div><div><span className="text-slate-400 block">Ports</span><strong className="text-slate-800">{fat.usedPorts}/{fat.totalPorts}</strong></div></div>
                    <div><div className="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-600' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div><div className="mt-1.5 flex items-center justify-between text-[11px]"><span className="text-slate-500">{fat.oltPort}</span><button type="button" onClick={() => setFats((prev) => prev.map((x) => { if (x.id !== fat.id) return x; const next = Math.min(x.totalPorts, x.usedPorts + 1); return { ...x, usedPorts: next, status: next >= x.totalPorts ? 'Full' : next >= x.totalPorts * 0.8 ? 'Near Full' : 'Available' }; }))} className="text-slate-700 font-medium hover:underline cursor-pointer">+ Allocate Port</button></div></div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-700" />New Customer Feasibility &amp; Install Leads</h2>
            <form onSubmit={addLead} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2"><input required value={newLeadName} onChange={(e) => setNewLeadName(e.target.value)} placeholder="Customer Name" className="px-3 py-2 border border-slate-300 rounded-md" /><input value={newLeadPhone} onChange={(e) => setNewLeadPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 border border-slate-300 rounded-md font-mono" /></div>
              <div className="grid grid-cols-2 gap-2"><select value={newLeadFat} onChange={(e) => setNewLeadFat(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-md bg-white font-mono">{fats.map((f) => <option key={f.id} value={f.code}>{f.code} ({f.totalPorts - f.usedPorts} free)</option>)}</select><input value={newLeadPlan} onChange={(e) => setNewLeadPlan(e.target.value)} placeholder="Requested Plan" className="px-3 py-2 border border-slate-300 rounded-md" /></div>
              <button type="submit" className="w-full py-2 font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Check Feasibility &amp; Save Lead</button>
            </form>
            <div className="space-y-2">
              {leads.map((ld) => (
                <div key={ld.id} className="bg-white border border-slate-200 rounded-lg p-3 text-xs flex items-center justify-between gap-2">
                  <div><div className="font-semibold text-slate-900">{ld.customerName}</div><div className="text-[11px] text-slate-500 font-mono">{ld.fatCode} · {ld.requestedPlan} · {ld.phone}</div></div>
                  <select value={ld.stage} onChange={(e) => setLeads((prev) => prev.map((x) => x.id === ld.id ? { ...x, stage: e.target.value as InstallLead['stage'] } : x))} className="px-2 py-1 text-[11px] font-medium border border-slate-300 rounded bg-slate-50"><option value="New Lead">New Lead</option><option value="Feasible">Feasible</option><option value="Survey Pending">Survey Pending</option><option value="Dispatched">Dispatched</option><option value="Installed">Installed</option></select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subView === 'bgp' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upstreams.map((up) => {
              const util = Math.round((up.peakUsedGbps / up.capacityGbps) * 100);
              return (
                <div key={up.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2"><div><div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wide"><Globe className="w-3.5 h-3.5 text-blue-600" />{up.kind}</div><h3 className="text-sm font-semibold text-slate-900 mt-0.5">{up.provider}</h3><div className="text-[11px] font-mono text-slate-500 mt-0.5">AS{up.asn} · Peer {up.peerIp} · {up.latencyMs} ms RTT</div></div><span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200"><CheckCircle2 className="w-3 h-3" />{up.status}</span></div>
                  <div><div className="flex justify-between text-xs mb-1"><span className="text-slate-600">Peak Bandwidth Utilization</span><span className="font-mono font-semibold text-slate-900">{up.peakUsedGbps} / {up.capacityGbps} Gbps ({util}%)</span></div><div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${util >= 80 ? 'bg-red-600' : util >= 65 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${Math.min(100, util)}%` }} /></div></div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100"><span>Est. MRC: <strong className="font-mono text-slate-800">{up.monthlyCostUsd === 0 ? 'Free (Cache)' : `$${up.monthlyCostUsd}/mo`}</strong></span><button type="button" onClick={() => setUpstreams((prev) => prev.map((x) => x.id === up.id ? { ...x, peakUsedGbps: Number(Math.min(x.capacityGbps, x.peakUsedGbps + 1.5).toFixed(1)) } : x))} className="inline-flex items-center gap-0.5 text-slate-700 hover:text-slate-950 font-medium cursor-pointer">Simulate Peak <ArrowUpRight className="w-3 h-3" /></button></div>
                </div>
              );
            })}
          </div>
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs"><span className="font-semibold text-slate-900">Core BGP Peering Snippet</span><label className="inline-flex items-center gap-1.5 text-slate-600"><span>Local ASN:</span><input value={localAsn} onChange={(e) => setLocalAsn(e.target.value.replace(/\D/g, ''))} className="w-24 px-2 py-1 border border-slate-300 rounded font-mono" /></label></div>
              <div className="flex items-center gap-2"><button type="button" onClick={() => void copyCli()} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer">{copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy'}</button><button type="button" onClick={() => onPushScriptToDevice(`Core BGP AS${localAsn} Config`, bgpCliLines)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"><Terminal className="w-3.5 h-3.5" />Push to {activeDevice.hostname}</button></div>
            </div>
            <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">{bgpCliLines.join('\n')}</pre>
          </section>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />Connect SNMP/sFlow collector APIs for live telemetry.</p>
        </div>
      )}
    </div>
  );
}
