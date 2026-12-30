import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  Phone,
  PhoneCall,
  Plus,
  Router,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import { ResellerBranchRecord } from '../types/ispHub';
import { downloadTextFile } from '../data/initialIspData';

type PbxEngine = 'FreePBX / Asterisk' | 'Grandstream UCM' | '3CX PBX' | 'VitalPBX';
type PhoneVendor = 'Yealink' | 'Grandstream' | 'Cisco SPA' | 'Fanvil' | 'MicroSIP Softphone';

interface PbxServerConfig {
  engine: PbxEngine;
  pbxHost: string;
  sipDomain: string;
  sipPort: number;
  transport: 'UDP' | 'TCP' | 'TLS';
  rtpStart: number;
  rtpEnd: number;
  codecs: string;
  stunServer: string;
  voiceVlanId: number;
}

interface BranchTrunk {
  id: string;
  branchId: string;
  branchName: string;
  remoteHost: string;
  dialPrefix: string;
  vpnType: 'WireGuard' | 'IPsec' | 'MPLS VLAN';
  protocol: 'PJSIP' | 'IAX2';
  status: 'Ready' | 'Pending Tunnel';
}

interface SipExtension {
  id: string;
  extension: string;
  employeeName: string;
  role: string;
  branchName: string;
  phoneVendor: PhoneVendor;
  model: string;
  macAddress: string;
  ringGroup: string;
  status: 'Provisioned' | 'Pending';
}

const PBX_CFG_KEY = 'optiroute_voip_pbx_cfg_v1';
const PBX_TRUNKS_KEY = 'optiroute_voip_trunks_v1';
const PBX_EXTS_KEY = 'optiroute_voip_exts_v1';

const DEFAULT_PBX_CFG: PbxServerConfig = {
  engine: 'FreePBX / Asterisk',
  pbxHost: '10.50.0.10',
  sipDomain: 'pbx.yourisp.local',
  sipPort: 5060,
  transport: 'UDP',
  rtpStart: 10000,
  rtpEnd: 20000,
  codecs: 'ulaw,alaw,g722,opus',
  stunServer: 'stun.yourisp.local:3478',
  voiceVlanId: 250,
};

const DEFAULT_EXTS: SipExtension[] = [
  { id: 'ext-101', extension: '101', employeeName: 'NOC Lead Desk', role: 'Super Admin', branchName: 'HQ Core NOC', phoneVendor: 'Yealink', model: 'SIP-T33G', macAddress: '80:5E:C0:11:22:01', ringGroup: '600-NOC', status: 'Provisioned' },
  { id: 'ext-102', extension: '102', employeeName: 'Support Queue 1', role: 'Helpdesk', branchName: 'HQ Core NOC', phoneVendor: 'Grandstream', model: 'GRP2602P', macAddress: 'C0:74:AD:33:44:02', ringGroup: '601-Support', status: 'Provisioned' },
  { id: 'ext-201', extension: '201', employeeName: 'Branch Manager', role: 'Branch Lead', branchName: 'Pokhara Branch', phoneVendor: 'Fanvil', model: 'X3U Pro', macAddress: '0C:38:3E:55:66:03', ringGroup: '602-Pokhara', status: 'Provisioned' },
  { id: 'ext-202', extension: '202', employeeName: 'Field Tech Team', role: 'Technician', branchName: 'Pokhara Branch', phoneVendor: 'MicroSIP Softphone', model: 'Mobile/PC', macAddress: 'SOFTPHONE-202', ringGroup: '602-Pokhara', status: 'Pending' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface IspIpPhoneBranchHubProps {
  branches: ResellerBranchRecord[];
  onOpenChat: () => void;
}

export function IspIpPhoneBranchHub({ branches, onOpenChat }: IspIpPhoneBranchHubProps) {
  const [cfg, setCfg] = useState<PbxServerConfig>(() => loadJson(PBX_CFG_KEY, DEFAULT_PBX_CFG));
  // SIP passwords stay strictly in session memory
  const [sipSecret, setSipSecret] = useState('');
  const [trunks, setTrunks] = useState<BranchTrunk[]>(() => {
    const saved = loadJson<BranchTrunk[] | null>(PBX_TRUNKS_KEY, null);
    if (saved && saved.length > 0) return saved;
    return branches.slice(0, 4).map((b, idx) => ({
      id: `trk-${b.id}`,
      branchId: b.id,
      branchName: b.name,
      remoteHost: `10.50.${idx + 1}.10`,
      dialPrefix: `${idx + 1}XX`,
      vpnType: idx % 2 === 0 ? 'WireGuard' : 'IPsec',
      protocol: 'PJSIP',
      status: idx === 0 ? 'Ready' : 'Pending Tunnel',
    }));
  });
  const [exts, setExts] = useState<SipExtension[]>(() => loadJson(PBX_EXTS_KEY, DEFAULT_EXTS));

  const [exportTab, setExportTab] = useState<'pjsip' | 'dialplan' | 'mikrotik' | 'phoneXml'>('pjsip');
  const [selectedExtId, setSelectedExtId] = useState(DEFAULT_EXTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [newExt, setNewExt] = useState('301');
  const [newName, setNewName] = useState('');
  const [newBranch, setNewBranch] = useState(branches[0]?.name ?? 'HQ Core NOC');
  const [newVendor, setNewVendor] = useState<PhoneVendor>('Grandstream');
  const [newMac, setNewMac] = useState('');

  useEffect(() => {
    try { localStorage.setItem(PBX_CFG_KEY, JSON.stringify(cfg)); } catch { /* ignore */ }
  }, [cfg]);
  useEffect(() => {
    try { localStorage.setItem(PBX_TRUNKS_KEY, JSON.stringify(trunks)); } catch { /* ignore */ }
  }, [trunks]);
  useEffect(() => {
    try { localStorage.setItem(PBX_EXTS_KEY, JSON.stringify(exts)); } catch { /* ignore */ }
  }, [exts]);

  const selectedExt = exts.find((e) => e.id === selectedExtId) ?? exts[0] ?? DEFAULT_EXTS[0];

  function handleAddExt(e: React.FormEvent) {
    e.preventDefault();
    if (!newExt.trim() || !newName.trim()) return;
    const item: SipExtension = {
      id: `ext-${Date.now()}`,
      extension: newExt.trim(),
      employeeName: newName.trim(),
      role: 'Staff',
      branchName: newBranch,
      phoneVendor: newVendor,
      model: newVendor === 'MicroSIP Softphone' ? 'Softphone' : 'IP Desk Phone',
      macAddress: newMac.trim().toUpperCase() || `SOFTPHONE-${newExt.trim()}`,
      ringGroup: '600-NOC',
      status: 'Provisioned',
    };
    setExts((prev) => [...prev, item]);
    setSelectedExtId(item.id);
    setNewExt(String((Number(newExt) || 300) + 1));
    setNewName('');
    setNewMac('');
  }

  function removeExt(id: string) {
    setExts((prev) => prev.filter((x) => x.id !== id));
  }

  function toggleTrunkStatus(id: string) {
    setTrunks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: t.status === 'Ready' ? 'Pending Tunnel' : 'Ready' } : t
      )
    );
  }

  const exportedConfig = useMemo(() => {
    const pwd = sipSecret ? '<SESSION_SIP_SECRET>' : '<STRONG_SIP_SECRET>';
    if (exportTab === 'dialplan') {
      return [
        '; Asterisk extensions.conf — Branch-to-Branch Intercom & Ring Groups',
        '[from-internal]',
        ...exts.map((e) => `exten => ${e.extension},1,Dial(PJSIP/${e.extension},25,tT)`),
        '',
        '; Branch Dial Prefixes over VPN/MPLS Trunks',
        ...trunks.map(
          (t) => `exten => _${t.dialPrefix.replace(/X/g, 'X')},1,Dial(PJSIP/\${EXTEN}@trunk-${t.branchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')},30)`
        ),
        '',
        '; Ring Group 600 — Core NOC Team',
        `exten => 600,1,Dial(${exts.slice(0, 3).map((e) => `PJSIP/${e.extension}`).join('&')},30,r)`,
        ' same => n,Hangup()',
      ].join('\n');
    }

    if (exportTab === 'mikrotik') {
      return [
        `# MikroTik RouterOS — Voice VLAN ${cfg.voiceVlanId}, Disable SIP ALG & VoIP QoS`,
        `/ip firewall service-port disable sip`,
        `/interface vlan add name=vlan-voice-${cfg.voiceVlanId} vlan-id=${cfg.voiceVlanId} interface=bridge-lan`,
        `/ip firewall mangle add chain=forward protocol=udp dst-port=${cfg.sipPort},${cfg.rtpStart}-${cfg.rtpEnd} action=mark-packet new-packet-mark=voip-pkt passthrough=no comment="Prioritize SIP/RTP"`,
        `/queue tree add name="VoIP-Priority" parent=global packet-mark=voip-pkt priority=1 limit-at=2M max-limit=10M`,
        `/ip firewall filter add chain=forward src-address=10.50.0.0/16 dst-address=${cfg.pbxHost} protocol=udp dst-port=${cfg.sipPort},${cfg.rtpStart}-${cfg.rtpEnd} action=accept comment="Allow Branch SIP/RTP to PBX"`,
      ].join('\n');
    }

    if (exportTab === 'phoneXml') {
      return [
        '<?xml version="1.0" encoding="utf-8"?>',
        `<gs_provision version="1" mac="${selectedExt.macAddress.replace(/:/g, '')}">`,
        '  <config version="1">',
        `    <!-- Auto-Provisioning for ${selectedExt.employeeName} (${selectedExt.phoneVendor}) -->`,
        `    <P271>1</P271> <!-- Account Active -->`,
        `    <P47>${cfg.sipDomain}</P47> <!-- SIP Server -->`,
        `    <P35>${selectedExt.extension}</P35> <!-- SIP User ID -->`,
        `    <P36>${selectedExt.extension}</P36> <!-- Auth ID -->`,
        `    <P34>${pwd}</P34> <!-- Auth Password -->`,
        `    <P270>${selectedExt.employeeName}</P270> <!-- Display Name -->`,
        `    <P40>${cfg.sipPort}</P40> <!-- SIP Port -->`,
        `    <P130>${cfg.transport === 'TLS' ? 2 : cfg.transport === 'TCP' ? 1 : 0}</P130>`,
        '  </config>',
        '</gs_provision>',
      ].join('\n');
    }

    return [
      `; Asterisk pjsip.conf — ${cfg.engine} (${cfg.sipDomain})`,
      `[transport-${cfg.transport.toLowerCase()}]`,
      'type=transport',
      `protocol=${cfg.transport.toLowerCase()}`,
      `bind=0.0.0.0:${cfg.sipPort}`,
      '',
      `[${selectedExt.extension}]`,
      'type=endpoint',
      'context=from-internal',
      'disallow=all',
      `allow=${cfg.codecs}`,
      `auth=${selectedExt.extension}`,
      `aors=${selectedExt.extension}`,
      `callerid="${selectedExt.employeeName}" <${selectedExt.extension}>`,
      '',
      `[${selectedExt.extension}]`,
      'type=auth',
      'auth_type=userpass',
      `username=${selectedExt.extension}`,
      `password=${pwd}`,
      '',
      `[${selectedExt.extension}]`,
      'type=aor',
      'max_contacts=2',
      'qualify_frequency=30',
    ].join('\n');
  }, [cfg, exportTab, exts, selectedExt, sipSecret, trunks]);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Executive Banner */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 md:p-7 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            <PhoneCall className="w-3.5 h-3.5" />
            VoIP PBX &amp; Multi-Branch Intercom
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            IP Phone Server &amp; Branch Connections
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Configure your SIP PBX server (FreePBX / Asterisk / Grandstream / 3CX), interconnect regional branches over WireGuard/IPsec trunks with dial prefixes, provision employee IP desk phones &amp; softphones, and jump straight into live employee chat.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenChat}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
        >
          <Phone className="w-3.5 h-3.5" />
          Open Employee Chat
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">PBX Engine</div>
          <div className="mt-1 text-lg font-semibold text-slate-900">{cfg.engine}</div>
          <div className="text-[11px] font-mono text-slate-500">{cfg.transport} {cfg.sipPort} · VLAN {cfg.voiceVlanId}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Branch Trunks</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{trunks.length}</div>
          <div className="text-[11px] text-emerald-700">{trunks.filter((t) => t.status === 'Ready').length} Ready</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">IP Extensions</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{exts.length}</div>
          <div className="text-[11px] text-slate-500">{exts.filter((e) => e.status === 'Provisioned').length} Provisioned</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">RTP Media Ports</div>
          <div className="mt-1 text-lg font-semibold font-mono text-slate-900 tabular-nums">{cfg.rtpStart}–{cfg.rtpEnd}</div>
          <div className="text-[11px] text-slate-500 font-mono truncate">{cfg.codecs}</div>
        </div>
      </div>

      {/* SIP Server Config */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">SIP PBX Server Configuration</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            SIP secrets stay strictly in session memory
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">PBX Software</span>
            <select value={cfg.engine} onChange={(e) => setCfg({ ...cfg, engine: e.target.value as PbxEngine })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
              <option value="FreePBX / Asterisk">FreePBX / Asterisk</option>
              <option value="Grandstream UCM">Grandstream UCM</option>
              <option value="3CX PBX">3CX PBX</option>
              <option value="VitalPBX">VitalPBX</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">PBX Internal IP</span>
            <input value={cfg.pbxHost} onChange={(e) => setCfg({ ...cfg, pbxHost: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">SIP Domain</span>
            <input value={cfg.sipDomain} onChange={(e) => setCfg({ ...cfg, sipDomain: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">SIP Secret (Session Only)</span>
            <input type="password" value={sipSecret} onChange={(e) => setSipSecret(e.target.value)} autoComplete="new-password" placeholder="Not saved in browser" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Transport &amp; Port</span>
            <div className="flex gap-2">
              <select value={cfg.transport} onChange={(e) => setCfg({ ...cfg, transport: e.target.value as 'UDP' | 'TCP' | 'TLS' })} className="px-2 py-2 border border-slate-300 rounded-md bg-white font-mono">
                <option value="UDP">UDP</option>
                <option value="TCP">TCP</option>
                <option value="TLS">TLS</option>
              </select>
              <input type="number" value={cfg.sipPort} onChange={(e) => setCfg({ ...cfg, sipPort: Number(e.target.value) || 5060 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </div>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Voice VLAN ID</span>
            <input type="number" value={cfg.voiceVlanId} onChange={(e) => setCfg({ ...cfg, voiceVlanId: Number(e.target.value) || 250 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-medium text-slate-700">Audio Codecs (Priority Order)</span>
            <input value={cfg.codecs} onChange={(e) => setCfg({ ...cfg, codecs: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
        </div>
      </section>

      {/* Branch Trunks Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-slate-700" />
          <h2 className="text-sm font-semibold text-slate-900">Branch-to-Branch Interconnect &amp; Trunks</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Branch Office</th>
                <th className="px-4 py-2.5 font-semibold">Remote PBX / Router IP</th>
                <th className="px-4 py-2.5 font-semibold">Dial Prefix</th>
                <th className="px-4 py-2.5 font-semibold">Tunnel / Protocol</th>
                <th className="px-4 py-2.5 font-semibold text-right">Trunk Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {trunks.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{t.branchName}</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{t.remoteHost}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-sky-800">{t.dialPrefix}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{t.vpnType} · {t.protocol}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleTrunkStatus(t.id)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                        t.status === 'Ready'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {t.status}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Extensions Directory + Config Export */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
            <Router className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">Employee IP Phone Extensions</h2>
          </div>

          <form onSubmit={handleAddExt} className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
            <input required value={newExt} onChange={(e) => setNewExt(e.target.value)} placeholder="Ext" className="px-2.5 py-1.5 border border-slate-300 rounded bg-white font-mono" />
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Employee / Desk" className="px-2.5 py-1.5 border border-slate-300 rounded bg-white sm:col-span-2" />
            <select value={newBranch} onChange={(e) => setNewBranch(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded bg-white">
              {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
            <select value={newVendor} onChange={(e) => setNewVendor(e.target.value as PhoneVendor)} className="px-2.5 py-1.5 border border-slate-300 rounded bg-white">
              <option value="Yealink">Yealink</option>
              <option value="Grandstream">Grandstream</option>
              <option value="Cisco SPA">Cisco SPA</option>
              <option value="Fanvil">Fanvil</option>
              <option value="MicroSIP Softphone">Softphone</option>
            </select>
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-900 text-white rounded font-medium cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Ext</th>
                  <th className="px-4 py-2.5 font-semibold">Employee / Branch</th>
                  <th className="px-4 py-2.5 font-semibold">Phone / MAC</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Call / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exts.map((ext) => {
                  const selected = ext.id === selectedExt.id;
                  return (
                    <tr key={ext.id} onClick={() => setSelectedExtId(ext.id)} className={`cursor-pointer ${selected ? 'bg-slate-100/90' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">{ext.extension}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{ext.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{ext.branchName} · {ext.ringGroup}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-700">{ext.phoneVendor} {ext.model}</div>
                        <div className="text-[11px] font-mono text-slate-500">{ext.macAddress}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          {(() => {
                            const safeExt = String(ext.extension || '').replace(/[^a-zA-Z0-9._+-]/g, '');
                            const safeDomain = String(cfg.sipDomain || '').replace(/[^a-zA-Z0-9.:-]/g, '');
                            if (!safeExt || !safeDomain) return null;
                            return (
                              <a
                                href={`sip:${safeExt}@${safeDomain}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-medium"
                              >
                                <PhoneCall className="w-3 h-3" /> Call
                              </a>
                            );
                          })()}
                          <button type="button" onClick={() => removeExt(ext.id)} className="p-1.5 rounded border border-slate-200 hover:bg-red-50 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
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

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="bg-slate-900 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {([['pjsip', 'pjsip.conf'], ['dialplan', 'Dialplan'], ['mikrotik', 'QoS CLI'], ['phoneXml', 'Phone XML']] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setExportTab(id)} className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${exportTab === id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => void copyText('voip', exportedConfig)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-200 border border-slate-700 rounded hover:text-white cursor-pointer">
                {copiedId === 'voip' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedId === 'voip' ? 'Copied' : 'Copy'}
              </button>
              <button type="button" onClick={() => downloadTextFile(`voip-${exportTab}-${selectedExt.extension}.${exportTab === 'phoneXml' ? 'xml' : 'conf'}`, exportedConfig)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-white bg-sky-600 hover:bg-sky-500 rounded cursor-pointer">
                <Download className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 text-[11px] text-slate-600 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            Selected extension: <strong className="font-mono text-slate-900">{selectedExt.extension}</strong> ({selectedExt.employeeName})
          </div>

          <pre className="p-4 bg-slate-950 text-sky-300 text-[11px] font-mono overflow-x-auto leading-relaxed flex-1 min-h-[340px]">
            {exportedConfig}
          </pre>
        </section>
      </div>
    </div>
  );
}
