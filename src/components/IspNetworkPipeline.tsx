import { useMemo, useState } from 'react';
import { Activity, ArrowRight, Cpu, Database, Download, Globe, Layers, Network, Radio, Router, Server, Shield, Tv, Wifi } from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { RadiusNasEntry } from '../types/ispHub';
import { SubscriberRecord } from '../types/isp';
import { downloadTextFile } from '../data/initialIspData';

type FlowLayer = 'all' | 'data' | 'control' | 'iptv' | 'mgmt';

interface IspNetworkPipelineProps {
  devices: NetworkDevice[];
  nasEntries: RadiusNasEntry[];
  subscribers: SubscriberRecord[];
  onNavigateTab: (tab: string) => void;
}

export function IspNetworkPipeline({ devices, nasEntries, subscribers, onNavigateTab }: IspNetworkPipelineProps) {
  const [flowFilter, setFlowFilter] = useState<FlowLayer>('all');
  const [selectedStageId, setSelectedStageId] = useState('bng');
  const [splitterRatio, setSplitterRatio] = useState<'1:8' | '1:16' | '1:32' | '1:64'>('1:16');
  const [fiberKm, setFiberKm] = useState(4.5);
  const [spliceCount, setSpliceCount] = useState(4);
  const [oltTxDbm, setOltTxDbm] = useState(5.0);

  const onlineSubs = subscribers.filter((s) => s.pppoeOnline).length;
  const activeNas = nasEntries.filter((n) => n.status === 'Active').length;
  const oltCount = devices.filter((d) => d.type === 'olt').length;
  const switchCount = devices.filter((d) => d.type === 'switch').length;
  const bngCount = devices.filter((d) => d.type === 'bng').length;

  const splitterLossDb: Record<typeof splitterRatio, number> = { '1:8': 10.5, '1:16': 13.8, '1:32': 17.2, '1:64': 20.5 };
  const totalLossDb = splitterLossDb[splitterRatio] + fiberKm * 0.35 + (spliceCount * 0.1 + 1.0);
  const estimatedOntRx = oltTxDbm - totalLossDb;
  const opticalHealth = estimatedOntRx > -8 ? { label: 'Overload (Attenuate)', color: 'text-amber-400' } : estimatedOntRx >= -24 ? { label: 'Optimal', color: 'text-emerald-400' } : estimatedOntRx >= -27 ? { label: 'Marginal', color: 'text-amber-400' } : { label: 'Critical / High Loss', color: 'text-red-400' };

  const stages = useMemo(() => [
    { id: 'upstream', step: '01', title: 'Upstream & IXP', subtitle: 'Tier-1 Transit · NPIX · CDN', role: 'External Internet & local cache ingress (GGC / Meta FNA / Akamai).', protocols: ['eBGP', 'IPv4/IPv6', 'RPKI', 'PIM-SSM'], vlanFlow: 'Untagged / Transit /30', latencyBudgetMs: '1.8 – 28 ms', opticalSpec: '10G/100G LR4 SMF', accent: 'bg-indigo-600', icon: Globe, devicesSummary: 'Tier-1 Transit + NPIX + Local CDN Caches', dataIn: 'Public Internet & multicast headend feeds', dataOut: 'Full BGP routing table + cached traffic to Core Border', securityNote: 'Strict prefix-list filtering, RPKI ROV & bogon drops at eBGP edge.', linkedTab: 'isp-launch', linkedTabLabel: 'Open BGP & Upstream Planner' },
    { id: 'border', step: '02', title: 'Core Border & FW', subtitle: 'BGP Edge · DDoS · Firewall', role: 'Enforces routing policy, DDoS mitigation, ACLs, and connects internal OSPF/IS-IS core.', protocols: ['BGP/OSPF', 'MPLS', 'NetFlow', 'ACL/FW'], vlanFlow: 'Transit VLAN 10 / 20', latencyBudgetMs: '< 0.5 ms', opticalSpec: '10G/40G/100G SR/LR', accent: 'bg-slate-800', icon: Shield, devicesSummary: 'Border Routers & ISP Firewall Policy Engine', dataIn: 'Validated Internet & peering traffic', dataOut: 'Routed traffic toward BNG/BRAS & IPTV headend', securityNote: 'Blocks DNS amplification, spoofed RFC1918, and port-scan floods.', linkedTab: 'firewall', linkedTabLabel: 'Open ISP Firewall Rules' },
    { id: 'bng', step: '03', title: 'BNG / BRAS + NAT', subtitle: 'PPPoE · IPoE · CGNAT · AAA', role: 'Terminates subscriber PPPoE/IPoE sessions, applies speed limits via RADIUS CoA, and translates private CGNAT IPs.', protocols: ['PPPoE', 'IPoE Opt 82', 'RADIUS/CoA', 'CGNAT444'], vlanFlow: 'S-VLAN 100-299 / C-VLAN', latencyBudgetMs: '< 1.0 ms', opticalSpec: '10G/25G SFP28', accent: 'bg-red-700', icon: Router, devicesSummary: `${bngCount} BNG / NAS nodes (${activeNas} active · ${onlineSubs} online)`, dataIn: 'L2 subscriber frames & RADIUS Auth/Acct (1812/1813/3799)', dataOut: 'Shaped, NATed IPv4/IPv6 packets + interim usage logs', securityNote: 'RFC 6598 100.64.0.0/10 pool with port-range logging.', linkedTab: 'pppoe-nas', linkedTabLabel: 'Open PPPoE & IPoE Server' },
    { id: 'agg', step: '04', title: 'Aggregation Switch', subtitle: 'QinQ · IPTV MVLAN · LACP', role: 'Aggregates multiple OLT uplinks over redundant LACP trunks, separates Internet, IPTV, and Mgmt VLANs.', protocols: ['802.1ad QinQ', 'LACP', 'IGMP Snooping', 'ERPS'], vlanFlow: 'Internet 100/200 · IPTV 300 · Mgmt 99', latencyBudgetMs: '< 0.2 ms', opticalSpec: '10G SFP+ Ring', accent: 'bg-blue-700', icon: Layers, devicesSummary: `${switchCount} distribution/core switches in fleet`, dataIn: 'Dual-tagged QinQ frames + IPTV multicast VLAN 300', dataOut: 'Trunked feeds to each POP OLT chassis', securityNote: 'DHCP Snooping, DAI, and broadcast storm-control per OLT uplink.', linkedTab: 'vlans', linkedTabLabel: 'Open VLAN & QinQ Manager' },
    { id: 'olt', step: '05', title: 'OLT Chassis', subtitle: 'GPON / EPON / XGS-PON', role: 'Converts Ethernet trunks into PON optical wavelengths (1490nm down / 1310nm up) and enforces DBA bandwidth profiles.', protocols: ['OMCI', 'GPON/XGS', 'DBA Profiles', 'SNMP'], vlanFlow: 'GEM Port ↔ Service-Port VLAN', latencyBudgetMs: '0.5 – 1.5 ms', opticalSpec: `Tx +${oltTxDbm.toFixed(1)} dBm (Class C+)`, accent: 'bg-emerald-700', icon: Server, devicesSummary: `${oltCount} active OLTs (Huawei / ZTE / BDCOM / VSOL)`, dataIn: 'Tagged subscriber & multicast frames over 10G uplink', dataOut: 'Encrypted TDMA/Broadcast optical signal to ODF', securityNote: 'Rogue ONT detection & per-ONT LOID/SN authentication.', linkedTab: 'monitoring', linkedTabLabel: 'Open Link & Optical Monitor' },
    { id: 'odf', step: '06', title: 'ODF → Splitter → FAT', subtitle: `Passive Fiber · ${splitterRatio}`, role: 'Passive outside plant splitting optical light from OLT PON port to neighborhood FAT/FDB drop boxes.', protocols: ['1490nm DS', '1310nm US', '1550nm CATV'], vlanFlow: 'Transparent Optical Layer', latencyBudgetMs: '0.02 ms / 4 km', opticalSpec: `-${totalLossDb.toFixed(1)} dB Total Loss`, accent: 'bg-amber-600', icon: Network, devicesSummary: `ODF Patch Panel → ${splitterRatio} PLC Splitter → FAT Box`, dataIn: 'Feeder single-mode fiber (G.652D / G.657A)', dataOut: 'Drop cables to subscriber premises', securityNote: 'Periodic OTDR trace logging to pinpoint fiber cuts within meters.', linkedTab: 'isp-launch', linkedTabLabel: 'Open FAT Feasibility' },
    { id: 'cpe', step: '07', title: 'Customer Premise', subtitle: 'ONT · Wi-Fi Router · IPTV STB', role: 'Terminates fiber at the home/office, bridges or dials PPPoE/IPoE, broadcasts dual-band Wi-Fi, and plays IPTV.', protocols: ['TR-069', 'Wi-Fi 5/6', 'IGMP v2', 'IPv4/IPv6'], vlanFlow: 'LAN Untag · Wi-Fi SSID · STB VLAN 300', latencyBudgetMs: '1 – 4 ms Wi-Fi', opticalSpec: `Est. Rx ${estimatedOntRx.toFixed(1)} dBm`, accent: 'bg-teal-700', icon: Wifi, devicesSummary: `${subscribers.length} Subscribers · ONT + Router + STB`, dataIn: 'Optical drop cable from FAT port', dataOut: 'Internet Wi-Fi, Ethernet LAN & 4K IPTV HDMI', securityNote: 'Client portal self-service Wi-Fi SSID/password & data usage view.', linkedTab: 'client-portal', linkedTabLabel: 'Open Client PPPoE Portal' },
  ], [activeNas, bngCount, estimatedOntRx, oltCount, oltTxDbm, onlineSubs, splitterRatio, subscribers.length, switchCount, totalLossDb]);

  const selectedStage = stages.find((s) => s.id === selectedStageId) ?? stages[2];
  const flowLegend: { id: FlowLayer; label: string; color: string; desc: string }[] = [
    { id: 'all', label: 'All Flows', color: 'bg-slate-900', desc: 'Complete end-to-end ISP packet & control plane' },
    { id: 'data', label: 'Internet Data', color: 'bg-emerald-600', desc: 'Subscriber HTTP/HTTPS, gaming, downloads via CGNAT' },
    { id: 'control', label: 'RADIUS / AAA', color: 'bg-red-600', desc: 'PPPoE/IPoE Auth (1812), Acct (1813), CoA Kick (3799)' },
    { id: 'iptv', label: 'IPTV Multicast', color: 'bg-blue-600', desc: 'VLAN 300 IGMP live TV streams from headend to STB' },
    { id: 'mgmt', label: 'Mgmt & Telemetry', color: 'bg-amber-600', desc: 'SNMP, SSH, MikroTik API (8728), TR-069 & Syslog' },
  ];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-700 mb-1"><Activity className="w-3.5 h-3.5" />End-to-End Architecture &amp; Packet Flow</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Internet Pipeline &amp; Device Data Flow</h1>
          <p className="text-sm text-slate-600 mt-1">Interactive hop-by-hop diagram tracing traffic from Tier-1 Upstream / NPIX through Core BGP, BNG (PPPoE/IPoE + CGNAT), Aggregation, OLT, Passive Fiber, and Customer Wi-Fi / IPTV STB.</p>
        </div>
        <button type="button" onClick={() => downloadTextFile('isp-internet-pipeline-blueprint.txt', stages.map((s) => `[${s.step}] ${s.title} (${s.subtitle})\n  VLAN: ${s.vlanFlow} | Latency: ${s.latencyBudgetMs}`).join('\n\n'))} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"><Download className="w-3.5 h-3.5" />Export Blueprint</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {flowLegend.map((f) => (
          <button key={f.id} type="button" onClick={() => setFlowFilter(f.id)} className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${flowFilter === f.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}><span className={`w-2 h-2 rounded-full ${f.color}`} />{f.label}</button>
        ))}
      </div>

      <section className="bg-slate-950 rounded-2xl p-6 border border-slate-800 overflow-x-auto">
        <div className="min-w-[1040px] flex items-stretch gap-2">
          {stages.map((stage, idx) => {
            const Icon = stage.icon;
            const isSelected = stage.id === selectedStageId;
            return (
              <div key={stage.id} className="flex items-center flex-1 min-w-[130px]">
                <button type="button" onClick={() => setSelectedStageId(stage.id)} className={`w-full h-full text-left rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between ${isSelected ? 'bg-slate-800/90 border-white/60 shadow-lg ring-1 ring-white/30' : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'}`}>
                  <div>
                    <div className="flex items-center justify-between mb-2.5"><span className={`w-8 h-8 rounded-lg ${stage.accent} text-white inline-flex items-center justify-center`}><Icon className="w-4 h-4" /></span><span className="text-[10px] font-mono font-bold text-slate-400">{stage.step}</span></div>
                    <div className="text-xs font-semibold text-white leading-tight">{stage.title}</div>
                    <div className="text-[10px] text-slate-400 mt-1 leading-snug">{stage.subtitle}</div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800 text-[10px] font-mono text-emerald-400 truncate">{stage.latencyBudgetMs}</div>
                </button>
                {idx < stages.length - 1 && <ArrowRight className={`w-4 h-4 mx-1 shrink-0 ${flowFilter === 'control' ? 'text-red-400' : flowFilter === 'iptv' ? 'text-blue-400' : flowFilter === 'mgmt' ? 'text-amber-400' : 'text-emerald-400'}`} />}
              </div>
            );
          })}
        </div>
        <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className={`rounded-lg p-3 border flex items-start gap-2.5 ${flowFilter === 'control' || flowFilter === 'all' ? 'bg-red-950/30 border-red-800/60 text-red-100' : 'bg-slate-900/50 border-slate-800 text-slate-400'}`}><Database className="w-4 h-4 text-red-400 shrink-0 mt-0.5" /><div><div className="font-semibold">FreeRADIUS AAA &amp; Billing Core</div><div className="text-[11px] opacity-80 font-mono">Auth 1812 · Acct 1813 · CoA 3799 ↔ BNG (03)</div></div></div>
          <div className={`rounded-lg p-3 border flex items-start gap-2.5 ${flowFilter === 'iptv' || flowFilter === 'all' ? 'bg-blue-950/30 border-blue-800/60 text-blue-100' : 'bg-slate-900/50 border-slate-800 text-slate-400'}`}><Tv className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" /><div><div className="font-semibold">IPTV Multicast Headend</div><div className="text-[11px] opacity-80 font-mono">VLAN 300 · 239.10.0.0/16 IGMP v2 → Switch (04)</div></div></div>
          <div className={`rounded-lg p-3 border flex items-start gap-2.5 ${flowFilter === 'mgmt' || flowFilter === 'all' ? 'bg-amber-950/30 border-amber-800/60 text-amber-100' : 'bg-slate-900/50 border-slate-800 text-slate-400'}`}><Cpu className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /><div><div className="font-semibold">OptiRoute NOC, Telemetry &amp; ACS</div><div className="text-[11px] opacity-80 font-mono">SSH 22 · API 8728 · SNMP · TR-069 ↔ All Hops</div></div></div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="text-[11px] font-mono font-semibold text-slate-500">STAGE {selectedStage.step} OF 07</div><h2 className="text-lg font-semibold text-slate-900">{selectedStage.title}</h2><p className="text-xs text-slate-600 mt-1">{selectedStage.role}</p></div>
            <button type="button" onClick={() => onNavigateTab(selectedStage.linkedTab)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">{selectedStage.linkedTabLabel}<ArrowRight className="w-3.5 h-3.5" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Data / Signal Ingress</div><div className="mt-1 text-slate-800">{selectedStage.dataIn}</div></div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Data / Signal Egress</div><div className="mt-1 text-slate-800">{selectedStage.dataOut}</div></div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">VLAN / Tagging Flow</div><div className="mt-1 font-mono text-slate-900">{selectedStage.vlanFlow}</div></div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200"><div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Optical / Link Spec</div><div className="mt-1 font-mono text-slate-900">{selectedStage.opticalSpec}</div></div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">{selectedStage.protocols.map((p) => <span key={p} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-medium">{p}</span>)}</div>
          <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950"><strong>Security &amp; Compliance:</strong> {selectedStage.securityNote}</div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2"><Radio className="w-4 h-4 text-red-700" /><h2 className="text-sm font-semibold text-slate-900">GPON Fiber Pipeline Loss Calculator</h2></div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1"><span className="font-medium text-slate-700">OLT Tx Power (dBm)</span><input type="number" step="0.5" value={oltTxDbm} onChange={(e) => setOltTxDbm(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            <label className="space-y-1"><span className="font-medium text-slate-700">Splitter Ratio</span><select value={splitterRatio} onChange={(e) => setSplitterRatio(e.target.value as typeof splitterRatio)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"><option value="1:8">1:8 (~10.5 dB)</option><option value="1:16">1:16 (~13.8 dB)</option><option value="1:32">1:32 (~17.2 dB)</option><option value="1:64">1:64 (~20.5 dB)</option></select></label>
            <label className="space-y-1"><span className="font-medium text-slate-700">Fiber Distance (km)</span><input type="number" step="0.5" min={0} value={fiberKm} onChange={(e) => setFiberKm(Math.max(0, Number(e.target.value) || 0))} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            <label className="space-y-1"><span className="font-medium text-slate-700">Fusion Splices</span><input type="number" min={0} value={spliceCount} onChange={(e) => setSpliceCount(Math.max(0, Number(e.target.value) || 0))} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
          </div>
          <div className="rounded-xl bg-slate-950 text-white p-4 flex items-center justify-between">
            <div><div className="text-[11px] text-slate-400">Estimated ONT Rx Signal</div><div className="text-3xl font-bold font-mono tabular-nums mt-0.5">{estimatedOntRx.toFixed(1)} <span className="text-sm font-normal text-slate-400">dBm</span></div><div className="text-[11px] text-slate-400 mt-1 font-mono">Total Loss: -{totalLossDb.toFixed(2)} dB</div></div>
            <div className="text-right"><div className={`text-sm font-semibold ${opticalHealth.color}`}>{opticalHealth.label}</div><div className="text-[10px] text-slate-400 mt-1">Target: -14 to -24 dBm</div></div>
          </div>
        </section>
      </div>
    </div>
  );
}
