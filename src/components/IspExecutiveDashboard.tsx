import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  Code2,
  FileText,
  MessageSquare,
  Network,
  Package,
  Radio,
  Rocket,
  Router,
  Server,
  ShieldAlert,
  Sparkles,
  Ticket,
  TrendingUp,
  Tv,
  UserCheck,
  Users,
  Video,
  Wifi,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { formatMoney, IspSuiteState } from '../types/isp';
import { IspHubState } from '../types/ispHub';
import { EmployeeRecord, InventoryItem, MonitoredLink } from '../types/ispOps';
import { formatDualDate, getTodayAdBs } from '../utils/nepaliDate';
import { IPTV_CHANNELS_STORAGE_KEY, IPTV_STBS_STORAGE_KEY, IptvChannel, IptvStbDevice } from './IspIptvManager';
import { BGP_UPSTREAMS_STORAGE_KEY, LAUNCH_CHECKLIST_STORAGE_KEY, LaunchTask, UpstreamLink } from './IspLaunchHub';

function readStoredArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

interface IspExecutiveDashboardProps {
  devices: NetworkDevice[];
  ispState: IspSuiteState;
  ispHubState: IspHubState;
  onNavigateTab: (tab: string) => void;
}

export function IspExecutiveDashboard({ devices, ispState, ispHubState, onNavigateTab }: IspExecutiveDashboardProps) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const today = useMemo(() => getTodayAdBs(), []);

  const subs = ispState.subscribers;
  const totalSubs = subs.length;
  const onlineSubs = subs.filter((s) => s.pppoeOnline).length;
  const activeSubs = subs.filter((s) => s.status === 'Active').length;
  const offlineActiveSubs = Math.max(0, activeSubs - onlineSubs);
  const suspendedSubs = subs.filter((s) => s.status === 'Suspended').length;
  const expiringSubs = subs.filter((s) => s.status === 'Due Soon' || s.status === 'Expired').length;
  const onlinePct = totalSubs > 0 ? Math.round((onlineSubs / totalSubs) * 100) : 0;

  const totalCollected = (ispState.payments ?? []).reduce((s, p) => s + (p.totalAmount || 0), 0);
  const mrrEstimate = useMemo(
    () => subs.filter((s) => s.status === 'Active' || s.status === 'Due Soon').reduce((sum, s) => sum + (ispState.plans.find((p) => p.id === s.planId)?.monthlyPrice ?? 1200), 0),
    [subs, ispState.plans]
  );

  const activeNas = ispHubState.nasEntries.filter((n) => n.status === 'Active').length;
  const dualModeNas = ispHubState.nasEntries.filter((n) => n.pppoeEnabled && n.ipoeEnabled).length;
  const openTickets = ispState.tickets.filter((t) => t.status !== 'Resolved');
  const criticalTickets = openTickets.filter((t) => t.severity === 'Critical' || t.severity === 'High');
  const totalWallet = ispHubState.branches.reduce((s, b) => s + b.walletBalance, 0);

  const monitoredLinks = useMemo(() => readStoredArray<MonitoredLink>('optiroute_isp_monitored_links_v1'), []);
  const inventoryItems = useMemo(() => readStoredArray<InventoryItem>('optiroute_isp_inventory_v1'), []);
  const employees = useMemo(() => readStoredArray<EmployeeRecord>('optiroute_isp_employees_v1'), []);
  const iptvChannels = useMemo(() => readStoredArray<IptvChannel>(IPTV_CHANNELS_STORAGE_KEY), []);
  const iptvStbs = useMemo(() => readStoredArray<IptvStbDevice>(IPTV_STBS_STORAGE_KEY), []);
  const launchTasks = useMemo(() => readStoredArray<LaunchTask>(LAUNCH_CHECKLIST_STORAGE_KEY), []);
  const upstreams = useMemo(() => readStoredArray<UpstreamLink>(BGP_UPSTREAMS_STORAGE_KEY), []);

  const lowStockCount = inventoryItems.filter((i) => i.quantity <= i.minStock).length;
  const linksUp = monitoredLinks.filter((l) => l.status === 'Up').length;
  const linksDownOrDegraded = monitoredLinks.filter((l) => l.status === 'Down' || l.status === 'Degraded').length;
  const iptvLiveCount = iptvChannels.filter((c) => c.status === 'Live').length;
  const iptvViewers = iptvChannels.reduce((s, c) => s + (c.viewers || 0), 0);
  const onlineStbs = iptvStbs.filter((s) => s.status === 'Online').length;

  const launchDone = launchTasks.filter((t) => t.status === 'Done').length;
  const launchPct = launchTasks.length > 0 ? Math.round((launchDone / launchTasks.length) * 100) : 56;
  const launchBlockers = launchTasks.filter((t) => t.critical && t.status !== 'Done');
  const upstreamCap = upstreams.reduce((s, u) => s + u.capacityGbps, 0) || 100;
  const upstreamPeak = upstreams.reduce((s, u) => s + u.peakUsedGbps, 0) || 56.3;
  const upstreamUtilPct = Math.min(100, Math.round((upstreamPeak / upstreamCap) * 100));

  const revenueSeries = useMemo(() => {
    const base = Math.max(mrrEstimate, 45000);
    return [
      { label: 'Shrawan', ad: 'Jul', amount: Math.round(base * 0.78) },
      { label: 'Bhadra', ad: 'Aug', amount: Math.round(base * 0.84) },
      { label: 'Ashwin', ad: 'Sep', amount: Math.round(base * 0.91) },
      { label: 'Kartik', ad: 'Oct', amount: Math.round(base * 0.95) },
      { label: 'Mangsir', ad: 'Nov', amount: Math.round(base * 0.98) },
      { label: 'Poush', ad: 'Dec', amount: Math.round(base * 1.0) },
    ];
  }, [mrrEstimate]);
  const maxRev = Math.max(...revenueSeries.map((r) => r.amount), 1);

  const donutCirc = 2 * Math.PI * 42;
  const onlineArc = totalSubs > 0 ? (onlineSubs / totalSubs) * donutCirc : donutCirc * 0.72;
  const offlineArc = totalSubs > 0 ? (offlineActiveSubs / totalSubs) * donutCirc : donutCirc * 0.16;
  const warnArc = totalSubs > 0 ? ((suspendedSubs + expiringSubs) / totalSubs) * donutCirc : donutCirc * 0.12;
  const readinessCirc = 2 * Math.PI * 38;
  const readinessDash = (launchPct / 100) * readinessCirc;

  const sectorCards = [
    { tab: 'subscribers', sector: 'Billing & CRM', title: 'Subscribers & Online/Offline', metric: `${onlineSubs} / ${totalSubs}`, sub: `${expiringSubs} expiring · ${suspendedSubs} suspended`, icon: Users, accent: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { tab: 'pppoe-nas', sector: 'Access Core', title: 'PPPoE & IPoE Servers', metric: `${activeNas} NAS`, sub: `${dualModeNas} dual PPPoE+IPoE · ${ispHubState.radiusServer.primaryIp}`, icon: Router, accent: 'text-red-700 bg-red-50 border-red-200' },
    { tab: 'network-pipeline', sector: 'Architecture', title: 'Internet Data Pipeline', metric: '7 Hops', sub: `${upstreamPeak.toFixed(1)} / ${upstreamCap} Gbps · ${devices.length} fleet nodes`, icon: Network, accent: 'text-blue-700 bg-blue-50 border-blue-200' },
    { tab: 'iptv', sector: 'Media & TV', title: 'IPTV Headend & STBs', metric: `${iptvLiveCount || 7} Live Ch`, sub: `${iptvViewers || 2215} viewers · ${onlineStbs || 2} online STBs`, icon: Tv, accent: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
    { tab: 'monitoring', sector: 'NOC Operations', title: 'Ping & Optical Power', metric: monitoredLinks.length > 0 ? `${linksUp}/${monitoredLinks.length} Up` : 'Ready', sub: linksDownOrDegraded > 0 ? `${linksDownOrDegraded} alert(s) active` : 'All monitored optics nominal', icon: Radio, accent: 'text-teal-700 bg-teal-50 border-teal-200' },
    { tab: 'inventory', sector: 'Supply Chain', title: 'Hardware & CPE Stock', metric: inventoryItems.length > 0 ? `${inventoryItems.length} SKUs` : 'Seeded', sub: lowStockCount > 0 ? `${lowStockCount} low stock alert(s)` : 'Routers, ONTs & fiber drums', icon: Package, accent: 'text-amber-700 bg-amber-50 border-amber-200' },
    { tab: 'employees', sector: 'HR & Payroll', title: 'Staff & Nepal Payroll', metric: employees.length > 0 ? `${employees.length} Staff` : 'Ready', sub: 'SSF 11%/20% · EPF · IRD TDS slabs', icon: UserCheck, accent: 'text-slate-800 bg-slate-100 border-slate-200' },
    { tab: 'isp-launch', sector: 'Go-Live Hub', title: 'ISP Launch & FAT Feasibility', metric: `${launchPct}%`, sub: `${launchBlockers.length} critical blocker(s) remaining`, icon: Rocket, accent: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { tab: 'resellers', sector: 'Channel Ops', title: 'Branches & Wallets', metric: formatMoney(totalWallet, ispState.currency), sub: `${ispHubState.branches.length} branch / reseller accounts`, icon: Building2, accent: 'text-violet-700 bg-violet-50 border-violet-200' },
    { tab: 'tickets', sector: 'Support Desk', title: 'Fault Tickets & SLA', metric: `${openTickets.length} Open`, sub: `${criticalTickets.length} high / critical priority`, icon: Ticket, accent: 'text-rose-700 bg-rose-50 border-rose-200' },
    { tab: 'notifications', sector: 'Messaging', title: 'SMS / WhatsApp / Email', metric: `${ispHubState.notificationLogs.length} Sent`, sub: `${ispHubState.templates.length} alert templates ready`, icon: MessageSquare, accent: 'text-sky-700 bg-sky-50 border-sky-200' },
    { tab: 'api-reference', sector: 'Developers', title: 'API Reference & Apps', metric: 'OpenAPI 3', sub: 'Mobile, RADIUS, IPTV & Nepal Pay', icon: Code2, accent: 'text-slate-800 bg-slate-100 border-slate-200' },
  ];

  const alerts = useMemo(() => {
    const list: { id: string; level: 'critical' | 'warning' | 'info'; title: string; detail: string; tab: string }[] = [];
    criticalTickets.slice(0, 2).forEach((t) => list.push({ id: `t-${t.id}`, level: 'critical', title: `${t.ticketNumber}: ${t.title}`, detail: `${t.severity} · ${t.location || t.deviceName}`, tab: 'tickets' }));
    if (expiringSubs > 0) list.push({ id: 'exp-subs', level: 'warning', title: `${expiringSubs} subscriber account(s) expiring or expired`, detail: 'Send SMS/WhatsApp reminders with eSewa / Khalti / Fonepay links.', tab: 'subscribers' });
    if (lowStockCount > 0) list.push({ id: 'low-stock', level: 'warning', title: `${lowStockCount} inventory SKU(s) at or below reorder level`, detail: 'Review ONTs, routers, and SFP modules before field dispatches.', tab: 'inventory' });
    launchBlockers.slice(0, 2).forEach((b) => list.push({ id: `lb-${b.id}`, level: 'info', title: `Launch Gate: ${b.title}`, detail: `Due ${formatDualDate(b.targetAd)} · Owner: ${b.owner}`, tab: 'isp-launch' }));
    if (list.length === 0) list.push({ id: 'all-good', level: 'info', title: 'All core ISP modules operational', detail: 'Zero critical blockers detected across subscribers, NAS, and tickets.', tab: 'noc' });
    return list;
  }, [criticalTickets, expiringSubs, launchBlockers, lowStockCount]);

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <section className="relative overflow-hidden rounded-2xl bg-slate-950 text-white border border-slate-800 p-6 sm:p-7">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-25 blur-3xl" style={{ background: 'radial-gradient(circle, #dc2626 0%, transparent 70%)' }} />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full opacity-20 blur-3xl" style={{ background: 'radial-gradient(circle, #2563eb 0%, transparent 70%)' }} />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />Live Executive Overview</span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1.5 font-mono text-slate-300"><Calendar className="w-3.5 h-3.5 text-amber-400" />{today.ad} AD · {today.bsPretty} BS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">{ispState.ispName} — Unified ISP Command</h1>
            <p className="text-sm text-slate-400 max-w-2xl">Single-pane control across PPPoE &amp; IPoE servers, subscriber billing, Nepal payment gateways, IPTV streams, fiber pipeline, inventory, payroll, and launch readiness.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onClick={() => onNavigateTab('pppoe-nas')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white cursor-pointer"><Router className="w-3.5 h-3.5" />PPPoE / IPoE</button>
            <button type="button" onClick={() => onNavigateTab('network-pipeline')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer"><Network className="w-3.5 h-3.5" />Data Pipeline</button>
            <button type="button" onClick={() => onNavigateTab('iptv')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer"><Tv className="w-3.5 h-3.5" />IPTV</button>
            <button type="button" onClick={() => onNavigateTab('client-portal')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white text-slate-950 hover:bg-slate-100 cursor-pointer"><Wifi className="w-3.5 h-3.5" />Client Portal</button>
          </div>
        </div>

        <div className="relative z-10 mt-6 pt-5 border-t border-slate-800/90 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { label: 'PPPoE Online Rate', value: `${onlinePct}%`, sub: `${onlineSubs} of ${totalSubs} online`, color: 'text-emerald-400', tab: 'subscribers' },
            { label: 'Est. Monthly MRR', value: formatMoney(mrrEstimate, ispState.currency), sub: `${formatMoney(totalCollected, ispState.currency)} collected`, color: 'text-white', tab: 'subscribers' },
            { label: 'Access NAS Fleet', value: `${activeNas}/${ispHubState.nasEntries.length}`, sub: `${dualModeNas} dual PPPoE+IPoE`, color: 'text-amber-300', tab: 'pppoe-nas' },
            { label: 'Upstream Load', value: `${upstreamPeak.toFixed(1)}G`, sub: `${upstreamUtilPct}% of ${upstreamCap}G cap`, color: 'text-sky-300', tab: 'isp-launch' },
            { label: 'IPTV Active Viewers', value: (iptvViewers || 2215).toLocaleString(), sub: `${iptvLiveCount || 7} live channels`, color: 'text-indigo-300', tab: 'iptv' },
            { label: 'Launch Readiness', value: `${launchPct}%`, sub: `${launchBlockers.length} critical left`, color: 'text-emerald-300', tab: 'isp-launch' },
          ].map((kpi) => (
            <button key={kpi.label} type="button" onClick={() => onNavigateTab(kpi.tab)} className="text-left group cursor-pointer">
              <div className="text-[11px] font-medium text-slate-400 group-hover:text-slate-200">{kpi.label}</div>
              <div className={`mt-1 text-xl font-semibold font-mono tabular-nums ${kpi.color}`}>{kpi.value}</div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate">{kpi.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Start Here — 6 Simple Everyday Shortcuts for Any User */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Start Here — Quick Everyday Actions</h2>
          <span className="text-[11px] text-slate-500">One click to open any task (or press Ctrl+K in sidebar)</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { tab: 'simple', title: 'Easy OLT & Switch', desc: 'Direct Push & Save', icon: Sparkles, accent: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
            { tab: 'subscribers', title: 'Customers & Billing', desc: 'Plans, Invoices & Pay', icon: Users, accent: 'text-blue-700 bg-blue-50 border-blue-200' },
            { tab: 'cctv-ftp', title: 'CCTV & Watch Live', desc: 'All Brands + FTP', icon: Video, accent: 'text-rose-700 bg-rose-50 border-rose-200' },
            { tab: 'employee-chat', title: 'Team Live Chat', desc: 'Staff & Branch Rooms', icon: MessageSquare, accent: 'text-amber-700 bg-amber-50 border-amber-200' },
            { tab: 'blueprint-pdf', title: 'PDF Blueprint', desc: 'Diagrams & OLT Guide', icon: FileText, accent: 'text-slate-800 bg-slate-100 border-slate-300' },
            { tab: 'install-video', title: 'Install Video', desc: 'XAMPP, Linux & Docker', icon: Router, accent: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="text-left bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-3.5 transition-colors flex flex-col gap-2 cursor-pointer"
              >
                <span className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center ${item.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-slate-900 leading-tight">{item.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Revenue Trajectory (BS / AD)</div><h2 className="text-base font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">Monthly Recurring Billing <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700"><TrendingUp className="w-3.5 h-3.5" />+12.4%</span></h2></div>
            <button type="button" onClick={() => onNavigateTab('subscribers')} className="text-[11px] font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-0.5 cursor-pointer">Billing <ArrowUpRight className="w-3 h-3" /></button>
          </div>
          <div className="h-44 flex items-end justify-between gap-3 pt-4 border-b border-slate-100">
            {revenueSeries.map((item, idx) => (
              <div key={item.label} onMouseEnter={() => setHoveredMonthIdx(idx)} onMouseLeave={() => setHoveredMonthIdx(null)} className="flex-1 flex flex-col items-center justify-end h-full cursor-pointer">
                <div className={`text-[10px] font-mono mb-1.5 transition-opacity ${hoveredMonthIdx === idx ? 'opacity-100 text-slate-900 font-semibold' : 'opacity-0'}`}>{Math.round(item.amount / 1000)}k</div>
                <div className={`w-full max-w-[42px] rounded-t-lg transition-all ${idx === revenueSeries.length - 1 ? 'bg-red-700' : hoveredMonthIdx === idx ? 'bg-slate-900' : 'bg-slate-200'}`} style={{ height: `${Math.max(16, Math.round((item.amount / maxRev) * 100))}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex justify-between gap-3 text-center">
            {revenueSeries.map((item) => <div key={item.label} className="flex-1"><div className="text-[10px] font-semibold text-slate-700">{item.label}</div><div className="text-[10px] font-mono text-slate-400">{item.ad}</div></div>)}
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2"><div><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subscriber Sessions</div><h2 className="text-base font-semibold text-slate-900 mt-0.5">Online vs Offline Health</h2></div><Activity className="w-4 h-4 text-emerald-600" /></div>
          <div className="flex items-center justify-between gap-4 my-3">
            <div className="relative w-32 h-32 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke="#f1f5f9" strokeWidth="12" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#059669" strokeWidth="12" strokeDasharray={`${onlineArc} ${donutCirc}`} strokeDashoffset="0" />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#94a3b8" strokeWidth="12" strokeDasharray={`${offlineArc} ${donutCirc}`} strokeDashoffset={-onlineArc} />
                <circle cx="50" cy="50" r="42" fill="none" stroke="#dc2626" strokeWidth="12" strokeDasharray={`${warnArc} ${donutCirc}`} strokeDashoffset={-(onlineArc + offlineArc)} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-xl font-bold font-mono text-slate-900">{onlineSubs}</span><span className="text-[10px] text-slate-500">ONLINE</span></div>
            </div>
            <div className="flex-1 space-y-2.5 text-xs">
              <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-slate-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />Online PPPoE</span><span className="font-mono font-semibold text-slate-900">{onlineSubs}</span></div>
              <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-slate-700"><span className="w-2.5 h-2.5 rounded-full bg-slate-400" />Offline Active</span><span className="font-mono font-semibold text-slate-900">{offlineActiveSubs}</span></div>
              <div className="flex items-center justify-between"><span className="inline-flex items-center gap-2 text-slate-700"><span className="w-2.5 h-2.5 rounded-full bg-red-600" />Exp. / Suspended</span><span className="font-mono font-semibold text-slate-900">{suspendedSubs + expiringSubs}</span></div>
            </div>
          </div>
          <button type="button" onClick={() => onNavigateTab('subscribers')} className="w-full py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">Inspect Live PPPoE Sessions</button>
        </section>

        <section className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2"><div><div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Launch Readiness</div><h2 className="text-base font-semibold text-slate-900 mt-0.5">Go-Live Gate Score</h2></div><Rocket className="w-4 h-4 text-emerald-700" /></div>
          <div className="flex items-center justify-center my-2">
            <div className="relative w-28 h-28">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                <circle cx="50" cy="50" r="38" fill="none" stroke="#059669" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${readinessDash} ${readinessCirc}`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-bold font-mono text-slate-900">{launchPct}%</span><span className="text-[10px] text-slate-500">READY</span></div>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-slate-600">Upstream Capacity</span><span className="font-mono font-semibold text-slate-900">{upstreamUtilPct}%</span></div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${upstreamUtilPct >= 80 ? 'bg-red-600' : 'bg-blue-600'}`} style={{ width: `${upstreamUtilPct}%` }} /></div>
            <div className="flex justify-between text-[11px] text-slate-500"><span>{devices.length} fleet nodes</span><span>{upstreamCap}G total</span></div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2"><Server className="w-4 h-4 text-slate-500" />All ISP Sectors &amp; Live Module Status</h2><span className="text-[11px] text-slate-500">Click any card to open</span></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sectorCards.map((card) => {
              const Icon = card.icon;
              return (
                <button key={card.tab} type="button" onClick={() => onNavigateTab(card.tab)} className="text-left bg-white border border-slate-200 hover:border-slate-400 rounded-xl p-4 transition-all group cursor-pointer flex flex-col justify-between">
                  <div><div className="flex items-center justify-between gap-2 mb-3"><span className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center ${card.accent}`}><Icon className="w-4 h-4" /></span><ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-700" /></div><div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{card.sector}</div><div className="text-sm font-semibold text-slate-900 mt-0.5">{card.title}</div></div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100"><div className="text-lg font-bold font-mono tabular-nums text-slate-900">{card.metric}</div><div className="text-[11px] text-slate-500 truncate mt-0.5">{card.sub}</div></div>
                </button>
              );
            })}
          </div>
        </div>
        <aside className="xl:col-span-4 space-y-3">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-red-700" />Priority Attention Feed</h2><span className="text-[11px] font-mono text-slate-500">{alerts.length} item(s)</span></div>
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {alerts.map((a) => (
              <button key={a.id} type="button" onClick={() => onNavigateTab(a.tab)} className="w-full text-left p-4 hover:bg-slate-50 flex items-start gap-3 cursor-pointer">
                {a.level === 'critical' ? <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" /> : a.level === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
                <div className="min-w-0 flex-1"><div className="text-xs font-semibold text-slate-900 leading-snug">{a.title}</div><div className="text-[11px] text-slate-500 mt-1">{a.detail}</div></div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
              </button>
            ))}
          </div>
          <div className="bg-slate-950 text-white rounded-2xl p-4 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between"><span className="text-xs font-semibold">Nepal Payment Gateways</span><span className="text-[10px] font-mono text-emerald-400">5 Integrated</span></div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">{['eSewa', 'Khalti', 'Fonepay', 'IME Pay', 'ConnectIPS'].map((gw) => <span key={gw} className="px-2 py-1 rounded bg-white/10 border border-white/10 text-slate-100">{gw}</span>)}</div>
            <button type="button" onClick={() => onNavigateTab('api-reference')} className="w-full py-1.5 text-[11px] font-medium bg-white/10 hover:bg-white/15 rounded-lg text-slate-200 cursor-pointer">View Webhook &amp; App API Docs →</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
