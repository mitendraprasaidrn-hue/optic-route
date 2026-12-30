import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Edit3,
  Film,
  Layers,
  Plus,
  Radio,
  Search,
  Signal,
  Terminal,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { SubscriberRecord } from '../types/isp';
import { formatDualDate } from '../utils/nepaliDate';

export const IPTV_CHANNELS_STORAGE_KEY = 'optiroute_isp_iptv_channels_v1';
export const IPTV_PACKAGES_STORAGE_KEY = 'optiroute_isp_iptv_packages_v1';
export const IPTV_STBS_STORAGE_KEY = 'optiroute_isp_iptv_stbs_v1';

export type IptvCategory =
  | 'Nepali National'
  | 'News & Info'
  | 'Sports'
  | 'Movies & Cinema'
  | 'Kids & Family'
  | 'Entertainment'
  | 'Music'
  | 'Documentary';

export interface IptvChannel {
  id: string;
  number: number;
  name: string;
  category: IptvCategory;
  resolution: '4K' | 'HD' | 'SD';
  multicastIp: string;
  port: number;
  vlanId: number;
  bitrateMbps: number;
  casDrm: 'Widevine' | 'Conax' | 'Verimatrix' | 'FTA (Open)';
  status: 'Live' | 'Degraded' | 'Offline';
  viewers: number;
  sourceProtocol: 'UDP/RTP' | 'HLS/DASH' | 'SRT';
}

export interface IptvPackage {
  id: string;
  name: string;
  tier: 'Basic' | 'Standard' | 'Sports Plus' | '4K Ultra';
  monthlyPriceNpr: number;
  channelCount: number;
  hdCount: number;
  maxStbs: number;
  catchupDays: number;
  vlanId: number;
  activeSubscribers: number;
  description: string;
}

export interface IptvStbDevice {
  id: string;
  serialNumber: string;
  macAddress: string;
  model: string;
  subscriberId: string;
  subscriberName: string;
  packageId: string;
  ipAddress: string;
  firmware: string;
  status: 'Online' | 'Standby' | 'Offline' | 'Suspended';
  watchingChannel: string;
  expiryAd: string;
  lastHeartbeat: string;
}

const DEFAULT_CHANNELS: IptvChannel[] = [
  { id: 'ch-101', number: 101, name: 'Nepal Television HD', category: 'Nepali National', resolution: 'HD', multicastIp: '239.10.1.1', port: 5000, vlanId: 300, bitrateMbps: 6.5, casDrm: 'FTA (Open)', status: 'Live', viewers: 418, sourceProtocol: 'UDP/RTP' },
  { id: 'ch-102', number: 102, name: 'Kantipur TV HD', category: 'News & Info', resolution: 'HD', multicastIp: '239.10.1.2', port: 5000, vlanId: 300, bitrateMbps: 7.0, casDrm: 'FTA (Open)', status: 'Live', viewers: 382, sourceProtocol: 'UDP/RTP' },
  { id: 'ch-103', number: 103, name: 'AP1 HD', category: 'Entertainment', resolution: 'HD', multicastIp: '239.10.1.3', port: 5000, vlanId: 300, bitrateMbps: 6.8, casDrm: 'Conax', status: 'Live', viewers: 264, sourceProtocol: 'UDP/RTP' },
  { id: 'ch-104', number: 104, name: 'Action Sports 4K', category: 'Sports', resolution: '4K', multicastIp: '239.10.2.10', port: 5000, vlanId: 300, bitrateMbps: 18.5, casDrm: 'Widevine', status: 'Live', viewers: 590, sourceProtocol: 'SRT' },
  { id: 'ch-105', number: 105, name: 'Himalaya TV HD', category: 'News & Info', resolution: 'HD', multicastIp: '239.10.1.5', port: 5000, vlanId: 300, bitrateMbps: 5.8, casDrm: 'FTA (Open)', status: 'Live', viewers: 195, sourceProtocol: 'UDP/RTP' },
  { id: 'ch-106', number: 106, name: 'Cinema Ghar HD', category: 'Movies & Cinema', resolution: 'HD', multicastIp: '239.10.3.1', port: 5000, vlanId: 300, bitrateMbps: 8.2, casDrm: 'Widevine', status: 'Live', viewers: 214, sourceProtocol: 'HLS/DASH' },
  { id: 'ch-107', number: 107, name: 'Kids Planet HD', category: 'Kids & Family', resolution: 'HD', multicastIp: '239.10.4.1', port: 5000, vlanId: 300, bitrateMbps: 5.4, casDrm: 'Conax', status: 'Degraded', viewers: 84, sourceProtocol: 'UDP/RTP' },
  { id: 'ch-108', number: 108, name: 'DocuWorld 4K', category: 'Documentary', resolution: '4K', multicastIp: '239.10.5.1', port: 5000, vlanId: 300, bitrateMbps: 16.0, casDrm: 'Verimatrix', status: 'Live', viewers: 68, sourceProtocol: 'HLS/DASH' },
];

const DEFAULT_PACKAGES: IptvPackage[] = [
  { id: 'pkg-basic', name: 'Nepal Basic TV', tier: 'Basic', monthlyPriceNpr: 350, channelCount: 85, hdCount: 25, maxStbs: 1, catchupDays: 0, vlanId: 300, activeSubscribers: 412, description: 'Essential Nepali national, news, and family entertainment channels.' },
  { id: 'pkg-standard', name: 'Family HD Pack', tier: 'Standard', monthlyPriceNpr: 550, channelCount: 165, hdCount: 72, maxStbs: 2, catchupDays: 3, vlanId: 300, activeSubscribers: 638, description: 'Full HD lineup with 3-day catch-up TV, kids, music, and cinema channels.' },
  { id: 'pkg-sports', name: 'Sports & Cricket Plus', tier: 'Sports Plus', monthlyPriceNpr: 750, channelCount: 210, hdCount: 110, maxStbs: 2, catchupDays: 7, vlanId: 300, activeSubscribers: 289, description: 'Live football, cricket, tennis, and multi-angle HD/4K sports feeds.' },
  { id: 'pkg-ultra', name: 'Cinema & 4K Ultra', tier: '4K Ultra', monthlyPriceNpr: 950, channelCount: 260, hdCount: 145, maxStbs: 3, catchupDays: 7, vlanId: 300, activeSubscribers: 124, description: 'All channels in 4K/HD, VOD library access, and 3 concurrent STBs.' },
];

const DEFAULT_STBS: IptvStbDevice[] = [
  { id: 'stb-1', serialNumber: 'OPT-STB-2083-001', macAddress: 'AA:BB:CC:10:21:01', model: 'Android TV 4K Box X4', subscriberId: 'sub-1', subscriberName: 'Ram Bahadur Shrestha', packageId: 'pkg-sports', ipAddress: '10.30.0.14', firmware: 'v4.8.2', status: 'Online', watchingChannel: 'Action Sports 4K', expiryAd: '2027-01-15', lastHeartbeat: 'Just now' },
  { id: 'stb-2', serialNumber: 'OPT-STB-2083-002', macAddress: 'AA:BB:CC:10:21:02', model: 'Android TV 4K Box X4', subscriberId: 'sub-2', subscriberName: 'Sita Gurung', packageId: 'pkg-standard', ipAddress: '10.30.0.22', firmware: 'v4.8.2', status: 'Online', watchingChannel: 'Nepal Television HD', expiryAd: '2027-01-08', lastHeartbeat: '1m ago' },
  { id: 'stb-3', serialNumber: 'OPT-STB-2083-003', macAddress: 'AA:BB:CC:10:21:03', model: 'IPTV Mini HD Z2', subscriberId: 'sub-3', subscriberName: 'Bikash Thapa', packageId: 'pkg-basic', ipAddress: '10.30.0.37', firmware: 'v3.9.5', status: 'Standby', watchingChannel: '—', expiryAd: '2026-12-28', lastHeartbeat: '14m ago' },
  { id: 'stb-4', serialNumber: 'OPT-STB-2083-004', macAddress: 'AA:BB:CC:10:21:04', model: 'Android TV 4K Box X4', subscriberId: 'sub-4', subscriberName: 'Anita Rai', packageId: 'pkg-ultra', ipAddress: '10.30.0.49', firmware: 'v4.8.2', status: 'Suspended', watchingChannel: '—', expiryAd: '2026-12-10', lastHeartbeat: '2d ago' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface IspIptvManagerProps {
  devices: NetworkDevice[];
  activeDevice: NetworkDevice;
  subscribers: SubscriberRecord[];
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

export function IspIptvManager({ activeDevice, subscribers, onPushScriptToDevice }: IspIptvManagerProps) {
  const [subView, setSubView] = useState<'channels' | 'stbs' | 'packages' | 'cli'>('channels');
  const [channels, setChannels] = useState<IptvChannel[]>(() => loadJson(IPTV_CHANNELS_STORAGE_KEY, DEFAULT_CHANNELS));
  const [packages, setPackages] = useState<IptvPackage[]>(() => loadJson(IPTV_PACKAGES_STORAGE_KEY, DEFAULT_PACKAGES));
  const [stbs, setStbs] = useState<IptvStbDevice[]>(() => loadJson(IPTV_STBS_STORAGE_KEY, DEFAULT_STBS));
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [cliVendor, setCliVendor] = useState<'mikrotik' | 'huawei' | 'juniper' | 'cisco'>('mikrotik');
  const [iptvVlan, setIptvVlan] = useState('300');
  const [igmpGroupRange, setIgmpGroupRange] = useState('239.10.0.0/16');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [channelModal, setChannelModal] = useState<IptvChannel | null>(null);
  const [stbModal, setStbModal] = useState<IptvStbDevice | null>(null);

  useEffect(() => { try { localStorage.setItem(IPTV_CHANNELS_STORAGE_KEY, JSON.stringify(channels)); } catch { /* ignore */ } }, [channels]);
  useEffect(() => { try { localStorage.setItem(IPTV_PACKAGES_STORAGE_KEY, JSON.stringify(packages)); } catch { /* ignore */ } }, [packages]);
  useEffect(() => { try { localStorage.setItem(IPTV_STBS_STORAGE_KEY, JSON.stringify(stbs)); } catch { /* ignore */ } }, [stbs]);

  const totalViewers = useMemo(() => channels.reduce((s, c) => s + c.viewers, 0), [channels]);
  const totalBitrateMbps = useMemo(() => channels.reduce((s, c) => s + c.bitrateMbps, 0), [channels]);
  const liveChannels = channels.filter((c) => c.status === 'Live').length;
  const onlineStbs = stbs.filter((s) => s.status === 'Online').length;
  const totalPkgSubs = packages.reduce((s, p) => s + p.activeSubscribers, 0);

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.multicastIp.includes(q) || String(c.number).includes(q);
    });
  }, [channels, search, categoryFilter]);

  const iptvCliLines = useMemo(() => {
    switch (cliVendor) {
      case 'mikrotik':
        return [
          `# MikroTik RouterOS — IPTV Multicast VLAN ${iptvVlan} & IGMP Proxy`,
          `/interface vlan add name="vlan${iptvVlan}-iptv" vlan-id=${iptvVlan} interface=sfp-sfpplus1 comment="IPTV Multicast"`,
          `/routing igmp-proxy set query-interval=2m quick-leave=yes`,
          `/routing igmp-proxy interface add interface=sfp-sfpplus1-upstream upstream=yes alternative-subnets=${igmpGroupRange}`,
          `/routing igmp-proxy interface add interface="vlan${iptvVlan}-iptv" upstream=no`,
          `/ip firewall filter add chain=input protocol=igmp action=accept comment="Allow IPTV IGMP"`,
          `/ip firewall filter add chain=forward protocol=udp dst-address=${igmpGroupRange} action=accept comment="Allow IPTV Multicast"`,
          `/queue simple add name="QOS-IPTV-PRIORITY" dst=${igmpGroupRange} priority=1/1 max-limit=500M/500M`,
        ];
      case 'huawei':
        return [
          `# Huawei OLT / ME60 — IPTV Multicast VLAN ${iptvVlan} (MVLAN)`,
          `system-view`,
          `vlan ${iptvVlan} smart`,
          `multicast-vlan ${iptvVlan}`,
          ` igmp version v2`,
          ` igmp proxy enable`,
          ` igmp user add service-port all auth no-auth`,
          ` igmp program add batch name IPTV-FEED ip 239.10.1.1 to-ip 239.10.1.20`,
          `quit`,
          `commit`,
        ];
      case 'juniper':
        return [
          `# Juniper MX / EX — IPTV IGMP Snooping & Multicast VLAN ${iptvVlan}`,
          `configure`,
          `set vlans IPTV-MVLAN vlan-id ${iptvVlan}`,
          `set protocols igmp-snooping vlan IPTV-MVLAN immediate-leave`,
          `set protocols igmp-snooping vlan IPTV-MVLAN proxy`,
          `set protocols igmp interface ae0.${iptvVlan} version 2`,
          `set protocols pim interface ae0.${iptvVlan} mode sparse`,
          `set routing-options multicast ssm-groups ${igmpGroupRange}`,
          `commit and-quit`,
        ];
      case 'cisco':
        return [
          `! Cisco IOS-XE — IPTV Multicast VLAN ${iptvVlan} (MVR & IGMP)`,
          `configure terminal`,
          `ip multicast-routing`,
          `vlan ${iptvVlan}`,
          ` name IPTV_MULTICAST`,
          `exit`,
          `mvr`,
          `mvr vlan ${iptvVlan}`,
          `mvr group 239.10.1.1 200`,
          `interface GigabitEthernet0/0/1`,
          ` ip igmp version 2`,
          ` ip igmp immediate-leave`,
          `end`,
          `write memory`,
        ];
    }
  }, [cliVendor, iptvVlan, igmpGroupRange]);

  async function copy(id: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopiedId(id); window.setTimeout(() => setCopiedId(null), 1500); } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-700 mb-1">
            <Tv className="w-3.5 h-3.5" />
            IPTV Headend &amp; Multicast Suite
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">IPTV ISP Platform</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage multicast/HLS TV channels, Set-Top Box (STB) MAC provisioning, subscriber bouquets, AD/BS renewals, and IGMP Snooping / MVLAN CLI scripts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {([['channels', `Channels (${channels.length})`], ['stbs', `STB Devices (${stbs.length})`], ['packages', `Packages (${packages.length})`], ['cli', 'IGMP / MVLAN CLI']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setSubView(id)} className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Radio className="w-3.5 h-3.5 text-emerald-600" />Live Channels</div><div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{liveChannels} / {channels.length}</div></div>
        <div className="p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Activity className="w-3.5 h-3.5 text-blue-600" />Active Viewers</div><div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{totalViewers.toLocaleString()}</div></div>
        <div className="p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Signal className="w-3.5 h-3.5 text-amber-600" />Headend Bitrate</div><div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{totalBitrateMbps.toFixed(1)} <span className="text-xs font-normal text-slate-500">Mbps</span></div></div>
        <div className="p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Tv className="w-3.5 h-3.5 text-red-700" />Online STBs</div><div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{onlineStbs} / {stbs.length}</div></div>
        <div className="p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Layers className="w-3.5 h-3.5 text-slate-600" />IPTV Subscribers</div><div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">{totalPkgSubs.toLocaleString()}</div></div>
      </div>

      {subView === 'channels' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search channel, LCN, multicast IP..." className="pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md w-64 bg-white" />
              </div>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white">
                <option value="All">All Categories</option>
                {['Nepali National', 'News & Info', 'Sports', 'Movies & Cinema', 'Kids & Family', 'Entertainment', 'Music', 'Documentary'].map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <button type="button" onClick={() => setChannelModal({ id: `ch-${Date.now()}`, number: Math.max(100, ...channels.map((c) => c.number)) + 1, name: '', category: 'Entertainment', resolution: 'HD', multicastIp: '239.10.1.99', port: 5000, vlanId: Number(iptvVlan) || 300, bitrateMbps: 6.5, casDrm: 'Widevine', status: 'Live', viewers: 0, sourceProtocol: 'UDP/RTP' })} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add TV Channel
            </button>
          </div>
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">LCN</th><th className="px-4 py-2.5 font-medium">Channel</th><th className="px-4 py-2.5 font-medium">Quality &amp; Protocol</th><th className="px-4 py-2.5 font-medium">Multicast / VLAN</th><th className="px-4 py-2.5 font-medium text-right">Bitrate</th><th className="px-4 py-2.5 font-medium">DRM / CAS</th><th className="px-4 py-2.5 font-medium text-right">Viewers</th><th className="px-4 py-2.5 font-medium">Status</th><th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredChannels.map((ch) => (
                    <tr key={ch.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{ch.number}</td>
                      <td className="px-4 py-3"><div className="font-semibold text-slate-900">{ch.name}</div><div className="text-[11px] text-slate-500">{ch.category}</div></td>
                      <td className="px-4 py-3 whitespace-nowrap"><span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold mr-1.5 ${ch.resolution === '4K' ? 'bg-slate-900 text-white' : ch.resolution === 'HD' ? 'bg-blue-50 text-blue-800 border border-blue-200' : 'bg-slate-100 text-slate-700'}`}>{ch.resolution}</span><span className="font-mono text-[11px] text-slate-500">{ch.sourceProtocol}</span></td>
                      <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">{ch.multicastIp}:{ch.port} <span className="text-[10px] text-slate-400">VLAN {ch.vlanId}</span></td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">{ch.bitrateMbps.toFixed(1)} Mbps</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{ch.casDrm}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">{ch.viewers}</td>
                      <td className="px-4 py-3 whitespace-nowrap"><span className={`inline-flex items-center gap-1.5 font-semibold ${ch.status === 'Live' ? 'text-emerald-700' : ch.status === 'Degraded' ? 'text-amber-700' : 'text-red-700'}`}><span className={`w-1.5 h-1.5 rounded-full ${ch.status === 'Live' ? 'bg-emerald-500' : ch.status === 'Degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />{ch.status}</span></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap"><div className="inline-flex items-center gap-1"><button type="button" onClick={() => setChannelModal({ ...ch })} className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"><Edit3 className="w-3 h-3" /></button><button type="button" onClick={() => setChannels((prev) => prev.filter((x) => x.id !== ch.id))} className="p-1.5 text-red-700 hover:bg-red-50 border border-red-200 rounded cursor-pointer"><Trash2 className="w-3 h-3" /></button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subView === 'stbs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600">Bind Android TV / IPTV Set-Top Box MAC addresses to ISP subscribers with bouquet entitlements and AD/BS expiry dates.</p>
            <button type="button" onClick={() => setStbModal({ id: `stb-${Date.now()}`, serialNumber: `OPT-STB-2083-${String(stbs.length + 1).padStart(3, '0')}`, macAddress: 'AA:BB:CC:10:21:99', model: 'Android TV 4K Box X4', subscriberId: subscribers[0]?.id ?? '', subscriberName: subscribers[0]?.fullName ?? '', packageId: packages[0]?.id ?? 'pkg-basic', ipAddress: '10.30.0.100', firmware: 'v4.8.2', status: 'Online', watchingChannel: '—', expiryAd: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), lastHeartbeat: 'Just provisioned' })} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"><Plus className="w-3.5 h-3.5" /> Register STB Box</button>
          </div>
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600"><tr><th className="px-4 py-2.5 font-medium">Serial / Model</th><th className="px-4 py-2.5 font-medium">MAC / IP</th><th className="px-4 py-2.5 font-medium">Subscriber</th><th className="px-4 py-2.5 font-medium">Package</th><th className="px-4 py-2.5 font-medium">Now Watching</th><th className="px-4 py-2.5 font-medium">Expiry (AD / BS)</th><th className="px-4 py-2.5 font-medium">Status</th><th className="px-4 py-2.5 font-medium text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-200">
                  {stbs.map((stb) => {
                    const pkg = packages.find((p) => p.id === stb.packageId);
                    return (
                      <tr key={stb.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap"><div className="font-mono font-semibold text-slate-900">{stb.serialNumber}</div><div className="text-[11px] text-slate-500">{stb.model} · {stb.firmware}</div></td>
                        <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap"><div>{stb.macAddress}</div><div className="text-[11px] text-slate-500">{stb.ipAddress}</div></td>
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{stb.subscriberName}</td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{pkg?.name || 'Custom'}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{stb.watchingChannel}</td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">{formatDualDate(stb.expiryAd)}</td>
                        <td className="px-4 py-3 whitespace-nowrap"><span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold ${stb.status === 'Online' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : stb.status === 'Standby' ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>{stb.status}</span></td>
                        <td className="px-4 py-3 text-right whitespace-nowrap"><div className="inline-flex items-center gap-1.5"><button type="button" onClick={() => setStbs((prev) => prev.map((x) => x.id === stb.id ? { ...x, status: x.status === 'Suspended' ? 'Online' : 'Suspended' } : x))} className="px-2 py-1 text-[11px] font-medium border border-slate-300 rounded hover:bg-slate-100 cursor-pointer">{stb.status === 'Suspended' ? 'Restore' : 'Suspend'}</button><button type="button" onClick={() => setStbs((prev) => prev.filter((x) => x.id !== stb.id))} className="p-1.5 text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"><Trash2 className="w-3 h-3" /></button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subView === 'packages' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {packages.map((pkg) => (
            <div key={pkg.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-slate-100 text-slate-700"><Film className="w-3 h-3" />{pkg.tier}</span>
                  <span className="text-[11px] font-mono text-slate-500">VLAN {pkg.vlanId}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{pkg.name}</h3>
                <p className="text-xs text-slate-600 mt-1">{pkg.description}</p>
                <div className="mt-4 flex items-baseline gap-1"><span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">NPR {pkg.monthlyPriceNpr}</span><span className="text-xs text-slate-500">/ month</span></div>
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-700">
                  <div className="flex justify-between"><span className="text-slate-500">Total Channels</span><span className="font-mono font-semibold">{pkg.channelCount} ({pkg.hdCount} HD)</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Max STBs</span><span className="font-mono font-semibold">{pkg.maxStbs} devices</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Catch-up TV</span><span className="font-mono font-semibold">{pkg.catchupDays > 0 ? `${pkg.catchupDays} days` : 'Off'}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Active Subs</span><span className="font-mono font-semibold text-emerald-700">{pkg.activeSubscribers}</span></div>
                </div>
              </div>
              <button type="button" onClick={() => setPackages((prev) => prev.map((p) => p.id === pkg.id ? { ...p, activeSubscribers: p.activeSubscribers + 1 } : p))} className="mt-4 w-full py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer">+ Assign Demo Subscriber</button>
            </div>
          ))}
        </div>
      )}

      {subView === 'cli' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1"><span className="font-medium text-slate-700">Vendor Dialect</span><select value={cliVendor} onChange={(e) => setCliVendor(e.target.value as typeof cliVendor)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="mikrotik">MikroTik RouterOS (IGMP Proxy)</option><option value="huawei">Huawei OLT / ME60 (MVLAN)</option><option value="juniper">Juniper MX / EX (IGMP Snooping)</option><option value="cisco">Cisco IOS-XE (MVR &amp; PIM)</option></select></label>
            <label className="space-y-1"><span className="font-medium text-slate-700">IPTV Multicast VLAN ID</span><input value={iptvVlan} onChange={(e) => setIptvVlan(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            <label className="space-y-1"><span className="font-medium text-slate-700">Multicast Group CIDR</span><input value={igmpGroupRange} onChange={(e) => setIgmpGroupRange(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
          </div>
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-end gap-2">
            <button type="button" onClick={() => void copy('iptv-cli', iptvCliLines.join('\n'))} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer">{copiedId === 'iptv-cli' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}{copiedId === 'iptv-cli' ? 'Copied' : 'Copy'}</button>
            <button type="button" onClick={() => onPushScriptToDevice(`IPTV Multicast VLAN ${iptvVlan} (${cliVendor})`, iptvCliLines)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"><Terminal className="w-3.5 h-3.5" />Push to {activeDevice.hostname}</button>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">{iptvCliLines.join('\n')}</pre>
        </section>
      )}

      {channelModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setChannelModal(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (!channelModal.name.trim()) return; setChannels((prev) => prev.some((x) => x.id === channelModal.id) ? prev.map((x) => x.id === channelModal.id ? channelModal : x) : [...prev, channelModal]); setChannelModal(null); }} className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between"><h3 className="text-base font-semibold text-slate-900">IPTV Channel Details</h3><button type="button" onClick={() => setChannelModal(null)} className="cursor-pointer"><X className="w-4 h-4 text-slate-400" /></button></div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1"><span className="font-medium text-slate-700">LCN #</span><input type="number" value={channelModal.number} onChange={(e) => setChannelModal({ ...channelModal, number: Number(e.target.value) || 1 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Resolution</span><select value={channelModal.resolution} onChange={(e) => setChannelModal({ ...channelModal, resolution: e.target.value as IptvChannel['resolution'] })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="4K">4K</option><option value="HD">HD</option><option value="SD">SD</option></select></label>
              <label className="col-span-2 space-y-1"><span className="font-medium text-slate-700">Channel Name *</span><input required value={channelModal.name} onChange={(e) => setChannelModal({ ...channelModal, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Multicast IP</span><input value={channelModal.multicastIp} onChange={(e) => setChannelModal({ ...channelModal, multicastIp: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Bitrate (Mbps)</span><input type="number" step="0.1" value={channelModal.bitrateMbps} onChange={(e) => setChannelModal({ ...channelModal, bitrateMbps: Number(e.target.value) || 4 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">DRM / CAS</span><select value={channelModal.casDrm} onChange={(e) => setChannelModal({ ...channelModal, casDrm: e.target.value as IptvChannel['casDrm'] })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="FTA (Open)">FTA (Open)</option><option value="Widevine">Widevine</option><option value="Conax">Conax</option><option value="Verimatrix">Verimatrix</option></select></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Status</span><select value={channelModal.status} onChange={(e) => setChannelModal({ ...channelModal, status: e.target.value as IptvChannel['status'] })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option value="Live">Live</option><option value="Degraded">Degraded</option><option value="Offline">Offline</option></select></label>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setChannelModal(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Save Channel</button></div>
          </form>
        </div>
      )}

      {stbModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setStbModal(null)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (!stbModal.macAddress.trim()) return; setStbs((prev) => [stbModal, ...prev]); setStbModal(null); }} className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between"><h3 className="text-base font-semibold text-slate-900">Register IPTV Set-Top Box</h3><button type="button" onClick={() => setStbModal(null)} className="cursor-pointer"><X className="w-4 h-4 text-slate-400" /></button></div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1"><span className="font-medium text-slate-700">Serial Number</span><input value={stbModal.serialNumber} onChange={(e) => setStbModal({ ...stbModal, serialNumber: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">MAC Address *</span><input required value={stbModal.macAddress} onChange={(e) => setStbModal({ ...stbModal, macAddress: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="col-span-2 space-y-1"><span className="font-medium text-slate-700">Subscriber Name</span><input required value={stbModal.subscriberName} onChange={(e) => setStbModal({ ...stbModal, subscriberName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">IPTV Package</span><select value={stbModal.packageId} onChange={(e) => setStbModal({ ...stbModal, packageId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">{packages.map((p) => <option key={p.id} value={p.id}>{p.name} (NPR {p.monthlyPriceNpr})</option>)}</select></label>
              <label className="space-y-1"><span className="font-medium text-slate-700">Expiry Date (AD)</span><input type="date" value={stbModal.expiryAd} onChange={(e) => setStbModal({ ...stbModal, expiryAd: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            </div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setStbModal(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Provision STB</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
