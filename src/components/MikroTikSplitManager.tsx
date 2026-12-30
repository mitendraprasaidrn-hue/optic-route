import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  Power,
  Send,
  Trash2,
} from 'lucide-react';
import {
  MikroTikNasNode,
  MikroTikNatNode,
  NetworkDevice,
} from '../types/network';
import { RolePolicy } from '../types/rbac';
import {
  buildMikroTikNasScript,
  buildMikroTikNatScript,
  DEFAULT_MIKROTIK_NAS_NODES,
  DEFAULT_MIKROTIK_NAT_NODES,
} from '../utils/mikrotikSplitEngine';

interface MikroTikSplitManagerProps {
  activeDevice: NetworkDevice;
  policy: RolePolicy;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

const SPLIT_STORAGE_KEY = 'optiroute_mikrotik_split_nas_nat_v1';

interface SavedSplitState {
  nasNodes: MikroTikNasNode[];
  natNodes: MikroTikNatNode[];
}

function loadSplitState(): SavedSplitState {
  try {
    const raw = localStorage.getItem(SPLIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedSplitState;
      if (
        Array.isArray(parsed.nasNodes) &&
        Array.isArray(parsed.natNodes) &&
        parsed.natNodes.length > 0
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to defaults
  }
  return {
    nasNodes: DEFAULT_MIKROTIK_NAS_NODES,
    natNodes: DEFAULT_MIKROTIK_NAT_NODES,
  };
}

const NAT_ENGINE_LABELS: Record<MikroTikNatNode['natEngine'], string> = {
  'deterministic-cgnat': 'Deterministic CGNAT',
  'src-nat-pool': 'Dynamic SRC-NAT Pool',
  'netmap-1to1': '1:1 Netmap Public',
  'multi-wan-pcc': 'Multi-WAN PCC NAT',
};

const NAS_SERVICE_LABELS: Record<MikroTikNasNode['serviceMode'], string> = {
  pppoe: 'PPPoE Server',
  'ipoe-dhcp': 'IPoE / DHCP',
  hotspot: 'Hotspot Gateway',
};

export function MikroTikSplitManager({
  activeDevice,
  policy,
  onPushScriptToDevice,
}: MikroTikSplitManagerProps) {
  const initial = loadSplitState();
  const [nasNodes, setNasNodes] = useState<MikroTikNasNode[]>(initial.nasNodes);
  const [natNodes, setNatNodes] = useState<MikroTikNatNode[]>(initial.natNodes);
  const [workspaceTab, setWorkspaceTab] = useState<'nas' | 'nat'>('nas');

  const [selectedNasId, setSelectedNasId] = useState<string>(
    initial.nasNodes[0]?.id ?? ''
  );
  const [selectedNatId, setSelectedNatId] = useState<string>(
    initial.natNodes[0]?.id ?? ''
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add New NAS Router Form State
  const [newNasName, setNewNasName] = useState('MT-NAS-EAST-04');
  const [newNasMode, setNewNasMode] = useState<MikroTikNasNode['serviceMode']>('pppoe');
  const [newNasVlan, setNewNasVlan] = useState('400');
  const [newNasPool, setNewNasPool] = useState('100.64.40.0/22');
  const [newNasGateway, setNewNasGateway] = useState('100.64.40.1');
  const [newNasLoopback, setNewNasLoopback] = useState('10.255.0.14');
  const [newNasRadius, setNewNasRadius] = useState('10.10.0.50');
  const [newNasTransitLocal, setNewNasTransitLocal] = useState('172.16.104.2/30');
  const [newNasTransitPeer, setNewNasTransitPeer] = useState('172.16.104.1');
  const [newNasRouting, setNewNasRouting] = useState<MikroTikNasNode['routingMode']>('ospf');
  const [newNasTargetNat, setNewNasTargetNat] = useState<string>(
    initial.natNodes[0]?.id ?? ''
  );
  const [newNasRateLimit, setNewNasRateLimit] = useState('150M/150M');
  const [nasError, setNasError] = useState('');

  // Add New NAT Router Form State
  const [newNatName, setNewNatName] = useState('MT-NAT-CGNAT-03');
  const [newNatEngine, setNewNatEngine] =
    useState<MikroTikNatNode['natEngine']>('deterministic-cgnat');
  const [newNatWanIf, setNewNatWanIf] = useState('sfp28-1');
  const [newNatWanGw, setNewNatWanGw] = useState('203.0.113.129');
  const [newNatPublicPool, setNewNatPublicPool] = useState('203.0.113.144/28');
  const [newNatTransitIf, setNewNatTransitIf] = useState('sfp28-2');
  const [newNatTransitIp, setNewNatTransitIp] = useState('172.16.150.1/30');
  const [newNatPorts, setNewNatPorts] = useState('1024');
  const [newNatSyslogIp, setNewNatSyslogIp] = useState('10.10.0.60');
  const [newNatSyslog, setNewNatSyslog] = useState(true);
  const [newNatRouting, setNewNatRouting] = useState<MikroTikNatNode['routingMode']>('ospf');
  const [newNatWan2If, setNewNatWan2If] = useState('sfp28-3');
  const [newNatWan2Gw, setNewNatWan2Gw] = useState('192.0.2.1');
  const [natError, setNatError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(
        SPLIT_STORAGE_KEY,
        JSON.stringify({ nasNodes, natNodes })
      );
    } catch {
      // Ignore storage errors
    }
  }, [nasNodes, natNodes]);

  const selectedNas =
    nasNodes.find((n) => n.id === selectedNasId) ?? nasNodes[0] ?? null;
  const selectedNat =
    natNodes.find((n) => n.id === selectedNatId) ?? natNodes[0] ?? null;

  const selectedNasLinkedNat = selectedNas
    ? natNodes.find((nat) => nat.id === selectedNas.targetNatId)
    : undefined;
  const selectedNatAssignedNas = selectedNat
    ? nasNodes.filter((nas) => nas.targetNatId === selectedNat.id)
    : [];

  const activeScriptLines =
    workspaceTab === 'nas'
      ? selectedNas
        ? buildMikroTikNasScript(selectedNas, selectedNasLinkedNat)
        : ['# Select or add a MikroTik NAS router to view its RouterOS script.']
      : selectedNat
        ? buildMikroTikNatScript(selectedNat, selectedNatAssignedNas)
        : ['# Select or add a MikroTik NAT router to view its RouterOS script.'];

  const activeScriptTitle =
    workspaceTab === 'nas'
      ? selectedNas?.name ?? 'MT-NAS'
      : selectedNat?.name ?? 'MT-NAT';

  function handleAddNas(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canConfigureVlans) return;
    const cleanName = newNasName.trim().toUpperCase().replace(/\s+/g, '-');
    if (cleanName.length < 3) {
      setNasError('Enter a NAS router name (at least 3 characters).');
      return;
    }
    if (nasNodes.some((n) => n.name === cleanName)) {
      setNasError(`NAS router "${cleanName}" already exists.`);
      return;
    }
    const vlanNum = Number(newNasVlan);
    if (!Number.isInteger(vlanNum) || vlanNum < 2 || vlanNum > 4094) {
      setNasError('Subscriber VLAN must be between 2 and 4094.');
      return;
    }

    setNasError('');
    const created: MikroTikNasNode = {
      id: `mt-nas-${Date.now()}`,
      name: cleanName,
      nasIdentifier: `${cleanName}-ID`,
      loopbackIp: newNasLoopback.trim() || '10.255.0.20',
      serviceMode: newNasMode,
      accessInterface: 'sfp-sfpplus1',
      subscriberVlan: vlanNum,
      subscriberPoolName: `POOL_${cleanName.replace(/[^A-Z0-9]/g, '_')}`,
      subscriberPoolCidr: newNasPool.trim() || '100.64.40.0/22',
      subscriberGateway: newNasGateway.trim() || '100.64.40.1',
      dnsPrimary: '8.8.8.8',
      dnsSecondary: '1.1.1.1',
      radiusServerIp: newNasRadius.trim() || '10.10.0.50',
      radiusAuthPort: 1812,
      radiusAcctPort: 1813,
      coaPort: 3799,
      transitInterface: 'sfp-sfpplus2',
      transitLocalIp: newNasTransitLocal.trim() || '172.16.105.2/30',
      transitPeerIp: newNasTransitPeer.trim() || '172.16.105.1',
      routingMode: newNasRouting,
      targetNatId: newNasTargetNat || natNodes[0]?.id || '',
      defaultRateLimit: newNasRateLimit.trim() || '100M/100M',
      enabled: true,
    };

    setNasNodes((prev) => [...prev, created]);
    setSelectedNasId(created.id);
    setNewNasName(`MT-NAS-POP-${nasNodes.length + 2}`);
    setNewNasVlan(String(Math.min(4094, vlanNum + 10)));
  }

  function handleAddNat(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canConfigureVlans) return;
    const cleanName = newNatName.trim().toUpperCase().replace(/\s+/g, '-');
    if (cleanName.length < 3) {
      setNatError('Enter a NAT router name (at least 3 characters).');
      return;
    }
    if (natNodes.some((n) => n.name === cleanName)) {
      setNatError(`NAT router "${cleanName}" already exists.`);
      return;
    }

    setNatError('');
    const created: MikroTikNatNode = {
      id: `mt-nat-${Date.now()}`,
      name: cleanName,
      wanInterface: newNatWanIf.trim() || 'sfp28-1',
      wanGateway: newNatWanGw.trim() || '203.0.113.129',
      publicPoolCidr: newNatPublicPool.trim() || '203.0.113.144/28',
      transitInterface: newNatTransitIf.trim() || 'sfp28-2',
      transitLocalIp: newNatTransitIp.trim() || '172.16.150.1/30',
      natEngine: newNatEngine,
      secondaryWanInterface:
        newNatEngine === 'multi-wan-pcc' ? newNatWan2If.trim() : undefined,
      secondaryWanGateway:
        newNatEngine === 'multi-wan-pcc' ? newNatWan2Gw.trim() : undefined,
      portsPerSubscriber: Number(newNatPorts) || 1024,
      syslogServerIp: newNatSyslogIp.trim() || '10.10.0.60',
      syslogEnabled: newNatSyslog,
      conntrackMaxEntries: 1048576,
      routingMode: newNatRouting,
      enabled: true,
    };

    setNatNodes((prev) => [...prev, created]);
    setSelectedNatId(created.id);
    setNewNatName(`MT-NAT-EDGE-${natNodes.length + 2}`);
  }

  function handleReassignNasTarget(nasId: string, nextNatId: string) {
    if (!policy.canConfigureVlans) return;
    setNasNodes((prev) =>
      prev.map((n) => (n.id === nasId ? { ...n, targetNatId: nextNatId } : n))
    );
  }

  function handleToggleNas(nasId: string) {
    if (!policy.canConfigureVlans) return;
    setNasNodes((prev) =>
      prev.map((n) => (n.id === nasId ? { ...n, enabled: !n.enabled } : n))
    );
  }

  function handleDeleteNas(nasId: string) {
    if (!policy.canConfigureVlans) return;
    setNasNodes((prev) => {
      const next = prev.filter((n) => n.id !== nasId);
      if (selectedNasId === nasId) {
        setSelectedNasId(next[0]?.id ?? '');
      }
      return next;
    });
  }

  function handleToggleNat(natId: string) {
    if (!policy.canConfigureVlans) return;
    setNatNodes((prev) =>
      prev.map((n) => (n.id === natId ? { ...n, enabled: !n.enabled } : n))
    );
  }

  function handleDeleteNat(natId: string) {
    if (!policy.canConfigureVlans) return;
    if (natNodes.length <= 1) return;
    const fallbackId = natNodes.find((n) => n.id !== natId)?.id ?? '';
    setNatNodes((prev) => prev.filter((n) => n.id !== natId));
    setNasNodes((prev) =>
      prev.map((n) =>
        n.targetNatId === natId ? { ...n, targetNatId: fallbackId } : n
      )
    );
    if (selectedNatId === natId) {
      setSelectedNatId(fallbackId);
    }
  }

  async function handleCopyScript(key: string, lines: string[]) {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleDownloadRsc(filename: string, lines: string[]) {
    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename.toLowerCase()}.rsc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-8">
      {/* Flat 4-Column Topology KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Separate NAS Routers</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {nasNodes.filter((n) => n.enabled).length}/{nasNodes.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Active</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            PPPoE / IPoE / Hotspot (No NAT CPU load)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Dedicated NAT Routers</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {natNodes.filter((n) => n.enabled).length}/{natNodes.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Translating</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            CGNAT / SRC-NAT / 1:1 Netmap / PCC
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Mapped Subscriber Subnets</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {nasNodes.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {nasNodes.map((n) => n.subscriberPoolCidr).slice(0, 2).join(' · ')}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Export Format</div>
          <div className="mt-1.5 text-base font-semibold text-slate-900 font-mono">
            RouterOS v7 (.rsc)
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Separate importable scripts per router
          </div>
        </div>
      </div>

      {/* Split NAS -> Separate NAT Traffic Flow Summary */}
      <section className="border border-slate-200 bg-white rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              MikroTik Split Architecture — Separate NAS Routers & Separate NAT Routers
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Keep subscriber authentication (PPPoE / IPoE / RADIUS / Queues) on dedicated NAS routers and offload all CGNAT / SRC-NAT / Multi-WAN translation to separate MikroTik NAT routers.
            </p>
          </div>
          {!policy.canConfigureVlans && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 shrink-0">
              <Lock className="w-3.5 h-3.5" />
              Read-only ({policy.label})
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70">
            <div className="text-xs font-semibold text-slate-900">
              1. Dedicated MikroTik NAS Router(s)
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Terminates PPPoE, IPoE/DHCP, or Hotspot from OLTs, authenticates with RADIUS + CoA (port 3799), assigns <span className="font-mono">100.64.x.x</span> IPs, and runs <strong>zero NAT rules</strong>.
            </p>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70">
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <ArrowRight className="w-3.5 h-3.5 text-red-700 shrink-0" />
              2. Routed Transit Link (OSPF / BGP / Static)
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Each NAS router forwards subscriber traffic over a dedicated <span className="font-mono">/30</span> transit link to its assigned NAT router, which holds return routes back to every NAS pool.
            </p>
          </div>

          <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70">
            <div className="text-xs font-semibold text-slate-900">
              3. Dedicated MikroTik NAT / CGNAT Router(s)
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Performs Deterministic CGNAT port-block NAT, Dynamic SRC-NAT Pool, 1:1 Netmap, or Multi-WAN PCC load balancing across multiple NAS routers simultaneously.
            </p>
          </div>
        </div>
      </section>

      {/* Mode Switcher Tabs: NAS Routers vs NAT Routers */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setWorkspaceTab('nas')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              workspaceTab === 'nas'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Different MikroTik NAS Routers ({nasNodes.length})
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab('nat')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              workspaceTab === 'nat'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Different MikroTik NAT Routers ({natNodes.length})
          </button>
        </div>

        <div className="text-xs text-slate-500">
          Click any router row below to inspect, download (<span className="font-mono">.rsc</span>), or push its exact RouterOS script.
        </div>
      </div>

      {/* Main Split Grid: Left = Router Directory & Add Form, Right = Live RouterOS .rsc Script */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Table + Add Form */}
        <div className="xl:col-span-7 space-y-6">
          {workspaceTab === 'nas' ? (
            <>
              {/* NAS Routers Table */}
              <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Configured MikroTik NAS Routers (Select to Generate Script)
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">NAS Router</th>
                        <th className="py-3 px-4">Mode & VLAN</th>
                        <th className="py-3 px-4">Subscriber Pool</th>
                        <th className="py-3 px-4">Assigned NAT Router</th>
                        <th className="py-3 px-4">Routing</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {nasNodes.map((nas) => {
                        const isSelected = selectedNas?.id === nas.id;
                        return (
                          <tr
                            key={nas.id}
                            onClick={() => setSelectedNasId(nas.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-red-50/60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-slate-900">
                                {nas.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                Lo0 {nas.loopbackIp} · {nas.enabled ? 'Active' : 'Disabled'}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              <div>{NAS_SERVICE_LABELS[nas.serviceMode]}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                VLAN {nas.subscriberVlan} · {nas.defaultRateLimit}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                              <div>{nas.subscriberPoolCidr}</div>
                              <div className="text-[11px] text-slate-500">
                                Transit {nas.transitLocalIp}
                              </div>
                            </td>
                            <td
                              className="py-3 px-4"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <select
                                disabled={!policy.canConfigureVlans}
                                value={nas.targetNatId}
                                onChange={(e) =>
                                  handleReassignNasTarget(nas.id, e.target.value)
                                }
                                className="px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white disabled:bg-slate-50"
                              >
                                {natNodes.map((nat) => (
                                  <option key={nat.id} value={nat.id}>
                                    {nat.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3 px-4 font-mono uppercase text-slate-700">
                              {nas.routingMode}
                            </td>
                            <td
                              className="py-3 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!policy.canConfigureVlans}
                                  onClick={() => handleToggleNas(nas.id)}
                                  title={nas.enabled ? 'Disable NAS' : 'Enable NAS'}
                                  className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!policy.canConfigureVlans}
                                  onClick={() => handleDeleteNas(nas.id)}
                                  title="Delete NAS router"
                                  className="p-1.5 text-red-700 hover:text-red-900 border border-slate-200 rounded hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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

              {/* Add Another Different MikroTik NAS Router */}
              <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Add Another Separate MikroTik NAS Router
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create a dedicated PPPoE, IPoE/DHCP, or Hotspot NAS router and route its subscriber subnet to any NAT router
                  </p>
                </div>

                <form onSubmit={handleAddNas} className="p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        NAS Router Name
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasName}
                        onChange={(e) => setNewNasName(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md disabled:bg-slate-50"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Subscriber Service Mode
                      </label>
                      <select
                        disabled={!policy.canConfigureVlans}
                        value={newNasMode}
                        onChange={(e) =>
                          setNewNasMode(
                            e.target.value as MikroTikNasNode['serviceMode']
                          )
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        <option value="pppoe">PPPoE Server (RADIUS)</option>
                        <option value="ipoe-dhcp">IPoE / DHCP Server (RADIUS)</option>
                        <option value="hotspot">Hotspot Gateway (RADIUS)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Assign to Separate NAT Box
                      </label>
                      <select
                        disabled={!policy.canConfigureVlans}
                        value={newNasTargetNat}
                        onChange={(e) => setNewNasTargetNat(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        {natNodes.map((nat) => (
                          <option key={nat.id} value={nat.id}>
                            {nat.name} ({NAT_ENGINE_LABELS[nat.natEngine]})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Subscriber VLAN
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={4094}
                        disabled={!policy.canConfigureVlans}
                        value={newNasVlan}
                        onChange={(e) => setNewNasVlan(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Subscriber Pool CIDR
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasPool}
                        onChange={(e) => setNewNasPool(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Pool Gateway IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasGateway}
                        onChange={(e) => setNewNasGateway(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Default Speed (Up/Down)
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasRateLimit}
                        onChange={(e) => setNewNasRateLimit(e.target.value)}
                        placeholder="150M/150M"
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        NAS Loopback IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasLoopback}
                        onChange={(e) => setNewNasLoopback(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        RADIUS Server IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasRadius}
                        onChange={(e) => setNewNasRadius(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Transit Local IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNasTransitLocal}
                        onChange={(e) => setNewNasTransitLocal(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        NAT Peer IP & Routing
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          disabled={!policy.canConfigureVlans}
                          value={newNasTransitPeer}
                          onChange={(e) => setNewNasTransitPeer(e.target.value)}
                          className="w-full px-2 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                        />
                        <select
                          disabled={!policy.canConfigureVlans}
                          value={newNasRouting}
                          onChange={(e) =>
                            setNewNasRouting(
                              e.target.value as MikroTikNasNode['routingMode']
                            )
                          }
                          className="px-2 py-2 text-xs border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                        >
                          <option value="ospf">OSPF</option>
                          <option value="static">Static</option>
                          <option value="bgp">BGP</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {nasError && (
                    <p className="text-xs font-medium text-red-700">{nasError}</p>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex justify-end">
                    <button
                      type="submit"
                      disabled={!policy.canConfigureVlans}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Separate NAS Router
                    </button>
                  </div>
                </form>
              </section>
            </>
          ) : (
            <>
              {/* Dedicated NAT Routers Table */}
              <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Configured MikroTik NAT Routers (Select to Generate Script)
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">NAT Router</th>
                        <th className="py-3 px-4">NAT Engine</th>
                        <th className="py-3 px-4">Public Pool & WAN</th>
                        <th className="py-3 px-4">Linked NAS Routers</th>
                        <th className="py-3 px-4">Routing</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {natNodes.map((nat) => {
                        const isSelected = selectedNat?.id === nat.id;
                        const linked = nasNodes.filter(
                          (n) => n.targetNatId === nat.id
                        );
                        return (
                          <tr
                            key={nat.id}
                            onClick={() => setSelectedNatId(nat.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-red-50/60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="font-mono font-semibold text-slate-900">
                                {nat.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {nat.transitLocalIp} · {nat.enabled ? 'Active' : 'Disabled'}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              <div>{NAT_ENGINE_LABELS[nat.natEngine]}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {nat.natEngine === 'deterministic-cgnat'
                                  ? `${nat.portsPerSubscriber} ports/sub`
                                  : nat.syslogEnabled
                                    ? 'Syslog On'
                                    : 'Standard'}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                              <div>{nat.publicPoolCidr}</div>
                              <div className="text-[11px] text-slate-500">
                                WAN: {nat.wanInterface} ({nat.wanGateway})
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-700">
                              {linked.length === 0 ? (
                                <span className="text-slate-400">No NAS linked</span>
                              ) : (
                                <span>
                                  {linked.length} NAS ({linked.map((l) => l.name).join(', ')})
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono uppercase text-slate-700">
                              {nat.routingMode}
                            </td>
                            <td
                              className="py-3 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={!policy.canConfigureVlans}
                                  onClick={() => handleToggleNat(nat.id)}
                                  title={nat.enabled ? 'Disable NAT router' : 'Enable NAT router'}
                                  className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!policy.canConfigureVlans || natNodes.length <= 1}
                                  onClick={() => handleDeleteNat(nat.id)}
                                  title="Delete NAT router"
                                  className="p-1.5 text-red-700 hover:text-red-900 border border-slate-200 rounded hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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

              {/* Add Another Different MikroTik NAT Router */}
              <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Add Another Dedicated MikroTik NAT Router
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Build a separate CGNAT, SRC-NAT Pool, 1:1 Netmap, or Multi-WAN PCC NAT router for specific NAS zones
                  </p>
                </div>

                <form onSubmit={handleAddNat} className="p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        NAT Router Name
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatName}
                        onChange={(e) => setNewNatName(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md disabled:bg-slate-50"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        NAT Engine Mode
                      </label>
                      <select
                        disabled={!policy.canConfigureVlans}
                        value={newNatEngine}
                        onChange={(e) =>
                          setNewNatEngine(
                            e.target.value as MikroTikNatNode['natEngine']
                          )
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        <option value="deterministic-cgnat">
                          Deterministic CGNAT (Port Blocks)
                        </option>
                        <option value="src-nat-pool">Dynamic SRC-NAT Pool</option>
                        <option value="netmap-1to1">1:1 Netmap (Business Static)</option>
                        <option value="multi-wan-pcc">Multi-WAN PCC Load Balance</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Routing to NAS Routers
                      </label>
                      <select
                        disabled={!policy.canConfigureVlans}
                        value={newNatRouting}
                        onChange={(e) =>
                          setNewNatRouting(
                            e.target.value as MikroTikNatNode['routingMode']
                          )
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        <option value="ospf">OSPF Area 0 (Auto-Discover NAS)</option>
                        <option value="static">Static Return Routes</option>
                        <option value="bgp">eBGP Peering (AS 65100)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Public NAT Pool CIDR
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatPublicPool}
                        onChange={(e) => setNewNatPublicPool(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        WAN Uplink Interface
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatWanIf}
                        onChange={(e) => setNewNatWanIf(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        WAN Upstream Gateway IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatWanGw}
                        onChange={(e) => setNewNatWanGw(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  {newNatEngine === 'multi-wan-pcc' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Secondary WAN Interface (WAN2)
                        </label>
                        <input
                          type="text"
                          disabled={!policy.canConfigureVlans}
                          value={newNatWan2If}
                          onChange={(e) => setNewNatWan2If(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Secondary WAN Gateway IP
                        </label>
                        <input
                          type="text"
                          disabled={!policy.canConfigureVlans}
                          value={newNatWan2Gw}
                          onChange={(e) => setNewNatWan2Gw(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Transit Interface (to NAS)
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatTransitIf}
                        onChange={(e) => setNewNatTransitIf(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Transit Local IP
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canConfigureVlans}
                        value={newNatTransitIp}
                        onChange={(e) => setNewNatTransitIp(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        CGNAT Ports / Subscriber
                      </label>
                      <select
                        disabled={!policy.canConfigureVlans}
                        value={newNatPorts}
                        onChange={(e) => setNewNatPorts(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        <option value="512">512 ports/sub</option>
                        <option value="1024">1024 ports/sub</option>
                        <option value="2048">2048 ports/sub</option>
                        <option value="4096">4096 ports/sub</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!policy.canConfigureVlans}
                        checked={newNatSyslog}
                        onChange={(e) => setNewNatSyslog(e.target.checked)}
                        className="rounded border-slate-300 text-red-700"
                      />
                      Enable CGNAT Syslog Logging
                    </label>
                    {newNatSyslog && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-600">Syslog IP:</span>
                        <input
                          type="text"
                          disabled={!policy.canConfigureVlans}
                          value={newNatSyslogIp}
                          onChange={(e) => setNewNatSyslogIp(e.target.value)}
                          className="w-36 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                        />
                      </div>
                    )}
                  </div>

                  {natError && (
                    <p className="text-xs font-medium text-red-700">{natError}</p>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex justify-end">
                    <button
                      type="submit"
                      disabled={!policy.canConfigureVlans}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Separate NAT Router
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}
        </div>

        {/* Right Column: Dedicated Live RouterOS .rsc Script for Selected NAS or NAT Router */}
        <section className="xl:col-span-5 border border-slate-200 bg-white rounded-lg overflow-hidden sticky top-20">
          <div className="px-5 py-4 border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 truncate">
                  {workspaceTab === 'nas' ? 'NAS Router Script' : 'NAT Router Script'} —{' '}
                  <span className="font-mono">{activeScriptTitle}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {workspaceTab === 'nas'
                    ? `Dedicated Subscriber NAS (No NAT) → routed to ${selectedNasLinkedNat?.name ?? 'Separate NAT Box'}`
                    : `Dedicated NAT Router translating ${selectedNatAssignedNas.length} assigned NAS router(s)`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  void handleCopyScript(activeScriptTitle, activeScriptLines)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                {copiedId === activeScriptTitle ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === activeScriptTitle ? 'Copied' : 'Copy .rsc'}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadRsc(activeScriptTitle, activeScriptLines)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download .rsc
              </button>

              <button
                type="button"
                disabled={!policy.canConfigureVlans}
                onClick={() =>
                  onPushScriptToDevice(
                    `${activeScriptTitle} (${workspaceTab.toUpperCase()})`,
                    activeScriptLines
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Push to {activeDevice.hostname}
              </button>
            </div>
          </div>

          <div className="p-5 space-y-3">
            <div className="bg-slate-950 border border-slate-800 rounded-md p-4 overflow-x-auto max-h-[520px] overflow-y-auto">
              <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre">
                {activeScriptLines.join('\n')}
              </pre>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Import on each MikroTik router via WinBox <strong>Files</strong> → upload <span className="font-mono">{activeScriptTitle.toLowerCase()}.rsc</span> → New Terminal →{' '}
              <span className="font-mono text-slate-700">
                /import {activeScriptTitle.toLowerCase()}.rsc
              </span>
              . Replace <span className="font-mono">&lt;YOUR_RADIUS_SECRET&gt;</span> with your live RADIUS secret on the NAS router.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
