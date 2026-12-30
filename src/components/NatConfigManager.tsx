import { useState } from 'react';
import {
  Check,
  Copy,
  Lock,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import {
  CliDialect,
  NatRuleRecord,
  NetworkDevice,
} from '../types/network';
import { RolePolicy } from '../types/rbac';
import {
  buildNatRuleCreateCli,
  buildNatRuleCreateCliForDialect,
  buildNatRuleDeleteCli,
} from '../utils/cliEngine';

interface NatConfigManagerProps {
  device: NetworkDevice;
  policy: RolePolicy;
  onAddNatRule: (rule: NatRuleRecord, cliCommands: string[]) => void;
  onToggleNatRule: (ruleId: string, cliCommands: string[]) => void;
  onDeleteNatRule: (rule: NatRuleRecord, cliCommands: string[]) => void;
}

const NAT_PRESETS = [
  {
    label: 'ISP CGNAT (NAT444 Pool)',
    name: 'CGNAT-SUBSCRIBER-POOL',
    natType: 'cgnat' as const,
    sourceCidr: '100.64.0.0/16',
    translatedPool: '203.0.113.32/28',
    portsPerSubscriber: 1024,
    loggingEnabled: true,
  },
  {
    label: 'Office / LAN PAT (Masquerade)',
    name: 'LAN-INTERNET-PAT',
    natType: 'pat-masquerade' as const,
    sourceCidr: '192.168.10.0/24',
    translatedPool: '198.51.100.10/32',
    portsPerSubscriber: 1024,
    loggingEnabled: false,
  },
  {
    label: 'Static 1:1 Public IP',
    name: 'STATIC-CORP-SERVER',
    natType: 'static-1to1' as const,
    sourceCidr: '10.20.30.15/32',
    translatedPool: '203.0.113.50/32',
    portsPerSubscriber: 1024,
    loggingEnabled: false,
  },
  {
    label: 'Port Forward (HTTPS 443)',
    name: 'DNAT-WEB-PORTAL-443',
    natType: 'dnat-port-forward' as const,
    sourceCidr: '192.168.10.25/32',
    translatedPool: '203.0.113.51/32',
    portsPerSubscriber: 1024,
    externalPort: 443,
    internalPort: 443,
    protocol: 'tcp' as const,
    loggingEnabled: false,
  },
];

const BRAND_COMPARE_LIST: { dialect: CliDialect; label: string }[] = [
  { dialect: 'juniper-junos', label: 'Juniper Junos' },
  { dialect: 'huawei-vrp', label: 'Huawei VRP' },
  { dialect: 'cisco-ios', label: 'Cisco / Arista / ZTE / Omada' },
  { dialect: 'mikrotik-ros', label: 'MikroTik RouterOS' },
  { dialect: 'nokia-sros', label: 'Nokia SR OS' },
];

function defaultNatInterfaces(dialect: CliDialect): { inside: string; outside: string } {
  switch (dialect) {
    case 'juniper-junos':
      return { inside: 'ms-0/2/0', outside: 'et-0/0/0' };
    case 'huawei-vrp':
    case 'huawei-olt':
      return { inside: 'Vlanif100', outside: 'XGigabitEthernet0/0/1' };
    case 'mikrotik-ros':
      return { inside: 'sfp-sfpplus1', outside: 'sfp-sfpplus2' };
    case 'nokia-sros':
      return { inside: '1/1/1', outside: '1/1/2' };
    default:
      return { inside: 'GigabitEthernet0/0/1', outside: 'TenGigabitEthernet0/0/0' };
  }
}

const NAT_TYPE_LABELS: Record<NatRuleRecord['natType'], string> = {
  cgnat: 'CGNAT (NAT444)',
  'pat-masquerade': 'PAT / Masquerade',
  'static-1to1': 'Static 1:1 NAT',
  'dnat-port-forward': 'Port Forward (DNAT)',
};

export function NatConfigManager({
  device,
  policy,
  onAddNatRule,
  onToggleNatRule,
  onDeleteNatRule,
}: NatConfigManagerProps) {
  const rules = device.natRules ?? [];
  const defaults = defaultNatInterfaces(device.cliDialect);

  const [name, setName] = useState('CGNAT-FTTH-POOL2');
  const [natType, setNatType] = useState<NatRuleRecord['natType']>('cgnat');
  const [sourceCidr, setSourceCidr] = useState('100.64.64.0/18');
  const [translatedPool, setTranslatedPool] = useState('203.0.113.64/28');
  const [insideInterface, setInsideInterface] = useState(defaults.inside);
  const [outsideInterface, setOutsideInterface] = useState(defaults.outside);
  const [portsPerSubscriber, setPortsPerSubscriber] = useState('1024');
  const [protocol, setProtocol] = useState<'any' | 'tcp' | 'udp'>('tcp');
  const [externalPort, setExternalPort] = useState('443');
  const [internalPort, setInternalPort] = useState('443');
  const [loggingEnabled, setLoggingEnabled] = useState(true);
  const [previewDialect, setPreviewDialect] = useState<CliDialect>(device.cliDialect);
  const [copiedCli, setCopiedCli] = useState(false);
  const [error, setError] = useState('');

  const cgnatCount = rules.filter((r) => r.natType === 'cgnat').length;
  const staticDnatCount = rules.filter(
    (r) => r.natType === 'static-1to1' || r.natType === 'dnat-port-forward'
  ).length;
  const activeCount = rules.filter((r) => r.enabled).length;

  const draftRule: NatRuleRecord = {
    id: 'preview',
    name: name.trim().toUpperCase() || 'NAT_RULE',
    natType,
    sourceCidr: sourceCidr.trim() || '100.64.0.0/16',
    translatedPool: translatedPool.trim() || '203.0.113.16/28',
    insideInterface: insideInterface.trim() || defaults.inside,
    outsideInterface: outsideInterface.trim() || defaults.outside,
    portsPerSubscriber: natType === 'cgnat' ? Number(portsPerSubscriber) || 1024 : undefined,
    protocol: natType === 'dnat-port-forward' ? protocol : 'any',
    externalPort: natType === 'dnat-port-forward' ? Number(externalPort) || 80 : undefined,
    internalPort: natType === 'dnat-port-forward' ? Number(internalPort) || 80 : undefined,
    loggingEnabled,
    enabled: true,
  };

  const previewCommands = buildNatRuleCreateCliForDialect(previewDialect, draftRule);

  function applyPreset(preset: (typeof NAT_PRESETS)[number]) {
    setName(preset.name);
    setNatType(preset.natType);
    setSourceCidr(preset.sourceCidr);
    setTranslatedPool(preset.translatedPool);
    setPortsPerSubscriber(String(preset.portsPerSubscriber));
    setLoggingEnabled(preset.loggingEnabled);
    if (preset.externalPort) setExternalPort(String(preset.externalPort));
    if (preset.internalPort) setInternalPort(String(preset.internalPort));
    if (preset.protocol) setProtocol(preset.protocol);
    setError('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canConfigureVlans) return;
    const cleanName = name.trim().toUpperCase();
    if (cleanName.length < 3) {
      setError('Enter a NAT rule name of at least 3 characters.');
      return;
    }
    if (!sourceCidr.trim() || !translatedPool.trim()) {
      setError('Both Private Source IP/CIDR and Public Translated Pool are required.');
      return;
    }
    if (rules.some((r) => r.name === cleanName)) {
      setError(`NAT rule "${cleanName}" already exists on ${device.hostname}.`);
      return;
    }

    setError('');
    const newRule: NatRuleRecord = {
      ...draftRule,
      id: `nat-${Date.now()}`,
      name: cleanName,
    };
    const cmds = buildNatRuleCreateCli(device, newRule);
    onAddNatRule(newRule, cmds);
    setName(`${cleanName}-${rules.length + 2}`);
  }

  async function handleCopyCli() {
    try {
      await navigator.clipboard.writeText(previewCommands.join('\n'));
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  }

  return (
    <div className="space-y-8">
      {/* Flat 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Active NAT Rules</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {activeCount}/{rules.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Translating</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Source, CGNAT, Static & DNAT</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Carrier-Grade NAT444</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {cgnatCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">RFC 6598 100.64.0.0/10 pools</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Static & Port Forward</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {staticDnatCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">Dedicated public IP / DNAT rules</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Multi-Brand Engine</div>
          <div className="mt-1.5 text-base font-semibold text-slate-900 truncate">
            {device.vendor}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {device.cliDialect}
          </div>
        </div>
      </div>

      {/* NAT Rule Builder + Live All-Brand CLI Syntax Compiler */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                NAT & CGNAT Configuration (All Supported Brands)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure Carrier-Grade NAT444, Office PAT/Masquerade, Static 1:1 NAT, or Port Forwarding for Juniper, Huawei, Cisco, MikroTik, Nokia, ZTE, Arista, Omada, and Ubiquiti
              </p>
            </div>
            {!policy.canConfigureVlans && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 shrink-0">
                <Lock className="w-3.5 h-3.5" />
                Read-only ({policy.label})
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Quick NAT Templates */}
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Quick NAT Presets
              </div>
              <div className="flex flex-wrap gap-2">
                {NAT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={!policy.canConfigureVlans}
                    onClick={() => applyPreset(preset)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* NAT Mode Segmented Selector */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                NAT Translation Mode
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
                {(Object.keys(NAT_TYPE_LABELS) as NatRuleRecord['natType'][]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={!policy.canConfigureVlans}
                    onClick={() => setNatType(mode)}
                    className={`py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      natType === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {NAT_TYPE_LABELS[mode]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  NAT Rule / Pool Name
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {natType === 'dnat-port-forward'
                    ? 'Internal Private Server IP'
                    : 'Private / Subscriber Subnet'}
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={sourceCidr}
                  onChange={(e) => setSourceCidr(e.target.value)}
                  placeholder="100.64.0.0/16"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Public IP / NAT Pool CIDR
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={translatedPool}
                  onChange={(e) => setTranslatedPool(e.target.value)}
                  placeholder="203.0.113.16/28"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Inside / Service Interface (LAN or MS-MIC)
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={insideInterface}
                  onChange={(e) => setInsideInterface(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Outside / WAN Uplink Interface
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={outsideInterface}
                  onChange={(e) => setOutsideInterface(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            </div>

            {/* Mode-Specific Controls */}
            {natType === 'cgnat' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Port Block Size (Ports per Subscriber)
                  </label>
                  <select
                    disabled={!policy.canConfigureVlans}
                    value={portsPerSubscriber}
                    onChange={(e) => setPortsPerSubscriber(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                  >
                    <option value="512">512 ports / subscriber (High density 1:120)</option>
                    <option value="1024">1024 ports / subscriber (Recommended 1:64)</option>
                    <option value="2048">2048 ports / subscriber (Gaming / Heavy 1:32)</option>
                    <option value="4096">4096 ports / subscriber (Business 1:16)</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-4 sm:pt-5">
                  <input
                    type="checkbox"
                    disabled={!policy.canConfigureVlans}
                    checked={loggingEnabled}
                    onChange={(e) => setLoggingEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-red-700"
                  />
                  Enable CGNAT Syslog Translation Logging (ISP Compliance)
                </label>
              </div>
            )}

            {natType === 'dnat-port-forward' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Protocol
                  </label>
                  <select
                    disabled={!policy.canConfigureVlans}
                    value={protocol}
                    onChange={(e) => setProtocol(e.target.value as 'any' | 'tcp' | 'udp')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                  >
                    <option value="tcp">TCP</option>
                    <option value="udp">UDP</option>
                    <option value="any">Any</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    External Public Port
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    disabled={!policy.canConfigureVlans}
                    value={externalPort}
                    onChange={(e) => setExternalPort(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Internal Server Port
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    disabled={!policy.canConfigureVlans}
                    value={internalPort}
                    onChange={(e) => setInternalPort(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
              </div>
            )}

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Compiles to <strong>{device.vendor}</strong> ({device.cliDialect})
              </span>
              <button
                type="submit"
                disabled={!policy.canConfigureVlans}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Apply NAT Rule
              </button>
            </div>
          </form>
        </section>

        {/* All-Brand NAT CLI Preview & Converter */}
        <section className="xl:col-span-5 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                All-Brand NAT CLI Output
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Preview or copy the exact NAT rule syntax for any supported brand
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCli()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
            >
              {copiedCli ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCli ? 'Copied' : 'Copy CLI'}
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {BRAND_COMPARE_LIST.map((item) => (
                <button
                  key={item.dialect}
                  type="button"
                  onClick={() => setPreviewDialect(item.dialect)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    previewDialect === item.dialect
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-md p-4 overflow-x-auto max-h-[380px] overflow-y-auto">
              <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre">
                {previewCommands.join('\n')}
              </pre>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Every brand button above translates your form settings into authentic production CLI — Juniper MX/SRX <span className="font-mono">services nat</span>, Huawei <span className="font-mono">nat instance</span>, Cisco <span className="font-mono">ip nat inside source</span>, MikroTik <span className="font-mono">/ip firewall nat</span>, or Nokia SR OS <span className="font-mono">vprn nat</span>.
            </p>
          </div>
        </section>
      </div>

      {/* Active NAT Rules Table */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Active NAT & CGNAT Rules on {device.hostname} ({rules.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All rules synchronize into the running configuration backup and CLI console
          </p>
        </div>

        {rules.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              No NAT rules configured on {device.hostname} yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Use the presets above to create a CGNAT pool, Office PAT masquerade, Static 1:1 mapping, or Port Forward.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Rule Name</th>
                  <th className="py-3 px-4">NAT Type</th>
                  <th className="py-3 px-4">Private Source</th>
                  <th className="py-3 px-4">Public Translated Pool</th>
                  <th className="py-3 px-4">Interfaces (In → Out)</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {rules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {rule.name}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {NAT_TYPE_LABELS[rule.natType]}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {rule.sourceCidr}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-900 font-medium">
                      {rule.translatedPool}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {rule.insideInterface} → {rule.outsideInterface}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-mono tabular-nums">
                      {rule.natType === 'cgnat'
                        ? `${rule.portsPerSubscriber || 1024} ports/sub${rule.loggingEnabled ? ' · Syslog' : ''}`
                        : rule.natType === 'dnat-port-forward'
                          ? `${(rule.protocol || 'tcp').toUpperCase()} :${rule.externalPort} → :${rule.internalPort}`
                          : rule.loggingEnabled
                            ? 'Syslog On'
                            : 'Standard'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          rule.enabled ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!policy.canConfigureVlans}
                          onClick={() =>
                            onToggleNatRule(rule.id, [
                              `! ${rule.enabled ? 'Disable' : 'Enable'} NAT rule ${rule.name}`,
                              ...buildNatRuleCreateCli(device, {
                                ...rule,
                                enabled: !rule.enabled,
                              }),
                            ])
                          }
                          title={rule.enabled ? 'Disable NAT rule' : 'Enable NAT rule'}
                          className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!policy.canConfigureVlans}
                          onClick={() =>
                            onDeleteNatRule(
                              rule,
                              buildNatRuleDeleteCli(device, rule)
                            )
                          }
                          title="Delete NAT rule"
                          className="p-1.5 text-red-700 hover:text-red-900 border border-slate-200 rounded hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
