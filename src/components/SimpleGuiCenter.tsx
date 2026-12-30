import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Send,
  Wifi,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  NetworkDevice,
  OntRecord,
  ServicePortRecord,
  SwitchPort,
  VlanEntry,
} from '../types/network';
import { RolePolicy } from '../types/rbac';
import {
  buildOntRegisterCli,
  buildSwitchPortCli,
  buildVlanCreateCli,
  generateRunningConfig,
  getSaveCommand,
} from '../utils/cliEngine';
import { OpticalPowerMeterWidget } from './OpticalPowerMeterWidget';

interface SimpleGuiCenterProps {
  device: NetworkDevice;
  policy: RolePolicy;
  onCreateVlan: (vlan: VlanEntry, cliCommands: string[]) => void;
  onRegisterOnt: (
    ont: OntRecord,
    servicePort: ServicePortRecord | null,
    autofindId: string | null,
    cliCommands: string[]
  ) => void;
  onUpdateSwitchPort: (port: SwitchPort, cliCommands: string[]) => void;
  onRenameDevice: (newHostname: string) => void;
  onSaveFlash: () => void;
  onRefreshAutofind: () => void;
  onRunGuidedDiagnostic: (title: string, command: string) => void;
  onNavigateTab?: (tab: 'bng' | 'nat' | 'mikrotik-split') => void;
  serverBearerToken?: string | null;
  onOpenLogin?: () => void;
}

const NETWORK_PRESETS = [
  {
    label: 'Home Internet (PPPoE)',
    vlanId: 105,
    name: 'HOME_INTERNET',
    description: 'Standard residential broadband subscribers',
  },
  {
    label: 'Office Wi-Fi',
    vlanId: 120,
    name: 'OFFICE_WIFI',
    description: 'Staff wireless network separated from guest traffic',
  },
  {
    label: 'CCTV Cameras',
    vlanId: 150,
    name: 'CCTV_CAMERAS',
    description: 'Isolated security camera network',
  },
  {
    label: 'Guest Wi-Fi',
    vlanId: 180,
    name: 'GUEST_WIFI',
    description: 'Visitor internet access with no internal LAN access',
  },
  {
    label: 'IP Phones (VoIP)',
    vlanId: 250,
    name: 'VOICE_VOIP',
    description: 'Dedicated low-latency voice network',
  },
];

export function SimpleGuiCenter({
  device,
  policy,
  onCreateVlan,
  onRegisterOnt,
  onUpdateSwitchPort,
  onRenameDevice,
  onSaveFlash,
  onRefreshAutofind,
  onRunGuidedDiagnostic,
  onNavigateTab,
  serverBearerToken,
  onOpenLogin,
}: SimpleGuiCenterProps) {
  const [showCliPreview, setShowCliPreview] = useState(false);

  // Direct SSH Push & Save state (credentials strictly session-only, never stored)
  const [sshHost, setSshHost] = useState(device.ipAddress || '');
  const [sshPort, setSshPort] = useState(String(device.protocol === 'SSH' && device.port ? device.port : 22));
  const [sshUser, setSshUser] = useState(device.username || 'admin');
  const [sshPass, setSshPass] = useState('');
  const [pushing, setPushing] = useState(false);
  const [lanPushEnabled, setLanPushEnabled] = useState<boolean | null>(null);
  const [copiedPushCfg, setCopiedPushCfg] = useState(false);
  const [pushResult, setPushResult] = useState<{
    ok: boolean;
    cloudLimited?: boolean;
    message: string;
    output?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/devices/push-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setLanPushEnabled(Boolean(d.lanPushEnabled));
      })
      .catch(() => {
        if (active) setLanPushEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDirectPush() {
    setPushResult(null);
    let headers: Record<string, string> | null = null;
    if (serverBearerToken) {
      headers = { Authorization: `Bearer ${serverBearerToken}` };
    } else if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) headers = { 'X-Firebase-Id-Token': token };
      } catch {
        headers = null;
      }
    }
    if (!headers) {
      setPushResult({
        ok: false,
        message: 'Please sign in first (Admin / Operator account) before pushing settings to a real device.',
      });
      return;
    }

    const saveCmd = getSaveCommand(device).command;
    const configLines = generateRunningConfig(device)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('!') && !l.startsWith('#'));
    const commands = [...configLines.slice(0, 100), saveCmd];

    setPushing(true);
    try {
      const res = await fetch('/api/devices/push-cli', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: sshHost.trim(),
          port: Number(sshPort) || 22,
          username: sshUser.trim(),
          password: sshPass,
          commands,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPushResult({ ok: false, message: data?.error || 'Could not push configuration.' });
      } else {
        setPushResult({
          ok: Boolean(data.ok),
          cloudLimited: Boolean(data.cloudLimited),
          message: data.message || (data.ok ? 'Saved directly to device.' : 'Push failed.'),
          output: typeof data.output === 'string' ? data.output : '',
        });
        if (data.ok) onSaveFlash();
      }
    } catch {
      setPushResult({ ok: false, message: 'Network error reaching backend SSH endpoint.' });
    } finally {
      setPushing(false);
    }
  }

  async function handleCopyPushConfig() {
    try {
      const text = `${generateRunningConfig(device)}\n${getSaveCommand(device).command}\n`;
      await navigator.clipboard.writeText(text);
      setCopiedPushCfg(true);
      window.setTimeout(() => setCopiedPushCfg(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  // Quick Rename Device
  const [hostnameDraft, setHostnameDraft] = useState(device.hostname);

  // Quick Create Network (VLAN)
  const [netId, setNetId] = useState('150');
  const [netName, setNetName] = useState('CCTV_CAMERAS');
  const [netDesc, setNetDesc] = useState('Isolated security camera network');
  const [netError, setNetError] = useState('');

  // Quick Connect Fiber Customer (OLT)
  const [customerName, setCustomerName] = useState('Home-Customer-101');
  const [selectedAutofindId, setSelectedAutofindId] = useState<string>(
    device.autofindOnts[0]?.id ?? ''
  );
  const [customerVlan, setCustomerVlan] = useState<string>(
    String(device.vlans.find((v) => v.type === 'smart')?.id ?? device.vlans[0]?.id ?? 100)
  );

  // Quick Switch Port Setup (Switch)
  const [selectedPortName, setSelectedPortName] = useState<string>(
    device.switchPorts[4]?.name ?? device.switchPorts[0]?.name ?? ''
  );
  const activeSwitchPort = device.switchPorts.find(
    (p) => p.name === selectedPortName
  );
  const [portPurpose, setPortPurpose] = useState<'single' | 'uplink'>(
    activeSwitchPort?.linkType === 'trunk' ? 'uplink' : 'single'
  );
  const [portVlan, setPortVlan] = useState<string>(
    String(activeSwitchPort?.pvid ?? device.vlans[0]?.id ?? 100)
  );
  const [portLabel, setPortLabel] = useState<string>(
    activeSwitchPort?.description ?? 'Desk-or-Camera'
  );
  const [portPowerOn, setPortPowerOn] = useState<boolean>(
    activeSwitchPort?.adminUp ?? true
  );
  const [portPoe, setPortPoe] = useState<boolean>(
    activeSwitchPort?.poeEnabled ?? false
  );

  const defaultUplink =
    device.type === 'olt'
      ? device.cliDialect === 'zte-olt'
        ? ['1/3/1']
        : ['0/9/0']
      : device.switchPorts
          .filter((p) => p.slotGroup === 'XGE')
          .slice(0, 1)
          .map((p) => p.shortName);

  const previewVlanObj: VlanEntry = {
    id: Number(netId) || 150,
    name: netName.trim().replace(/\s+/g, '_').toUpperCase() || 'NEW_NET',
    type: device.type === 'olt' ? 'smart' : 'common',
    description: netDesc.trim(),
    taggedPorts: defaultUplink,
    untaggedPorts: [],
  };

  const vlanCli = buildVlanCreateCli(device, previewVlanObj);

  function handleSelectPreset(preset: (typeof NETWORK_PRESETS)[number]) {
    let candidateId = preset.vlanId;
    while (device.vlans.some((v) => v.id === candidateId) && candidateId < 4090) {
      candidateId += 1;
    }
    setNetId(String(candidateId));
    setNetName(preset.name);
    setNetDesc(preset.description);
    setNetError('');
  }

  function handleQuickCreateNetwork(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canConfigureVlans) return;
    const idNum = Number(netId);
    if (!Number.isInteger(idNum) || idNum < 2 || idNum > 4094) {
      setNetError('Pick a network number between 2 and 4094.');
      return;
    }
    if (device.vlans.some((v) => v.id === idNum)) {
      setNetError(`Network #${idNum} already exists. Pick another number.`);
      return;
    }
    setNetError('');
    onCreateVlan(previewVlanObj, vlanCli);
    setNetId(String(Math.min(4094, idNum + 5)));
  }

  function handleQuickConnectCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canManageOnts) return;
    const af =
      device.autofindOnts.find((a) => a.id === selectedAutofindId) ??
      device.autofindOnts[0];
    if (!af) return;

    const existingIds = device.onts
      .filter((o) => o.slot === af.slot && o.port === af.port)
      .map((o) => o.ontId);
    let nextOntId = 0;
    while (existingIds.includes(nextOntId)) nextOntId++;

    const nextSpIdx =
      device.servicePorts.reduce((max, s) => Math.max(max, s.index), 9) + 1;

    const cleanLabel = customerName.trim() || `Customer-${af.sn.slice(-4)}`;
    const vlanNum = Number(customerVlan) || 100;
    const lineProf = device.ontProfiles.find((p) => p.kind === 'line')?.id ?? 10;
    const srvProf = device.ontProfiles.find((p) => p.kind === 'service')?.id ?? 10;

    const newOnt: OntRecord = {
      id: `ont-${af.frame}-${af.slot}-${af.port}-${nextOntId}-${Date.now()}`,
      frame: af.frame,
      slot: af.slot,
      port: af.port,
      ontId: nextOntId,
      sn: af.sn,
      model: af.equipmentId,
      description: cleanLabel,
      status: 'Online',
      rxPowerDbm: Number((-18.2 - Math.random() * 2.5).toFixed(2)),
      txPowerDbm: 2.3,
      distanceM: Math.floor(600 + Math.random() * 1400),
      lineProfileId: lineProf,
      srvProfileId: srvProf,
      serviceVlan: vlanNum,
      gemPort: 1,
    };

    const newSp: ServicePortRecord = {
      index: nextSpIdx,
      vlanId: vlanNum,
      fsp: `${af.frame}/${af.slot}/${af.port}`,
      ontId: nextOntId,
      gemPort: 1,
      userVlan: vlanNum,
      tagTransform: 'translate',
      state: 'Up',
    };

    const cmds = buildOntRegisterCli(device, {
      frame: af.frame,
      slot: af.slot,
      port: af.port,
      ontId: nextOntId,
      sn: af.sn,
      model: af.equipmentId,
      description: cleanLabel,
      lineProfileId: lineProf,
      srvProfileId: srvProf,
      createServicePort: true,
      servicePortIdx: nextSpIdx,
      serviceVlan: vlanNum,
      gemPort: 1,
    });

    onRegisterOnt(newOnt, newSp, af.id, cmds);
    setCustomerName('Home-Customer-' + Math.floor(200 + Math.random() * 700));
  }

  function handleSelectSwitchPort(portName: string) {
    setSelectedPortName(portName);
    const p = device.switchPorts.find((sp) => sp.name === portName);
    if (!p) return;
    setPortPurpose(p.linkType === 'trunk' ? 'uplink' : 'single');
    setPortVlan(String(p.pvid));
    setPortLabel(p.description);
    setPortPowerOn(p.adminUp);
    setPortPoe(p.poeEnabled);
  }

  function handleQuickUpdateSwitchPort(e: React.FormEvent) {
    e.preventDefault();
    if (!policy.canEditSwitchPorts || !activeSwitchPort) return;
    const pvidNum = Number(portVlan) || 100;
    const updated: SwitchPort = {
      ...activeSwitchPort,
      adminUp: portPowerOn,
      linkUp: portPowerOn ? activeSwitchPort.linkUp : false,
      linkType: portPurpose === 'uplink' ? 'trunk' : 'access',
      pvid: portPurpose === 'uplink' ? 1 : pvidNum,
      allowedVlans:
        portPurpose === 'uplink'
          ? device.vlans.map((v) => v.id)
          : [pvidNum],
      description: portLabel.trim() || activeSwitchPort.shortName,
      stpEdge: portPurpose === 'single',
      poeEnabled: activeSwitchPort.slotGroup === 'GE' ? portPoe : false,
    };
    onUpdateSwitchPort(updated, buildSwitchPortCli(device, updated));
  }

  function handleDownloadBackup() {
    const content = generateRunningConfig(device);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${device.hostname.toLowerCase()}-backup.cfg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const diagnosticButtons =
    device.type === 'bng'
      ? [
          {
            title: 'Check BNG Software & Hardware',
            subtitle: 'View Junos / VRP / IOS / RouterOS version & uptime',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display version'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/system resource print'
                  : 'show version',
          },
          {
            title: 'Check Online BNG Subscribers',
            subtitle: 'Inspect active PPPoE & IPoE subscriber pools',
            command:
              device.cliDialect === 'juniper-junos'
                ? 'show subscribers summary'
                : device.cliDialect === 'huawei-vrp'
                  ? 'display access-user summary'
                  : device.cliDialect === 'mikrotik-ros'
                    ? '/ppp active print'
                    : device.cliDialect === 'nokia-sros'
                      ? 'show service active-subscribers'
                      : 'show subscriber session all',
          },
          {
            title: 'Check Active NAT & CGNAT Pools',
            subtitle: 'View NAT444 public pools and translation rules',
            command:
              device.cliDialect === 'juniper-junos'
                ? 'show services nat pool detail'
                : device.cliDialect === 'huawei-vrp'
                  ? 'display nat instance'
                  : device.cliDialect === 'mikrotik-ros'
                    ? '/ip firewall nat print'
                    : device.cliDialect === 'nokia-sros'
                      ? 'show service nat'
                      : 'show ip nat translations',
          },
          {
            title: 'Inspect Full BNG & NAT Config',
            subtitle: 'View complete configuration ready to copy or save',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display current-configuration'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/export'
                  : device.cliDialect === 'juniper-junos'
                    ? 'show configuration'
                    : 'show running-config',
          },
        ]
      : device.type === 'olt'
        ? [
          {
            title: 'Check Software & Model Info',
            subtitle: 'View device OS version, IP, and uptime',
            command: device.cliDialect === 'huawei-olt' ? 'display version' : 'show version',
          },
          {
            title: 'Check Hardware Boards',
            subtitle: 'Inspect installed GPON cards & temperatures',
            command: device.cliDialect === 'huawei-olt' ? 'display board 0' : 'show card',
          },
          {
            title: 'View All Separate Networks (VLANs)',
            subtitle: 'List every active VLAN and uplink port',
            command: device.cliDialect === 'huawei-olt' ? 'display vlan all' : 'show vlan',
          },
          {
            title: 'Check Customer Signal Quality',
            subtitle: 'Inspect online/offline fiber modems & Rx dBm',
            command:
              device.cliDialect === 'huawei-olt'
                ? 'display ont info 0 all'
                : device.cliDialect === 'zte-olt'
                  ? 'show gpon onu state'
                  : 'show ont info all',
          },
        ]
      : [
          {
            title: 'Check Software & Model Info',
            subtitle: 'View switch OS version, IP, and uptime',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display version'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/system resource print'
                  : 'show version',
          },
          {
            title: 'Check All Port Speeds & Links',
            subtitle: 'See which cables are plugged in and active',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display interface brief'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/interface ethernet print'
                  : 'show interfaces status',
          },
          {
            title: 'View All Separate Networks (VLANs)',
            subtitle: 'List every configured VLAN on this switch',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display vlan'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/interface bridge vlan print'
                  : 'show vlan brief',
          },
          {
            title: 'Inspect Full Saved Configuration',
            subtitle: 'Display complete configuration summary',
            command:
              device.cliDialect === 'huawei-vrp'
                ? 'display current-configuration'
                : device.cliDialect === 'mikrotik-ros'
                  ? '/export'
                  : 'show running-config',
          },
        ];

  return (
    <div className="space-y-8">
      {/* Friendly Header & CLI Visibility Toggle */}
      <section className="border border-slate-200 bg-white rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-xl font-semibold text-slate-900">
            Simple Setup Center — {device.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure {device.vendor} {device.model} using plain English without memorizing CLI commands. Every button below automatically generates and runs the exact {device.vendor} syntax behind the scenes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCliPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
        >
          {showCliPreview ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          {showCliPreview ? 'Hide Behind-the-Scenes CLI' : 'Show Behind-the-Scenes CLI'}
        </button>
      </section>

      {/* Beginner Networking Cheat Sheet */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 bg-white rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-semibold text-slate-900">
            What is a VLAN (Separate Network)?
          </div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            A VLAN splits one physical switch or OLT into separate private lanes—so Cameras, Guest Wi-Fi, and Office PCs stay safely separated.
          </p>
        </div>
        <div className="p-5">
          <div className="text-xs font-semibold text-slate-900">
            Access (Untagged) vs Trunk (Tagged)
          </div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Use <strong>Access</strong> for a single device like a PC, phone, or camera. Use <strong>Trunk</strong> for a cable connecting two switches, an OLT, or a router that carries multiple VLANs.
          </p>
        </div>
        <div className="p-5">
          <div className="text-xs font-semibold text-slate-900">
            Why Save to Permanent Memory?
          </div>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Network devices keep edits in temporary RAM first. Click <strong>Save Settings Permanently</strong> so your changes survive a power reboot.
          </p>
        </div>
      </div>

      {/* Main 2-Column Guided Wizards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Wizard 1: Create a Separate Network (VLAN) */}
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                1. Create a New Network (VLAN)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick a ready-made template or enter your own network number
              </p>
            </div>
            {!policy.canConfigureVlans && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                <Lock className="w-3.5 h-3.5" />
                Locked for {policy.label}
              </span>
            )}
          </div>

          <form onSubmit={handleQuickCreateNetwork} className="p-6 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">
                Choose a Quick Preset
              </div>
              <div className="flex flex-wrap gap-2">
                {NETWORK_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={!policy.canConfigureVlans}
                    onClick={() => handleSelectPreset(preset)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Network Number (VLAN ID)
                </label>
                <input
                  type="number"
                  min={2}
                  max={4094}
                  disabled={!policy.canConfigureVlans}
                  value={netId}
                  onChange={(e) => setNetId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Friendly Network Name
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={netName}
                  onChange={(e) => setNetName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                What is this network used for?
              </label>
              <input
                type="text"
                disabled={!policy.canConfigureVlans}
                value={netDesc}
                onChange={(e) => setNetDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>

            {showCliPreview && (
              <div className="bg-slate-950 rounded-md p-3.5 border border-slate-800">
                <div className="text-[11px] text-slate-400 mb-1.5">
                  Auto-generated {device.vendor} CLI commands:
                </div>
                <pre className="text-xs font-mono text-emerald-300 whitespace-pre-wrap">
                  {vlanCli.join('\n')}
                </pre>
              </div>
            )}

            {netError && <p className="text-xs font-medium text-red-700">{netError}</p>}

            <button
              type="submit"
              disabled={!policy.canConfigureVlans}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Network on {device.hostname}
            </button>
          </form>
        </section>

        {/* Wizard 2: OLT Connect Customer Modem OR Switch Setup Port */}
        {device.type === 'olt' ? (
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  2. Connect a New Fiber Customer (ONT)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Activate a waiting customer fiber modem in one click
                </p>
              </div>
              {!policy.canManageOnts && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <Lock className="w-3.5 h-3.5" />
                  Locked for {policy.label}
                </span>
              )}
            </div>

            <form onSubmit={handleQuickConnectCustomer} className="p-6 space-y-4">
              {device.autofindOnts.length === 0 ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                  <p className="text-xs text-slate-600">
                    No new fiber modems are currently waiting on PON ports.
                  </p>
                  <button
                    type="button"
                    onClick={onRefreshAutofind}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Scan Fiber Ports for New Modems
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Step A: Select Detected Customer Modem
                    </label>
                    <select
                      disabled={!policy.canManageOnts}
                      value={selectedAutofindId || device.autofindOnts[0].id}
                      onChange={(e) => setSelectedAutofindId(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                    >
                      {device.autofindOnts.map((af) => (
                        <option key={af.id} value={af.id}>
                          Port {af.frame}/{af.slot}/{af.port} — {af.equipmentId} ({af.sn})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Step B: Customer Name / Flat
                      </label>
                      <input
                        type="text"
                        disabled={!policy.canManageOnts}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Apt-402-Sharma"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Step C: Internet Plan / Network
                      </label>
                      <select
                        disabled={!policy.canManageOnts}
                        value={customerVlan}
                        onChange={(e) => setCustomerVlan(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                      >
                        {device.vlans.map((v) => (
                          <option key={v.id} value={v.id}>
                            VLAN {v.id} — {v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!policy.canManageOnts}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    Connect Customer Modem Now
                  </button>
                </>
              )}
            </form>
          </section>
        ) : device.type === 'bng' ? (
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                2. BNG Broadband & NAT / CGNAT Setup
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure PPPoE / IPoE subscriber profiles and Carrier-Grade NAT for {device.vendor}
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 border border-slate-200 rounded-md bg-slate-50/70 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    BNG Subscriber Services ({(device.bngServices ?? []).length})
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Set up PPPoE dial-up or IPoE/DHCP dynamic profiles, QinQ S-VLAN/C-VLAN ranges, RADIUS AAA, and subscriber speed shaping.
                  </p>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('bng')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors cursor-pointer"
                    >
                      Open BNG Service Setup
                    </button>
                  )}
                </div>

                <div className="p-4 border border-slate-200 rounded-md bg-slate-50/70 space-y-2">
                  <div className="text-xs font-semibold text-slate-900">
                    NAT & CGNAT Rules ({(device.natRules ?? []).length})
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Configure NAT444 CGNAT pools (100.64.0.0/10), Office PAT masquerade, Static 1:1 public IPs, or DNAT port forwards for any brand.
                  </p>
                  {onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('nat')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                    >
                      Open NAT & CGNAT Setup
                    </button>
                  )}
                </div>
              </div>

              {onNavigateTab && (
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-600">
                    Running separate MikroTik NAS routers and separate MikroTik NAT / CGNAT routers?
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('mikrotik-split')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Open MikroTik Split NAS & NAT
                  </button>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  2. Set Up a Switch Port (Simple Mode)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pick a port number and tell us what you are plugging into it
                </p>
              </div>
              {!policy.canEditSwitchPorts && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <Lock className="w-3.5 h-3.5" />
                  Locked for {policy.label}
                </span>
              )}
            </div>

            <form onSubmit={handleQuickUpdateSwitchPort} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Choose Physical Port
                  </label>
                  <select
                    disabled={!policy.canEditSwitchPorts}
                    value={selectedPortName}
                    onChange={(e) => handleSelectSwitchPort(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                  >
                    {device.switchPorts.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.shortName} ({p.description || p.linkType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Port Label
                  </label>
                  <input
                    type="text"
                    disabled={!policy.canEditSwitchPorts}
                    value={portLabel}
                    onChange={(e) => setPortLabel(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  What is plugged into this cable?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!policy.canEditSwitchPorts}
                    onClick={() => setPortPurpose('single')}
                    className={`p-3 text-left rounded-md border transition-colors cursor-pointer disabled:opacity-50 ${
                      portPurpose === 'single'
                        ? 'border-red-700 bg-red-50/50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold">Single Device (Access)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      PC, Wi-Fi router, IP camera, or desk phone
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={!policy.canEditSwitchPorts}
                    onClick={() => setPortPurpose('uplink')}
                    className={`p-3 text-left rounded-md border transition-colors cursor-pointer disabled:opacity-50 ${
                      portPurpose === 'uplink'
                        ? 'border-red-700 bg-red-50/50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold">Switch / OLT Link (Trunk)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Carries all VLAN networks to another switch/router
                    </div>
                  </button>
                </div>
              </div>

              {portPurpose === 'single' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Assign to Which Network (VLAN)?
                  </label>
                  <select
                    disabled={!policy.canEditSwitchPorts}
                    value={portVlan}
                    onChange={(e) => setPortVlan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-50"
                  >
                    {device.vlans.map((v) => (
                      <option key={v.id} value={v.id}>
                        VLAN {v.id} — {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!policy.canEditSwitchPorts}
                    checked={portPowerOn}
                    onChange={(e) => setPortPowerOn(e.target.checked)}
                    className="rounded border-slate-300 text-red-700"
                  />
                  Port Enabled (Turn On)
                </label>

                {activeSwitchPort?.slotGroup === 'GE' && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!policy.canEditSwitchPorts}
                      checked={portPoe}
                      onChange={(e) => setPortPoe(e.target.checked)}
                      className="rounded border-slate-300 text-red-700"
                    />
                    Supply PoE Power (for Cameras / Access Points)
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={!policy.canEditSwitchPorts}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Apply Port Settings
              </button>
            </form>
          </section>
        )}
      </div>

      {/* GPON / EPON Optical Power Meter & OTDR Fiber Break Finder */}
      <OpticalPowerMeterWidget
        device={device}
        onRunGuidedDiagnostic={onRunGuidedDiagnostic}
        defaultTab="meter"
        showSectionNumber
      />

      {/* One-Click CLI-to-GUI Actions & System Controls */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            4. Everyday Device Controls (Replaces Manual CLI Commands)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Run diagnostics, rename the device, save permanently, or download a backup with a single click
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* Diagnostic Command Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {diagnosticButtons.map((btn) => (
              <button
                key={btn.title}
                type="button"
                onClick={() => onRunGuidedDiagnostic(btn.title, btn.command)}
                className="text-left p-4 rounded-md border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-900">{btn.title}</div>
                <div className="text-[11px] text-slate-500 mt-1">{btn.subtitle}</div>
                {showCliPreview && (
                  <div className="mt-2 font-mono text-[10px] text-slate-600 truncate">
                    CLI: {btn.command}
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Rename & Save / Backup Bar */}
          <div className="pt-5 border-t border-slate-200 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Rename Device (Hostname)
                </label>
                <input
                  type="text"
                  disabled={!policy.canConfigureVlans}
                  value={hostnameDraft}
                  onChange={(e) => setHostnameDraft(e.target.value)}
                  className="px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-md w-56 disabled:bg-slate-50"
                />
              </div>
              <button
                type="button"
                disabled={!policy.canConfigureVlans || !hostnameDraft.trim()}
                onClick={() => onRenameDevice(hostnameDraft.trim())}
                className="px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                Update Name
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Backup (.cfg)
              </button>

              <button
                type="button"
                disabled={!policy.canSaveFlash}
                onClick={onSaveFlash}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Settings Permanently
                {showCliPreview ? ` (${getSaveCommand(device).command})` : ''}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Direct Push & Save to Real Hardware (Beginner-Friendly Easy Mode) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Send className="w-4 h-4 text-emerald-400" />
              Direct Save to Real Device (No CLI Typing Needed)
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Even if you don&apos;t know router/OLT commands, review what you changed below and send + save it straight to your real device over SSH.
            </p>
          </div>
          <span className={`px-2.5 py-1 rounded text-[11px] font-medium ${
            lanPushEnabled ? 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/40' : 'bg-amber-600/30 text-amber-200 border border-amber-500/40'
          }`}>
            {lanPushEnabled ? 'Local Server SSH Ready' : 'Cloud Mode (LAN Needs Local Server)'}
          </span>
        </div>

        <div className="p-6 space-y-5">
          {/* Plain-Language Summary (What You Did in GUI) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Device</div>
              <div className="font-semibold text-slate-900 truncate">{device.hostname}</div>
              <div className="text-[11px] text-slate-500">{device.vendor}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Networks (VLANs)</div>
              <div className="font-semibold font-mono text-slate-900">{device.vlans.length}</div>
              <div className="text-[11px] text-slate-500">Ready to apply</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">{device.type === 'olt' ? 'Customer Modems' : 'Configured Ports'}</div>
              <div className="font-semibold font-mono text-slate-900">
                {device.type === 'olt' ? device.onts.length : device.switchPorts.length}
              </div>
              <div className="text-[11px] text-slate-500">Auto-translated to CLI</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Unsaved Changes</div>
              <div className="font-semibold font-mono text-rose-700">{device.unsavedChanges}</div>
              <div className="text-[11px] text-slate-500 font-mono">Runs: {getSaveCommand(device).command}</div>
            </div>
          </div>

          {/* Session-Only Device SSH Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Real Device IP</span>
              <input value={sshHost} onChange={(e) => setSshHost(e.target.value)} placeholder="10.10.0.11" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">SSH Port</span>
              <input type="number" value={sshPort} onChange={(e) => setSshPort(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">SSH Username</span>
              <input value={sshUser} onChange={(e) => setSshUser(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Password (Session Only)</span>
              <input type="password" value={sshPass} onChange={(e) => setSshPass(e.target.value)} autoComplete="new-password" placeholder="Never saved anywhere" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              disabled={!policy.canSaveFlash || pushing || !sshHost.trim() || !sshUser.trim() || !sshPass}
              onClick={() => void handleDirectPush()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {pushing ? 'Connecting & Saving...' : 'Push & Save Directly to Device'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyPushConfig()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              {copiedPushCfg ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedPushCfg ? 'Copied for PuTTY' : 'Copy Config (Manual PuTTY)'}
            </button>
            {onOpenLogin && !serverBearerToken && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
              >
                Sign in required →
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 ml-auto">
              <Lock className="w-3 h-3" />
              SSH password is deleted right after push
            </span>
          </div>

          {pushResult && (
            <div className={`rounded-lg border p-3.5 space-y-2 text-xs ${
              pushResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : pushResult.cloudLimited
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-red-50 border-red-200 text-red-900'
            }`}>
              <div className="font-medium">{pushResult.message}</div>
              {pushResult.output && (
                <pre className="p-3 rounded bg-slate-950 text-emerald-300 font-mono text-[10px] overflow-x-auto max-h-48 leading-relaxed">
                  {pushResult.output}
                </pre>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
