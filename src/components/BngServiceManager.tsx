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
  BngServiceProfile,
  CliDialect,
  NetworkDevice,
} from '../types/network';
import { RolePolicy } from '../types/rbac';
import {
  buildBngServiceCreateCli,
  buildBngServiceCreateCliForDialect,
  buildBngServiceDeleteCli,
} from '../utils/cliEngine';

interface BngServiceManagerProps {
  device: NetworkDevice;
  policy: RolePolicy;
  onAddBngService: (service: BngServiceProfile, cliCommands: string[]) => void;
  onToggleBngService: (serviceId: string, cliCommands: string[]) => void;
  onDeleteBngService: (service: BngServiceProfile, cliCommands: string[]) => void;
}

const BNG_PRESETS = [
  {
    label: 'Juniper / ISP FTTH PPPoE (100M)',
    name: 'PPPOE-FTTH-100M',
    accessType: 'pppoe' as const,
    vlanMode: 'qinq-dual' as const,
    sVlan: 100,
    cVlanRange: '100-500',
    ipPoolName: 'POOL_FTTH_100M',
    ipPoolCidr: '100.64.20.0/22',
    gatewayIp: '100.64.20.1',
    downMbps: 100,
    upMbps: 100,
  },
  {
    label: 'IPoE / DHCP Fiber Broadband (500M)',
    name: 'IPOE-DHCP-500M',
    accessType: 'ipoe-dhcp' as const,
    vlanMode: 'single-tag' as const,
    sVlan: 200,
    cVlanRange: 'any',
    ipPoolName: 'POOL_IPOE_500M',
    ipPoolCidr: '100.64.60.0/23',
    gatewayIp: '100.64.60.1',
    downMbps: 500,
    upMbps: 250,
  },
  {
    label: 'Enterprise Dedicated 1G (IPoE)',
    name: 'CORP-DIA-1G',
    accessType: 'ipoe-dhcp' as const,
    vlanMode: 'single-tag' as const,
    sVlan: 300,
    cVlanRange: 'any',
    ipPoolName: 'POOL_CORP_DIA',
    ipPoolCidr: '198.51.100.0/26',
    gatewayIp: '198.51.100.1',
    downMbps: 1000,
    upMbps: 1000,
  },
];

const COMPARE_DIALECTS: { dialect: CliDialect; label: string }[] = [
  { dialect: 'juniper-junos', label: 'Juniper Junos' },
  { dialect: 'huawei-vrp', label: 'Huawei VRP (NE40E/ME60)' },
  { dialect: 'cisco-ios', label: 'Cisco IOS-XE / ASR' },
  { dialect: 'mikrotik-ros', label: 'MikroTik RouterOS' },
  { dialect: 'nokia-sros', label: 'Nokia SR OS (7750)' },
];

function defaultAccessInterface(dialect: CliDialect): string {
  switch (dialect) {
    case 'juniper-junos':
      return 'xe-0/1/0';
    case 'huawei-vrp':
    case 'huawei-olt':
      return 'GigabitEthernet0/1/0';
    case 'mikrotik-ros':
      return 'sfp-sfpplus1';
    case 'nokia-sros':
      return '1/1/1';
    default:
      return 'TenGigabitEthernet0/0/0';
  }
}

export function BngServiceManager({
  device,
  policy,
  onAddBngService,
  onToggleBngService,
  onDeleteBngService,
}: BngServiceManagerProps) {
  const services = device.bngServices ?? [];
  const [name, setName] = useState('PPPOE-FTTH-200M');
  const [accessType, setAccessType] = useState<'pppoe' | 'ipoe-dhcp'>('pppoe');
  const [vlanMode, setVlanMode] = useState<'single-tag' | 'qinq-dual'>('qinq-dual');
  const [sVlan, setSVlan] = useState('105');
  const [cVlanRange, setCVlanRange] = useState('100-500');
  const [accessInterface, setAccessInterface] = useState(
    defaultAccessInterface(device.cliDialect)
  );
  const [ipPoolName, setIpPoolName] = useState('POOL_FTTH_200M');
  const [ipPoolCidr, setIpPoolCidr] = useState('100.64.30.0/22');
  const [gatewayIp, setGatewayIp] = useState('100.64.30.1');
  const [dnsPrimary, setDnsPrimary] = useState('8.8.8.8');
  const [dnsSecondary, setDnsSecondary] = useState('1.1.1.1');
  const [radiusServerIp, setRadiusServerIp] = useState('10.10.0.50');
  const [radiusAuthPort, setRadiusAuthPort] = useState('1812');
  const [downMbps, setDownMbps] = useState('200');
  const [upMbps, setUpMbps] = useState('200');
  const [previewDialect, setPreviewDialect] = useState<CliDialect>(device.cliDialect);
  const [copiedCli, setCopiedCli] = useState(false);
  const [error, setError] = useState('');

  const activeCount = services.filter((s) => s.enabled).length;
  const totalSubscribers = services.reduce(
    (sum, s) => sum + (s.enabled ? s.activeSubscribers : 0),
    0
  );

  const draftService: BngServiceProfile = {
    id: 'preview',
    name: name.trim().toUpperCase() || 'BNG_SERVICE',
    accessType,
    vlanMode,
    sVlan: Number(sVlan) || 100,
    cVlanRange: cVlanRange.trim() || 'any',
    accessInterface: accessInterface.trim() || defaultAccessInterface(device.cliDialect),
    ipPoolName: ipPoolName.trim().toUpperCase() || 'POOL_SUBSCRIBERS',
    ipPoolCidr: ipPoolCidr.trim() || '100.64.30.0/24',
    gatewayIp: gatewayIp.trim() || '100.64.30.1',
    dnsPrimary: dnsPrimary.trim() || '8.8.8.8',
    dnsSecondary: dnsSecondary.trim() || '1.1.1.1',
    radiusServerIp: radiusServerIp.trim() || '10.10.0.50',
    radiusAuthPort: Number(radiusAuthPort) || 1812,
    downMbps: Number(downMbps) || 100,
    upMbps: Number(upMbps) || 100,
    activeSubscribers: 0,
    enabled: true,
  };

  const previewCommands = buildBngServiceCreateCliForDialect(
    previewDialect,
    draftService
  );

  function applyPreset(preset: (typeof BNG_PRESETS)[number]) {
    setName(preset.name);
    setAccessType(preset.accessType);
    setVlanMode(preset.vlanMode);
    setSVlan(String(preset.sVlan));
    setCVlanRange(preset.cVlanRange);
    setIpPoolName(preset.ipPoolName);
    setIpPoolCidr(preset.ipPoolCidr);
    setGatewayIp(preset.gatewayIp);
    setDownMbps(String(preset.downMbps));
    setUpMbps(String(preset.upMbps));
    setError('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canConfigureVlans) return;

    const cleanName = name.trim().toUpperCase();
    const sVlanNum = Number(sVlan);
    if (cleanName.length < 3) {
      setError('Enter a service name of at least 3 characters.');
      return;
    }
    if (!Number.isInteger(sVlanNum) || sVlanNum < 2 || sVlanNum > 4094) {
      setError('S-VLAN / Service VLAN must be between 2 and 4094.');
      return;
    }
    if (!ipPoolCidr.includes('/')) {
      setError('Enter subscriber IP pool in CIDR format (e.g. 100.64.30.0/22).');
      return;
    }
    if (services.some((s) => s.name === cleanName)) {
      setError(`BNG service "${cleanName}" already exists on this device.`);
      return;
    }

    setError('');
    const newService: BngServiceProfile = {
      ...draftService,
      id: `bng-${Date.now()}`,
      name: cleanName,
      sVlan: sVlanNum,
    };
    const cmds = buildBngServiceCreateCli(device, newService);
    onAddBngService(newService, cmds);
    setSVlan(String(Math.min(4094, sVlanNum + 10)));
    setName(`PPPOE-FTTH-${sVlanNum + 10}`);
  }

  async function handleCopyPreview() {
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
          <div className="text-xs font-medium text-slate-500">BNG Subscriber Services</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {activeCount}/{services.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Active</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">PPPoE & IPoE / DHCP profiles</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Online Subscribers</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalSubscribers.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">RADIUS authenticated sessions</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Target Platform</div>
          <div className="mt-1.5 text-base font-semibold text-slate-900 truncate">
            {device.vendor}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {device.model}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Active CLI Syntax</div>
          <div className="mt-1.5 text-base font-semibold text-slate-900 font-mono truncate">
            {device.cliDialect}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Supports Juniper, Huawei, Cisco, MikroTik & Nokia
          </div>
        </div>
      </div>

      {/* Create BNG Service Form + Live Multi-Vendor CLI Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                Configure BNG Subscriber Service (PPPoE / IPoE)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Build dynamic subscriber profiles, VLAN QinQ demux, RADIUS AAA, IP pools, and speed shaping in plain English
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
            {/* Quick ISP Templates */}
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Quick ISP Service Templates
              </div>
              <div className="flex flex-wrap gap-2">
                {BNG_PRESETS.map((preset) => (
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Service Profile Name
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
                  Subscriber Access Method
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                  {(
                    [
                      { id: 'pppoe', label: 'PPPoE Dial-Up' },
                      { id: 'ipoe-dhcp', label: 'IPoE / DHCP' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!policy.canConfigureVlans}
                      onClick={() => setAccessType(opt.id)}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-50 ${
                        accessType === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interface & VLAN Tagging */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Access Interface (From OLT / Aggregation)
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={accessInterface}
                  onChange={(e) => setAccessInterface(e.target.value)}
                  placeholder="xe-0/1/0 or GigabitEthernet0/1/0"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  VLAN Tagging
                </label>
                <select
                  disabled={!policy.canConfigureVlans}
                  value={vlanMode}
                  onChange={(e) =>
                    setVlanMode(e.target.value as 'single-tag' | 'qinq-dual')
                  }
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                >
                  <option value="qinq-dual">QinQ (S-VLAN + C-VLAN)</option>
                  <option value="single-tag">Single VLAN (802.1Q)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Outer S-VLAN ID
                </label>
                <input
                  type="number"
                  min={2}
                  max={4094}
                  disabled={!policy.canConfigureVlans}
                  value={sVlan}
                  onChange={(e) => setSVlan(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>
            </div>

            {vlanMode === 'qinq-dual' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Inner Customer C-VLAN Range
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={cVlanRange}
                  onChange={(e) => setCVlanRange(e.target.value)}
                  placeholder="e.g. 100-500 or any"
                  className="w-full sm:w-64 px-3 py-2 text-sm font-mono border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            )}

            {/* IP Pool & Gateway */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  IP Pool Name
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={ipPoolName}
                  onChange={(e) => setIpPoolName(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Subscriber IP Subnet (CIDR)
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={ipPoolCidr}
                  onChange={(e) => setIpPoolCidr(e.target.value)}
                  placeholder="100.64.30.0/22"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Gateway / Loopback IP
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={gatewayIp}
                  onChange={(e) => setGatewayIp(e.target.value)}
                  placeholder="100.64.30.1"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                  required
                />
              </div>
            </div>

            {/* RADIUS AAA & Bandwidth Shaping */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  RADIUS Server IP
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={radiusServerIp}
                  onChange={(e) => setRadiusServerIp(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  RADIUS Port
                </label>
                <input
                  type="number"
                  disabled={!policy.canConfigureVlans}
                  value={radiusAuthPort}
                  onChange={(e) => setRadiusAuthPort(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Download (Mbps)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  disabled={!policy.canConfigureVlans}
                  value={downMbps}
                  onChange={(e) => setDownMbps(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Upload (Mbps)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  disabled={!policy.canConfigureVlans}
                  value={upMbps}
                  onChange={(e) => setUpMbps(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Primary DNS
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={dnsPrimary}
                  onChange={(e) => setDnsPrimary(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Secondary DNS
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={dnsSecondary}
                  onChange={(e) => setDnsSecondary(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            </div>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Applies immediately to <strong>{device.hostname}</strong> ({device.vendor})
              </span>
              <button
                type="submit"
                disabled={!policy.canConfigureVlans}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Deploy BNG Service
              </button>
            </div>
          </form>
        </section>

        {/* Multi-Vendor BNG CLI Syntax Preview */}
        <section className="xl:col-span-5 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Generated BNG CLI Script
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare or copy native syntax across Juniper, Huawei, Cisco, MikroTik, and Nokia
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyPreview()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
            >
              {copiedCli ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCli ? 'Copied' : 'Copy CLI'}
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {COMPARE_DIALECTS.map((item) => (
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

            <div className="bg-slate-950 border border-slate-800 rounded-md p-4 overflow-x-auto max-h-[420px] overflow-y-auto">
              <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre">
                {previewCommands.join('\n')}
              </pre>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Tip: When you click <strong>Deploy BNG Service</strong>, OptiRoute compiles commands using the active device dialect (
              <span className="font-mono text-slate-700">{device.cliDialect}</span>) and records them into the live CLI terminal and downloadable <span className="font-mono">.cfg</span> script.
            </p>
          </div>
        </section>
      </div>

      {/* Active BNG Services Table */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Configured BNG Subscriber Profiles ({services.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active PPPoE and IPoE / DHCP subscriber termination rules on {device.hostname}
            </p>
          </div>
        </div>

        {services.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              No BNG services configured on {device.hostname} yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Pick a quick ISP template above (or switch to Juniper MX204 BNG-01 in the sidebar) to deploy PPPoE or IPoE broadband services.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Service Profile</th>
                  <th className="py-3 px-4">Access / Tagging</th>
                  <th className="py-3 px-4">Interface & VLAN</th>
                  <th className="py-3 px-4">Subscriber IP Pool</th>
                  <th className="py-3 px-4">RADIUS AAA</th>
                  <th className="py-3 px-4 text-right">Speed (D/U)</th>
                  <th className="py-3 px-4 text-right">Subscribers</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                      {svc.name}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {svc.accessType === 'pppoe' ? 'PPPoE' : 'IPoE / DHCP'} ·{' '}
                      {svc.vlanMode === 'qinq-dual' ? 'QinQ' : '802.1Q'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {svc.accessInterface} · S:{svc.sVlan}
                      {svc.vlanMode === 'qinq-dual' ? ` C:${svc.cVlanRange}` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      <div>{svc.ipPoolCidr}</div>
                      <div className="text-[11px] text-slate-500">
                        {svc.ipPoolName} · GW {svc.gatewayIp}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                      {svc.radiusServerIp}:{svc.radiusAuthPort}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {svc.downMbps}/{svc.upMbps} Mbps
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {svc.activeSubscribers}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          svc.enabled ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {svc.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!policy.canConfigureVlans}
                          onClick={() =>
                            onToggleBngService(svc.id, [
                              `! ${svc.enabled ? 'Disable' : 'Enable'} BNG service ${svc.name}`,
                              ...buildBngServiceCreateCli(device, {
                                ...svc,
                                enabled: !svc.enabled,
                              }),
                            ])
                          }
                          title={svc.enabled ? 'Disable service' : 'Enable service'}
                          className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!policy.canConfigureVlans}
                          onClick={() =>
                            onDeleteBngService(
                              svc,
                              buildBngServiceDeleteCli(device, svc)
                            )
                          }
                          title="Delete BNG service"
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
