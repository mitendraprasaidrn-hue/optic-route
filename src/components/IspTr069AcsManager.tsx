import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  RefreshCw,
  Router,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  Terminal,
  Trash2,
  Wifi,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { SubscriberRecord } from '../types/isp';
import { downloadTextFile } from '../data/initialIspData';

type AcsEngine = 'GenieACS' | 'OpenACS' | 'FreeCWMP' | 'Huawei eSight';
type CpeStatus = 'Online' | 'Inform Pending' | 'Offline' | 'Firmware Queued';

interface Tr069AcsServerConfig {
  engine: AcsEngine;
  acsUrl: string;
  nbiUrl: string;
  informIntervalSec: number;
  connReqPort: number;
  acsUsername: string;
  stunServer: string;
  cwmpVersion: '1.0' | '1.1' | '1.2' | '1.4 (USP)';
  mgmtVlanId: number;
}

interface Tr069CpeDevice {
  id: string;
  serialNumber: string;
  oui: string;
  vendor: string;
  model: string;
  firmware: string;
  subscriberName: string;
  pppoeUser: string;
  mgmtIp: string;
  rxDbm: number;
  ssid24: string;
  ssid5: string;
  lastInform: string;
  status: CpeStatus;
  queuedAction: string;
}

const ACS_CFG_STORAGE_KEY = 'optiroute_tr069_acs_cfg_v1';
const ACS_CPE_STORAGE_KEY = 'optiroute_tr069_cpes_v1';

const DEFAULT_ACS_CONFIG: Tr069AcsServerConfig = {
  engine: 'GenieACS',
  acsUrl: 'http://acs.yourisp.local:7547/',
  nbiUrl: 'http://acs.yourisp.local:7557/',
  informIntervalSec: 300,
  connReqPort: 7547,
  acsUsername: 'optiroute-cpe',
  stunServer: 'stun.yourisp.local:3478',
  cwmpVersion: '1.1',
  mgmtVlanId: 400,
};

const DEFAULT_CPES: Tr069CpeDevice[] = [
  {
    id: 'cpe-1',
    serialNumber: 'HWTC4A89B101',
    oui: '00259E',
    vendor: 'Huawei',
    model: 'EG8145V5',
    firmware: 'V5R020C10S120',
    subscriberName: 'Ram Shrestha',
    pppoeUser: 'ram.shrestha',
    mgmtIp: '10.40.0.21',
    rxDbm: -19.8,
    ssid24: 'ShresthaFiber-2G',
    ssid5: 'ShresthaFiber-5G',
    lastInform: '2 min ago',
    status: 'Online',
    queuedAction: 'None',
  },
  {
    id: 'cpe-2',
    serialNumber: 'ZTEGC19F4420',
    oui: '001E73',
    vendor: 'ZTE',
    model: 'F670L',
    firmware: 'V9.0.10P1N12',
    subscriberName: 'Sita Gurung',
    pppoeUser: 'sita.gurung',
    mgmtIp: '10.40.0.48',
    rxDbm: -21.4,
    ssid24: 'GurungHome-2.4G',
    ssid5: 'GurungHome-5G',
    lastInform: '4 min ago',
    status: 'Online',
    queuedAction: 'None',
  },
  {
    id: 'cpe-3',
    serialNumber: 'FHTT9802AC11',
    oui: '000E5E',
    vendor: 'FiberHome',
    model: 'HG6145D2',
    firmware: 'RP2613',
    subscriberName: 'Pokhara Cafe Net',
    pppoeUser: 'pokhara.cafe',
    mgmtIp: '10.40.1.12',
    rxDbm: -26.2,
    ssid24: 'CafeNet-Guest',
    ssid5: 'CafeNet-5G',
    lastInform: '18 min ago',
    status: 'Inform Pending',
    queuedAction: 'RefreshOptical',
  },
  {
    id: 'cpe-4',
    serialNumber: 'VSOL77D10089',
    oui: 'A8494D',
    vendor: 'V-SOL',
    model: 'HG325AX',
    firmware: 'V2.3.4-R',
    subscriberName: 'Nabin Tamang',
    pppoeUser: 'nabin.tamang',
    mgmtIp: '10.40.2.33',
    rxDbm: -20.5,
    ssid24: 'Tamang-WiFi6',
    ssid5: 'Tamang-5G',
    lastInform: '5 min ago',
    status: 'Firmware Queued',
    queuedAction: 'DownloadFirmware',
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface IspTr069AcsManagerProps {
  activeDevice: NetworkDevice;
  subscribers: SubscriberRecord[];
}

export function IspTr069AcsManager({ activeDevice, subscribers }: IspTr069AcsManagerProps) {
  const [config, setConfig] = useState<Tr069AcsServerConfig>(() =>
    loadJson(ACS_CFG_STORAGE_KEY, DEFAULT_ACS_CONFIG)
  );
  // ACS & Connection Request passwords stay strictly in session memory
  const [acsPassword, setAcsPassword] = useState('');
  const [connReqPassword, setConnReqPassword] = useState('');

  const [cpes, setCpes] = useState<Tr069CpeDevice[]>(() => loadJson(ACS_CPE_STORAGE_KEY, DEFAULT_CPES));
  const [search, setSearch] = useState('');
  const [selectedCpeId, setSelectedCpeId] = useState<string>(DEFAULT_CPES[0].id);
  const [scriptTab, setScriptTab] = useState<'xml' | 'genie' | 'olt' | 'docker'>('olt');
  const [oltVendor, setOltVendor] = useState<'huawei' | 'zte' | 'fiberhome' | 'vsol' | 'mikrotik'>('huawei');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newSerial, setNewSerial] = useState('');
  const [newVendor, setNewVendor] = useState('Huawei');
  const [newModel, setNewModel] = useState('EG8145V5');
  const [newSubId, setNewSubId] = useState(subscribers[0]?.id ?? '');
  const [newIp, setNewIp] = useState('10.40.0.99');

  useEffect(() => {
    try {
      localStorage.setItem(ACS_CFG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(ACS_CPE_STORAGE_KEY, JSON.stringify(cpes));
    } catch {
      // ignore storage errors
    }
  }, [cpes]);

  const filteredCpes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cpes;
    return cpes.filter(
      (c) =>
        c.serialNumber.toLowerCase().includes(q) ||
        c.vendor.toLowerCase().includes(q) ||
        c.model.toLowerCase().includes(q) ||
        c.subscriberName.toLowerCase().includes(q) ||
        c.pppoeUser.toLowerCase().includes(q)
    );
  }, [cpes, search]);

  const selectedCpe = cpes.find((c) => c.id === selectedCpeId) ?? cpes[0] ?? DEFAULT_CPES[0];

  const stats = useMemo(() => {
    const online = cpes.filter((c) => c.status === 'Online').length;
    const queued = cpes.filter((c) => c.queuedAction !== 'None').length;
    const lowSignal = cpes.filter((c) => c.rxDbm < -25).length;
    return { total: cpes.length, online, queued, lowSignal };
  }, [cpes]);

  function queueCpeAction(id: string, action: string, nextStatus?: CpeStatus) {
    setCpes((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              queuedAction: action,
              status: nextStatus ?? c.status,
              lastInform: action === 'None' ? 'Just now' : c.lastInform,
            }
          : c
      )
    );
  }

  function handleAddCpe(e: React.FormEvent) {
    e.preventDefault();
    const sn = newSerial.trim().toUpperCase();
    if (!sn) return;
    const sub = subscribers.find((s) => s.id === newSubId);
    const created: Tr069CpeDevice = {
      id: `cpe-${Date.now()}`,
      serialNumber: sn,
      oui: sn.slice(0, 6).replace(/[^A-F0-9]/g, '0').padEnd(6, '0'),
      vendor: newVendor.trim() || 'Huawei',
      model: newModel.trim() || 'ONT',
      firmware: 'Pending Inform',
      subscriberName: sub?.fullName || 'Unassigned CPE',
      pppoeUser: sub?.username || 'pending_user',
      mgmtIp: newIp.trim() || '10.40.0.100',
      rxDbm: -20.0,
      ssid24: `${newVendor}-2.4G`,
      ssid5: `${newVendor}-5G`,
      lastInform: 'Never',
      status: 'Inform Pending',
      queuedAction: 'InitialProvision',
    };
    setCpes((prev) => [created, ...prev]);
    setSelectedCpeId(created.id);
    setNewSerial('');
    setShowAddForm(false);
  }

  function removeCpe(id: string) {
    setCpes((prev) => prev.filter((c) => c.id !== id));
  }

  const generatedSnippet = useMemo(() => {
    const pwdPlaceholder = acsPassword ? '<SESSION_ACS_PASSWORD>' : '<ACS_PASSWORD>';
    const crPwdPlaceholder = connReqPassword ? '<SESSION_CONNREQ_PASSWORD>' : '<CONNREQ_PASSWORD>';

    if (scriptTab === 'xml') {
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:cwmp="urn:dslforum-org:cwmp-1-1">',
        '  <soap:Body>',
        '    <cwmp:SetParameterValues>',
        '      <ParameterList>',
        '        <ParameterValueStruct>',
        '          <Name>InternetGatewayDevice.ManagementServer.URL</Name>',
        `          <Value>${config.acsUrl}</Value>`,
        '        </ParameterValueStruct>',
        '        <ParameterValueStruct>',
        '          <Name>InternetGatewayDevice.ManagementServer.PeriodicInformEnable</Name>',
        '          <Value>true</Value>',
        '        </ParameterValueStruct>',
        '        <ParameterValueStruct>',
        '          <Name>InternetGatewayDevice.ManagementServer.PeriodicInformInterval</Name>',
        `          <Value>${config.informIntervalSec}</Value>`,
        '        </ParameterValueStruct>',
        '        <ParameterValueStruct>',
        '          <Name>InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.SSID</Name>',
        `          <Value>${selectedCpe.ssid24}</Value>`,
        '        </ParameterValueStruct>',
        '        <ParameterValueStruct>',
        '          <Name>InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.SSID</Name>',
        `          <Value>${selectedCpe.ssid5}</Value>`,
        '        </ParameterValueStruct>',
        '      </ParameterList>',
        `      <ParameterKey>optiroute-${selectedCpe.serialNumber}</ParameterKey>`,
        '    </cwmp:SetParameterValues>',
        '  </soap:Body>',
        '</soap:Envelope>',
      ].join('\n');
    }

    if (scriptTab === 'genie') {
      const deviceId = encodeURIComponent(`${selectedCpe.oui}-${selectedCpe.model}-${selectedCpe.serialNumber}`);
      return [
        `# Queue Wi-Fi + ACS Inform push via ${config.engine} NBI API`,
        `curl -X POST "${config.nbiUrl.replace(/\/+$/, '')}/devices/${deviceId}/tasks?connection_request" \\`,
        '  -H "Content-Type: application/json" \\',
        `  -d '{"name":"setParameterValues","parameterValues":[`,
        `    ["InternetGatewayDevice.ManagementServer.PeriodicInformInterval",${config.informIntervalSec},"xsd:unsignedInt"],`,
        `    ["InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.SSID","${selectedCpe.ssid24}","xsd:string"],`,
        `    ["InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.SSID","${selectedCpe.ssid5}","xsd:string"]`,
        '  ]}\'',
        '',
        `# Trigger remote ONT reboot`,
        `curl -X POST "${config.nbiUrl.replace(/\/+$/, '')}/devices/${deviceId}/tasks?connection_request" \\`,
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"name":"reboot"}\'',
      ].join('\n');
    }

    if (scriptTab === 'docker') {
      return [
        '# Optional GenieACS Server Stack (runs alongside OptiRoute on your local Linux server)',
        'services:',
        '  mongo:',
        '    image: mongo:6',
        '    restart: unless-stopped',
        '    volumes:',
        '      - genieacs_mongo:/data/db',
        '  genieacs:',
        '    image: drumsergio/genieacs:latest',
        '    restart: unless-stopped',
        '    depends_on: [mongo]',
        '    ports:',
        '      - "7547:7547"   # TR-069 CWMP Inform from ONTs',
        '      - "127.0.0.1:7557:7557"  # NBI API (keep private!)',
        '      - "127.0.0.1:7567:7567"  # File Server (firmware)',
        '      - "127.0.0.1:3002:3000"  # GenieACS Web UI (SSH tunnel)',
        '    environment:',
        '      MONGODB_CONNECTION_URL: mongodb://mongo:27017/genieacs',
        'volumes:',
        '  genieacs_mongo:',
      ].join('\n');
    }

    // Vendor OLT TR-069 enable CLI
    if (oltVendor === 'zte') {
      return [
        `! ZTE C300/C320/C600 — Enable TR-069 ACS (${activeDevice.hostname})`,
        'configure terminal',
        `pon-onu-mng gpon-onu_1/1/1:1`,
        `  tr069-mgmt 1 acs ${config.acsUrl} validate basic username ${config.acsUsername} password ${pwdPlaceholder}`,
        `  tr069-mgmt 1 tag pri 0 vlan ${config.mgmtVlanId}`,
        `  tr069-mgmt 1 inform-interval ${config.informIntervalSec}`,
        `  tr069-mgmt 1 state unlock`,
        'exit',
        'write',
      ].join('\n');
    }
    if (oltVendor === 'fiberhome') {
      return [
        `# FiberHome AN5516 — TR-069 Management VLAN ${config.mgmtVlanId}`,
        `cd gpononu`,
        `set wancfg slot 1 pon 1 onu 1 mode route type tr069 vlan ${config.mgmtVlanId} cos 0 dhcp`,
        `set tr069_acs slot 1 pon 1 onu 1 url ${config.acsUrl} user ${config.acsUsername} pass ${pwdPlaceholder}`,
        `set tr069_inform slot 1 pon 1 onu 1 enable interval ${config.informIntervalSec}`,
      ].join('\n');
    }
    if (oltVendor === 'vsol') {
      return [
        `! V-SOL GPON/EPON OLT — TR-069 ACS Push`,
        'configure terminal',
        `interface gpon 0/1`,
        `  onu 1 profile tr069 url ${config.acsUrl} username ${config.acsUsername} password ${pwdPlaceholder} interval ${config.informIntervalSec}`,
        `  onu 1 tr069 vlan ${config.mgmtVlanId}`,
        'exit',
      ].join('\n');
    }
    if (oltVendor === 'mikrotik') {
      return [
        `# MikroTik RouterOS v7 — Enable TR-069 Client (ACS Management)`,
        `/tr069-client set enabled=yes acs-url="${config.acsUrl}" username="${config.acsUsername}" password="${pwdPlaceholder}" \\`,
        `  periodic-inform-enabled=yes periodic-inform-interval=00:05:00 \\`,
        `  connection-request-port=${config.connReqPort} connection-request-username="connreq" connection-request-password="${crPwdPlaceholder}"`,
        `/ip firewall filter add chain=input protocol=tcp dst-port=${config.connReqPort} src-address=10.40.0.0/16 action=accept comment="Allow TR-069 ACS ConnReq"`,
      ].join('\n');
    }
    return [
      `# Huawei MA5608T/MA5800 — TR-069 Server Profile (${activeDevice.hostname})`,
      'system-view',
      `ont tr069-server-profile add profile-name "OptiRoute-ACS" url "${config.acsUrl}" user "${config.acsUsername}" "${pwdPlaceholder}" auth-realm "acs"`,
      `ont-lineprofile gpon profile-name "GPON-TR069"`,
      `  gem mapping 1 0 vlan ${config.mgmtVlanId}`,
      'commit',
      `interface gpon 0/1`,
      `  ont tr069-server-config 0 1 profile-name "OptiRoute-ACS"`,
      'quit',
      'save',
    ].join('\n');
  }, [acsPassword, activeDevice.hostname, config, connReqPassword, oltVendor, scriptTab, selectedCpe]);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Hero Banner */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 md:p-7 flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Sliders className="w-3.5 h-3.5" />
            CWMP / Auto-Configuration Server
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            TR-069 / ACS Device Management
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Configure your GenieACS / OpenACS / FreeCWMP server, manage ONT &amp; CPE fleets across Huawei, ZTE, FiberHome, V-SOL, and MikroTik, queue remote Wi-Fi / firmware / reboot tasks, and export ready-to-run TR-069 provisioning scripts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Register CPE / ONT
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Managed CPEs</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{config.engine} · CWMP {config.cwmpVersion}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Online Inform</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-emerald-700 tabular-nums">{stats.online}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Interval {config.informIntervalSec}s</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Queued RPC Tasks</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-blue-700 tabular-nums">{stats.queued}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Pending next Inform</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Optical Watch (&lt;-25 dBm)</div>
          <div className="mt-1 text-2xl font-semibold font-mono text-amber-700 tabular-nums">{stats.lowSignal}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">VLAN {config.mgmtVlanId} Mgmt</div>
        </div>
      </div>

      {/* Add CPE Form */}
      {showAddForm && (
        <form onSubmit={handleAddCpe} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs items-end">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">ONT Serial Number *</span>
            <input required value={newSerial} onChange={(e) => setNewSerial(e.target.value)} placeholder="HWTC12345678" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Vendor</span>
            <input value={newVendor} onChange={(e) => setNewVendor(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Model</span>
            <input value={newModel} onChange={(e) => setNewModel(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Subscriber</span>
            <select value={newSubId} onChange={(e) => setNewSubId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
              <option value="">Unassigned</option>
              {subscribers.map((s) => (
                <option key={s.id} value={s.id}>{s.fullName}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">TR-069 Mgmt IP</span>
            <input value={newIp} onChange={(e) => setNewIp(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <button type="submit" className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-md cursor-pointer">
            Add CPE
          </button>
        </form>
      )}

      {/* ACS Server Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-slate-800" />
            <h2 className="text-sm font-semibold text-slate-900">ACS Server Settings</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            Passwords stay in session memory only
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">ACS Engine</span>
            <select value={config.engine} onChange={(e) => setConfig({ ...config, engine: e.target.value as AcsEngine })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
              <option value="GenieACS">GenieACS</option>
              <option value="OpenACS">OpenACS</option>
              <option value="FreeCWMP">FreeCWMP</option>
              <option value="Huawei eSight">Huawei eSight</option>
            </select>
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-medium text-slate-700">TR-069 ACS Inform URL</span>
            <input value={config.acsUrl} onChange={(e) => setConfig({ ...config, acsUrl: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Mgmt VLAN ID</span>
            <input type="number" value={config.mgmtVlanId} onChange={(e) => setConfig({ ...config, mgmtVlanId: Number(e.target.value) || 400 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="font-medium text-slate-700">NBI API Endpoint (Private)</span>
            <input value={config.nbiUrl} onChange={(e) => setConfig({ ...config, nbiUrl: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">ACS Username</span>
            <input value={config.acsUsername} onChange={(e) => setConfig({ ...config, acsUsername: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">ACS Password (Session Only)</span>
            <input type="password" value={acsPassword} onChange={(e) => setAcsPassword(e.target.value)} autoComplete="new-password" placeholder="Not stored in browser" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Inform Interval (sec)</span>
            <input type="number" value={config.informIntervalSec} onChange={(e) => setConfig({ ...config, informIntervalSec: Number(e.target.value) || 300 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Conn. Request Port</span>
            <input type="number" value={config.connReqPort} onChange={(e) => setConfig({ ...config, connReqPort: Number(e.target.value) || 7547 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">STUN Server (Behind NAT)</span>
            <input value={config.stunServer} onChange={(e) => setConfig({ ...config, stunServer: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">ConnReq Secret (Session Only)</span>
            <input type="password" value={connReqPassword} onChange={(e) => setConnReqPassword(e.target.value)} autoComplete="new-password" placeholder="Not stored in browser" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
          </label>
        </div>
      </section>

      {/* Fleet Table + Script Exporter */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Router className="w-4 h-4 text-slate-700" />
              CPE / ONT Device Fleet
            </h2>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search serial, model, user..." className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md w-56" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Serial / Model</th>
                  <th className="px-4 py-2.5 font-semibold">Subscriber</th>
                  <th className="px-4 py-2.5 font-semibold">Rx dBm</th>
                  <th className="px-4 py-2.5 font-semibold">Status / Queue</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Remote Task</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCpes.map((cpe) => {
                  const selected = cpe.id === selectedCpe.id;
                  return (
                    <tr
                      key={cpe.id}
                      onClick={() => setSelectedCpeId(cpe.id)}
                      className={`cursor-pointer transition-colors ${selected ? 'bg-slate-100/90' : 'hover:bg-slate-50'}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{cpe.serialNumber}</div>
                        <div className="text-[11px] text-slate-500">{cpe.vendor} {cpe.model} · {cpe.mgmtIp}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{cpe.subscriberName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{cpe.pppoeUser}</div>
                      </td>
                      <td className={`px-4 py-3 font-mono font-semibold tabular-nums ${cpe.rxDbm < -25 ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {cpe.rxDbm.toFixed(1)}
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold ${cpe.status === 'Online' ? 'text-emerald-700' : cpe.status === 'Offline' ? 'text-red-700' : 'text-amber-700'}`}>
                          {cpe.status}
                        </div>
                        <div className="text-[11px] text-slate-500">Task: {cpe.queuedAction}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => queueCpeAction(cpe.id, 'PushWiFi', 'Online')} title="Queue Wi-Fi Push" className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer">
                            <Wifi className="w-3.5 h-3.5 text-sky-700" />
                          </button>
                          <button type="button" onClick={() => queueCpeAction(cpe.id, 'Reboot', 'Inform Pending')} title="Queue Reboot" className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer">
                            <RefreshCw className="w-3.5 h-3.5 text-amber-700" />
                          </button>
                          <button type="button" onClick={() => removeCpe(cpe.id)} title="Remove CPE" className="p-1.5 rounded border border-slate-200 hover:bg-red-50 cursor-pointer">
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
              {([['olt', 'OLT CLI'], ['genie', 'NBI API'], ['xml', 'CWMP XML'], ['docker', 'ACS Stack']] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setScriptTab(id)} className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${scriptTab === id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => void copyText('acs', generatedSnippet)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-200 border border-slate-700 rounded hover:text-white cursor-pointer">
                {copiedId === 'acs' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedId === 'acs' ? 'Copied' : 'Copy'}
              </button>
              <button type="button" onClick={() => downloadTextFile(`tr069-${selectedCpe.serialNumber}.${scriptTab === 'xml' ? 'xml' : scriptTab === 'docker' ? 'yml' : 'txt'}`, generatedSnippet)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-white bg-emerald-700 hover:bg-emerald-600 rounded cursor-pointer">
                <Download className="w-3 h-3" />
              </button>
            </div>
          </div>

          {scriptTab === 'olt' && (
            <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-1.5 text-[11px]">
              <Terminal className="w-3.5 h-3.5 text-slate-500 mr-1" />
              {(['huawei', 'zte', 'fiberhome', 'vsol', 'mikrotik'] as const).map((v) => (
                <button key={v} type="button" onClick={() => setOltVendor(v)} className={`px-2 py-0.5 rounded capitalize cursor-pointer ${oltVendor === v ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}>
                  {v}
                </button>
              ))}
            </div>
          )}

          <pre className="p-4 bg-slate-950 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed flex-1 min-h-[340px]">
            {generatedSnippet}
          </pre>
        </section>
      </div>
    </div>
  );
}
