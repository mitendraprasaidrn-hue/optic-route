import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  Send,
  Shield,
  Trash2,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { RolePolicy } from '../types/rbac';
import {
  CustomFirewallRule,
  DEFAULT_ENABLED_MODULES,
  detectFirewallBrandForDevice,
  FIREWALL_BRANDS,
  FirewallBrandId,
  FirewallRouterRole,
  generateIspFirewallScript,
  ISP_FIREWALL_MODULES,
  IspRuleModuleId,
} from '../utils/ispFirewallEngine';

interface IspFirewallManagerProps {
  activeDevice: NetworkDevice;
  policy: RolePolicy;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

const QUICK_BRAND_IDS: FirewallBrandId[] = [
  'mikrotik-ros7',
  'juniper-junos',
  'juniper-srx',
  'huawei-vrp',
  'huawei-usg',
  'cisco-iosxe',
  'cisco-iosxr',
  'cisco-asa',
  'fortinet-fortios',
  'paloalto-panos',
  'nokia-sros',
  'vyos-linux',
];

export function IspFirewallManager({
  activeDevice,
  policy,
  onPushScriptToDevice,
}: IspFirewallManagerProps) {
  const initialBrandId = detectFirewallBrandForDevice(activeDevice);
  const initialBrandMeta =
    FIREWALL_BRANDS.find((b) => b.id === initialBrandId) ?? FIREWALL_BRANDS[0];

  const [brand, setBrand] = useState<FirewallBrandId>(initialBrandId);
  const [routerRole, setRouterRole] = useState<FirewallRouterRole>('combined');
  const [hostname, setHostname] = useState(activeDevice.hostname || 'ISP-CORE-EDGE01');
  const [wanInterface, setWanInterface] = useState(initialBrandMeta.defaultWanIf);
  const [lanInterface, setLanInterface] = useState(initialBrandMeta.defaultLanIf);
  const [loopbackInterface, setLoopbackInterface] = useState(
    initialBrandMeta.defaultLoopbackIf
  );

  // ISP Address & Server Parameters
  const [mgmtCidr, setMgmtCidr] = useState('10.255.0.0/24');
  const [infraMgmtCidr, setInfraMgmtCidr] = useState('10.10.0.0/16');
  const [ispPublicPrefix, setIspPublicPrefix] = useState('203.0.113.0/22');
  const [cgnatPool, setCgnatPool] = useState('100.64.0.0/16');
  const [cgnatPublicPool, setCgnatPublicPool] = useState('203.0.113.32/28');
  const [bgpPeers, setBgpPeers] = useState('198.51.100.1, 198.51.100.5');
  const [ispDnsServers, setIspDnsServers] = useState('203.0.113.53, 203.0.113.54');
  const [acsServerIp, setAcsServerIp] = useState('10.10.0.50');
  const [syslogServer, setSyslogServer] = useState('10.255.0.10');
  const [synLimitRate, setSynLimitRate] = useState('1000');
  const [icmpLimitRate, setIcmpLimitRate] = useState('50');

  const [enabledModules, setEnabledModules] = useState<Record<IspRuleModuleId, boolean>>(
    DEFAULT_ENABLED_MODULES
  );

  // Custom Rule Builder State
  const [customRules, setCustomRules] = useState<CustomFirewallRule[]>([]);
  const [ruleName, setRuleName] = useState('ALLOW-RADIUS-AAA');
  const [ruleDirection, setRuleDirection] =
    useState<CustomFirewallRule['direction']>('forward-out');
  const [ruleAction, setRuleAction] = useState<CustomFirewallRule['action']>('accept');
  const [ruleProtocol, setRuleProtocol] = useState<CustomFirewallRule['protocol']>('udp');
  const [ruleSource, setRuleSource] = useState('10.10.0.0/16');
  const [ruleDest, setRuleDest] = useState('10.255.0.20/32');
  const [rulePort, setRulePort] = useState('1812');
  const [ruleComment, setRuleComment] = useState('Permit BNG/NAS RADIUS authentication');

  const [copied, setCopied] = useState(false);

  function handleSelectBrand(nextBrand: FirewallBrandId) {
    setBrand(nextBrand);
    const meta = FIREWALL_BRANDS.find((b) => b.id === nextBrand);
    if (meta) {
      setWanInterface(meta.defaultWanIf);
      setLanInterface(meta.defaultLanIf);
      setLoopbackInterface(meta.defaultLoopbackIf);
      if (meta.category === 'Core Router') {
        setRouterRole('core-router');
      } else if (meta.category === 'Firewall Router') {
        setRouterRole('firewall-router');
      }
    }
  }

  function applyRolePreset(nextRole: FirewallRouterRole) {
    setRouterRole(nextRole);
    if (nextRole === 'core-router') {
      setEnabledModules({
        copp_mgmt: true,
        bogon_martian: true,
        bcp38_urpf: true,
        ddos_flood: true,
        udp_amplification: true,
        bgp_routing_guard: true,
        infra_isolation: true,
        abuse_spam_ports: false,
        stateful_scan_bruteforce: false,
        cgnat_pppoe_guard: false,
        dns_resolver_guard: true,
        tr069_cpe_guard: true,
      });
    } else if (nextRole === 'firewall-router') {
      setEnabledModules({
        copp_mgmt: true,
        bogon_martian: true,
        bcp38_urpf: true,
        ddos_flood: true,
        udp_amplification: true,
        bgp_routing_guard: false,
        infra_isolation: true,
        abuse_spam_ports: true,
        stateful_scan_bruteforce: true,
        cgnat_pppoe_guard: true,
        dns_resolver_guard: true,
        tr069_cpe_guard: true,
      });
    } else {
      setEnabledModules({ ...DEFAULT_ENABLED_MODULES });
    }
  }

  function toggleModule(id: IspRuleModuleId) {
    setEnabledModules((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleAddCustomRule(e: React.FormEvent) {
    e.preventDefault();
    if (!ruleName.trim()) return;
    const item: CustomFirewallRule = {
      id: `fw-${Date.now()}`,
      name: ruleName.trim().toUpperCase(),
      direction: ruleDirection,
      action: ruleAction,
      protocol: ruleProtocol,
      sourceCidr: ruleSource.trim() || 'any',
      destCidr: ruleDest.trim() || 'any',
      port: rulePort.trim(),
      comment: ruleComment.trim() || 'Custom ISP rule',
    };
    setCustomRules((prev) => [...prev, item]);
    setRuleName(`CUSTOM-RULE-${customRules.length + 2}`);
  }

  function handleDeleteCustomRule(id: string) {
    setCustomRules((prev) => prev.filter((r) => r.id !== id));
  }

  const generated = useMemo(
    () =>
      generateIspFirewallScript({
        brand,
        routerRole,
        hostname: hostname.trim() || activeDevice.hostname,
        wanInterface: wanInterface.trim() || 'WAN',
        lanInterface: lanInterface.trim() || 'LAN',
        loopbackInterface: loopbackInterface.trim() || 'lo0',
        mgmtCidr: mgmtCidr.trim() || '10.255.0.0/24',
        infraMgmtCidr: infraMgmtCidr.trim() || '10.10.0.0/16',
        ispPublicPrefix: ispPublicPrefix.trim() || '203.0.113.0/22',
        cgnatPool: cgnatPool.trim() || '100.64.0.0/16',
        cgnatPublicPool: cgnatPublicPool.trim() || '203.0.113.32/28',
        bgpPeers,
        ispDnsServers,
        acsServerIp: acsServerIp.trim() || '10.10.0.50',
        syslogServer: syslogServer.trim() || '10.255.0.10',
        synLimitRate: Math.max(50, Number(synLimitRate) || 1000),
        icmpLimitRate: Math.max(5, Number(icmpLimitRate) || 50),
        enabledModules,
        customRules,
      }),
    [
      brand,
      routerRole,
      hostname,
      activeDevice.hostname,
      wanInterface,
      lanInterface,
      loopbackInterface,
      mgmtCidr,
      infraMgmtCidr,
      ispPublicPrefix,
      cgnatPool,
      cgnatPublicPool,
      bgpPeers,
      ispDnsServers,
      acsServerIp,
      syslogServer,
      synLimitRate,
      icmpLimitRate,
      enabledModules,
      customRules,
    ]
  );

  const activeModuleCount = Object.values(enabledModules).filter(Boolean).length;
  const currentBrandMeta =
    FIREWALL_BRANDS.find((b) => b.id === brand) ?? FIREWALL_BRANDS[0];

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(generated.lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  }

  function handleDownloadScript() {
    const blob = new Blob([generated.lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generated.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePushToCli() {
    if (!policy.canConfigureVlans) return;
    onPushScriptToDevice(
      `ISP Firewall Policy (${generated.brandName})`,
      generated.lines
    );
  }

  return (
    <div className="space-y-8">
      {/* Flat 4-Column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Active ISP Rule Modules</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {activeModuleCount}/{ISP_FIREWALL_MODULES.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Enabled</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            CoPP · Bogons · BCP38 · DDoS · Abuse
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Supported Platforms</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {FIREWALL_BRANDS.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Core Routers &amp; Dedicated Firewalls
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Compiled CLI Rules</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {generated.ruleCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Including {customRules.length} custom rule{customRules.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Selected Platform</div>
          <div className="mt-1.5 text-base font-semibold text-slate-900 truncate">
            {currentBrandMeta.name}
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {currentBrandMeta.category}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Builder on Left, Live Multi-Brand Script on Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          {/* Section 1: Router Role & Brand Selector */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-base font-semibold text-slate-900">
                  ISP Firewall Policy Generator — Core Router &amp; Firewall Router
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose your target router role and hardware OS to compile production-ready ISP hardening scripts.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'core-router', label: 'Core Router' },
                    { id: 'firewall-router', label: 'Firewall Router' },
                    { id: 'combined', label: 'Combined' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => applyRolePreset(item.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      routerRole === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Full Brand Dropdown + Quick Switcher */}
              <div className="space-y-2.5">
                <label
                  htmlFor="fw-brand-select"
                  className="block text-xs font-medium text-slate-700"
                >
                  Target Router / Firewall Brand &amp; OS (16 Platforms Supported)
                </label>
                <select
                  id="fw-brand-select"
                  value={brand}
                  onChange={(e) => handleSelectBrand(e.target.value as FirewallBrandId)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700"
                >
                  {FIREWALL_BRANDS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.category}) — {b.modelsHint}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {QUICK_BRAND_IDS.map((id) => {
                    const b = FIREWALL_BRANDS.find((x) => x.id === id);
                    if (!b) return null;
                    const active = brand === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectBrand(id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {b.name.split(' (')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ISP Interface & Prefix Parameters */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="text-xs font-semibold text-slate-900">
                  ISP Network Interfaces, Prefixes &amp; Flood Thresholds
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Router Hostname
                    </label>
                    <input
                      type="text"
                      value={hostname}
                      onChange={(e) => setHostname(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      WAN / Transit Interface
                    </label>
                    <input
                      type="text"
                      value={wanInterface}
                      onChange={(e) => setWanInterface(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      LAN / Subscriber Interface
                    </label>
                    <input
                      type="text"
                      value={lanInterface}
                      onChange={(e) => setLanInterface(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Trusted NOC Management CIDR
                    </label>
                    <input
                      type="text"
                      value={mgmtCidr}
                      onChange={(e) => setMgmtCidr(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      OLT / Switch / Core Infra CIDR
                    </label>
                    <input
                      type="text"
                      value={infraMgmtCidr}
                      onChange={(e) => setInfraMgmtCidr(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      ISP Public IP Block (BCP38)
                    </label>
                    <input
                      type="text"
                      value={ispPublicPrefix}
                      onChange={(e) => setIspPublicPrefix(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Subscriber CGNAT Pool (RFC 6598)
                    </label>
                    <input
                      type="text"
                      value={cgnatPool}
                      onChange={(e) => setCgnatPool(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      CGNAT Outside Public Pool
                    </label>
                    <input
                      type="text"
                      value={cgnatPublicPool}
                      onChange={(e) => setCgnatPublicPool(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Upstream eBGP Peer IPs
                    </label>
                    <input
                      type="text"
                      value={bgpPeers}
                      onChange={(e) => setBgpPeers(e.target.value)}
                      placeholder="198.51.100.1, 198.51.100.5"
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      ISP DNS Resolver IPs
                    </label>
                    <input
                      type="text"
                      value={ispDnsServers}
                      onChange={(e) => setIspDnsServers(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      TR-069 ACS Server IP
                    </label>
                    <input
                      type="text"
                      value={acsServerIp}
                      onChange={(e) => setAcsServerIp(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Syslog Server · SYN / ICMP Limit
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={syslogServer}
                        onChange={(e) => setSyslogServer(e.target.value)}
                        title="Syslog Server IP"
                        className="col-span-1 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                      <input
                        type="number"
                        value={synLimitRate}
                        onChange={(e) => setSynLimitRate(e.target.value)}
                        title="SYN Flood Rate (pps)"
                        className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                      <input
                        type="number"
                        value={icmpLimitRate}
                        onChange={(e) => setIcmpLimitRate(e.target.value)}
                        title="ICMP Rate (pps)"
                        className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: 12 Essential ISP Firewall Security Rule Modules */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Essential ISP Firewall Rules ({activeModuleCount} of {ISP_FIREWALL_MODULES.length} Enabled)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Toggle individual carrier security controls. All enabled modules compile live into your chosen brand syntax.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setEnabledModules({ ...DEFAULT_ENABLED_MODULES })}
                  className="font-medium text-red-700 hover:text-red-900 whitespace-nowrap cursor-pointer"
                >
                  Enable All 12
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEnabledModules(
                      Object.fromEntries(
                        ISP_FIREWALL_MODULES.map((mod) => [mod.id, false])
                      ) as Record<IspRuleModuleId, boolean>
                    )
                  }
                  className="font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {ISP_FIREWALL_MODULES.map((mod, idx) => {
                const checked = enabledModules[mod.id];
                return (
                  <label
                    key={mod.id}
                    className={`flex items-start gap-3.5 px-6 py-3.5 cursor-pointer transition-colors ${
                      checked ? 'bg-white hover:bg-slate-50/70' : 'bg-slate-50/60 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleModule(mod.id)}
                      className="mt-1 w-4 h-4 accent-red-700 rounded cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {String(idx + 1).padStart(2, '0')}. {mod.title}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {mod.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{mod.summary}</p>
                      <div className="text-[11px] font-mono text-slate-500">
                        {mod.portsOrVectors}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Section 3: Custom ISP Allow / Drop Rules */}
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Add Custom ISP Firewall Rules
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Append custom permit, drop, or log+drop rules (e.g., RADIUS, Billing, Peering, or specific abused IPs) into the generated script.
              </p>
            </div>

            <form onSubmit={handleAddCustomRule} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Rule Name
                  </label>
                  <input
                    type="text"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Chain / Direction
                  </label>
                  <select
                    value={ruleDirection}
                    onChange={(e) =>
                      setRuleDirection(e.target.value as CustomFirewallRule['direction'])
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="input">Control Plane (Input)</option>
                    <option value="forward-in">WAN Transit In</option>
                    <option value="forward-out">Subscriber Out</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Action
                  </label>
                  <select
                    value={ruleAction}
                    onChange={(e) =>
                      setRuleAction(e.target.value as CustomFirewallRule['action'])
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="accept">Accept / Permit</option>
                    <option value="drop">Drop / Deny</option>
                    <option value="log-drop">Log + Drop</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Protocol
                  </label>
                  <select
                    value={ruleProtocol}
                    onChange={(e) =>
                      setRuleProtocol(e.target.value as CustomFirewallRule['protocol'])
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="any">Any IP</option>
                    <option value="tcp">TCP</option>
                    <option value="udp">UDP</option>
                    <option value="icmp">ICMP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Source IP / CIDR
                  </label>
                  <input
                    type="text"
                    value={ruleSource}
                    onChange={(e) => setRuleSource(e.target.value)}
                    placeholder="any or 10.10.0.0/16"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Destination IP / CIDR
                  </label>
                  <input
                    type="text"
                    value={ruleDest}
                    onChange={(e) => setRuleDest(e.target.value)}
                    placeholder="any or 10.255.0.20/32"
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Destination Port
                  </label>
                  <input
                    type="text"
                    value={rulePort}
                    onChange={(e) => setRulePort(e.target.value)}
                    placeholder="1812 or 443"
                    disabled={ruleProtocol === 'any' || ruleProtocol === 'icmp'}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md disabled:bg-slate-100"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Rule
                  </button>
                </div>
              </div>

              {customRules.length > 0 && (
                <div className="pt-3 border-t border-slate-200 divide-y divide-slate-100">
                  {customRules.map((r) => (
                    <div
                      key={r.id}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-900">
                          {r.name}
                        </span>{' '}
                        <span className="text-slate-500 font-mono">
                          · {r.action.toUpperCase()} · {r.protocol.toUpperCase()} · {r.sourceCidr} &rarr;{' '}
                          {r.destCidr}
                          {r.port ? `:${r.port}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRule(r.id)}
                        className="p-1 text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                        aria-label={`Delete custom rule ${r.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </section>
        </div>

        {/* Right Column: Live Compiled ISP Firewall Script */}
        <section className="xl:col-span-5 xl:sticky xl:top-20 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Shield className="w-4 h-4 text-red-700 shrink-0" />
                <span className="truncate">{generated.brandName} Script</span>
              </div>
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                {generated.roleLabel}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadScript}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>

          <div className="bg-slate-950 text-slate-100 p-4 max-h-[540px] overflow-auto console-scroll">
            <pre className="font-mono text-[11px] leading-relaxed whitespace-pre">
              {generated.lines.join('\n')}
            </pre>
          </div>

          <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
            {generated.notes.length > 0 && (
              <div className="space-y-1 text-[11px] text-slate-600 leading-relaxed">
                {generated.notes.map((n, idx) => (
                  <p key={idx}>{n}</p>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handlePushToCli}
              disabled={!policy.canConfigureVlans}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
            >
              {policy.canConfigureVlans ? (
                <Send className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              Push Script to {activeDevice.hostname} CLI Log
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
