import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  KeyRound,
  Plus,
  RefreshCw,
  Router,
  Search,
  Send,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import {
  AutofindOnt,
  NetworkDevice,
  OntClientRouterDetails,
  OntPushProtocol,
  OntRecord,
  OntWanMode,
  OntWifiConfig,
  ServicePortRecord,
} from '../types/network';
import {
  buildOntDeleteCli,
  buildOntResetCli,
} from '../utils/cliEngine';
import {
  buildAllOltBrandsBundle,
  buildCustomerHandoverText,
  buildMultiBrandOltFullPushCli,
  buildOntWifiAndRouterPushCli,
  generateStrongWifiPassword,
  MULTI_BRAND_OLT_PROFILES,
  MultiBrandOltId,
  ONT_CLIENT_BRAND_PRESETS,
  resolveDefaultOltBrandId,
} from '../utils/ontProvisioningEngine';

interface OntManagerProps {
  device: NetworkDevice;
  onRegisterOnt: (
    ont: OntRecord,
    servicePort: ServicePortRecord | null,
    autofindId: string | null,
    cliCommands: string[]
  ) => void;
  onUpdateOntProvisioning: (ont: OntRecord, cliCommands: string[]) => void;
  onDeleteOnt: (ont: OntRecord, cliCommands: string[]) => void;
  onRebootOnt: (ont: OntRecord, cliCommands: string[]) => void;
  onRefreshAutofind: () => void;
}

interface SecretFieldProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  compact?: boolean;
}

function SecretField({ value, onChange, placeholder, compact }: SecretFieldProps) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full pl-3 pr-9 py-2 font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        {shown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function createDefaultWifi(baseLabel: string): OntWifiConfig {
  const clean = baseLabel.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 18) || 'OptiFiber';
  return {
    enabled24g: true,
    ssid24g: `${clean}_2.4G`,
    password24g: 'Opti24#2026',
    channel24g: 'Auto',
    security24g: 'WPA2-PSK',
    enabled5g: true,
    ssid5g: `${clean}_5G`,
    password5g: 'Opti5G#2026',
    channel5g: '36',
    bandwidth5g: '80MHz',
    security5g: 'WPA2/WPA3-SAE',
    pushMethod: 'both',
  };
}

function createDefaultClientRouter(
  brandPreset = ONT_CLIENT_BRAND_PRESETS[0],
  customerLabel = 'CUST-2040'
): OntClientRouterDetails {
  const slug = customerLabel.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'sub2040';
  return {
    cpeBrand: brandPreset.brand,
    cpeModel: brandPreset.defaultModel,
    wanMode: 'pppoe',
    pppoeUsername: `${slug}@optiroute.isp`,
    pppoePassword: 'ChangeMe#2040',
    staticIp: '100.64.10.20',
    staticMask: '255.255.255.0',
    staticGateway: '100.64.10.1',
    natEnabled: true,
    lanGatewayIp: brandPreset.defaultLanIp,
    webLoginUrl: brandPreset.defaultWebUrl,
    webAdminUser: brandPreset.defaultAdminUser,
    webAdminPassword: 'ChangeAdmin#2040',
    remoteMgmtEnabled: true,
    remoteMgmtPort: 8080,
    tr069AcsUrl: 'http://acs.optiroute.local:7547/cwmp',
    customerName: '',
    customerPhone: '',
    installAddress: '',
  };
}

export function OntManager({
  device,
  onRegisterOnt,
  onUpdateOntProvisioning,
  onDeleteOnt,
  onRebootOnt,
  onRefreshAutofind,
}: OntManagerProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Online' | 'Offline' | 'LOS'>('All');
  const [formSection, setFormSection] = useState<'pon' | 'wifi' | 'router'>('pon');
  const [copiedPreview, setCopiedPreview] = useState(false);

  // Registration & PON state
  const [selectedAutofindId, setSelectedAutofindId] = useState<string | null>(null);
  const [targetOltBrandId, setTargetOltBrandId] = useState<MultiBrandOltId>(() =>
    resolveDefaultOltBrandId(device.vendor, device.cliDialect)
  );
  const [slot, setSlot] = useState('1');
  const [port, setPort] = useState('0');
  const [sn, setSn] = useState('48575443A7B9C301');
  const [model, setModel] = useState('EG8145V5');
  const [description, setDescription] = useState('CUST-2040-NewFiber');
  const [lineProfileId, setLineProfileId] = useState(
    String(device.ontProfiles.find((p) => p.kind === 'line')?.id ?? 10)
  );
  const [srvProfileId, setSrvProfileId] = useState(
    String(device.ontProfiles.find((p) => p.kind === 'service')?.id ?? 10)
  );
  const [createServicePort, setCreateServicePort] = useState(true);
  const [serviceVlan, setServiceVlan] = useState(
    String(device.vlans.find((v) => v.type === 'smart')?.id ?? 100)
  );
  const [gemPort, setGemPort] = useState('1');
  const [pushWifiOnRegister, setPushWifiOnRegister] = useState(true);
  const [samePasswordFor5g, setSamePasswordFor5g] = useState(false);

  // Wi-Fi 2.4G / 5G & Client-Site Router Login state
  const [wifi, setWifi] = useState<OntWifiConfig>(() => createDefaultWifi('NewFiber'));
  const [clientRouter, setClientRouter] = useState<OntClientRouterDetails>(() => {
    const initialPreset =
      ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === device.vendor) ??
      ONT_CLIENT_BRAND_PRESETS[0];
    return createDefaultClientRouter(initialPreset, 'CUST2040');
  });
  const [formError, setFormError] = useState('');

  // Registered ONT Client Detail & Live Push Modal state
  const [inspectOnt, setInspectOnt] = useState<OntRecord | null>(null);
  const [editWifi, setEditWifi] = useState<OntWifiConfig | null>(null);
  const [editRouter, setEditRouter] = useState<OntClientRouterDetails | null>(null);
  const [editOltBrandId, setEditOltBrandId] = useState<MultiBrandOltId>(() =>
    resolveDefaultOltBrandId(device.vendor, device.cliDialect)
  );
  const [showInspectSecrets, setShowInspectSecrets] = useState(false);
  const [copiedHandover, setCopiedHandover] = useState(false);
  const [copiedPushCli, setCopiedPushCli] = useState(false);
  const [inspectError, setInspectError] = useState('');

  useEffect(() => {
    setTargetOltBrandId(resolveDefaultOltBrandId(device.vendor, device.cliDialect));
  }, [device.id, device.vendor, device.cliDialect]);

  const lineProfiles = device.ontProfiles.filter((p) => p.kind === 'line');
  const srvProfiles = device.ontProfiles.filter((p) => p.kind === 'service');

  // Determine next available ONT ID on the chosen F/S/P
  const existingIdsOnPort = device.onts
    .filter((o) => o.slot === Number(slot) && o.port === Number(port))
    .map((o) => o.ontId);
  let nextOntId = 0;
  while (existingIdsOnPort.includes(nextOntId)) {
    nextOntId++;
  }

  const nextServicePortIdx =
    device.servicePorts.reduce((max, sp) => Math.max(max, sp.index), 9) + 1;

  const activeOltProfile =
    MULTI_BRAND_OLT_PROFILES.find((p) => p.id === targetOltBrandId) ??
    MULTI_BRAND_OLT_PROFILES[0];
  const defaultFrame = activeOltProfile.defaultFrame;
  const effectiveWifi: OntWifiConfig = samePasswordFor5g
    ? { ...wifi, password5g: wifi.password24g }
    : wifi;

  const provisionInputBase = {
    slot: Number(slot),
    port: Number(port),
    ontId: nextOntId,
    sn: sn.trim().toUpperCase(),
    model: model.trim() || clientRouter.cpeModel || 'ONT',
    description: description.trim() || `ONT-${nextOntId}`,
    lineProfileId: Number(lineProfileId),
    srvProfileId: Number(srvProfileId),
    createServicePort,
    servicePortIdx: nextServicePortIdx,
    serviceVlan: Number(serviceVlan),
    gemPort: Number(gemPort),
    includeWifiAndRouter: pushWifiOnRegister,
    wifi: effectiveWifi,
    clientRouter,
  };

  const fullCliPreview = buildMultiBrandOltFullPushCli({
    ...provisionInputBase,
    oltBrandId: targetOltBrandId,
    frame: defaultFrame,
  });

  function downloadTextFile(filename: string, content: string) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleSelectClientBrand(brandName: string) {
    const preset = ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === brandName);
    if (!preset) return;
    setModel(preset.defaultModel);
    setClientRouter((prev) => ({
      ...prev,
      cpeBrand: preset.brand,
      cpeModel: preset.defaultModel,
      lanGatewayIp: preset.defaultLanIp,
      webLoginUrl: preset.defaultWebUrl,
      webAdminUser: preset.defaultAdminUser,
    }));
  }

  function populateFromAutofind(af: AutofindOnt) {
    const suffix = af.sn.slice(-4);
    setSelectedAutofindId(af.id);
    setSlot(String(af.slot));
    setPort(String(af.port));
    setSn(af.sn);
    setModel(af.equipmentId);
    setDescription(`CUST-${af.equipmentId}-${suffix}`);
    setWifi((prev) => ({
      ...prev,
      ssid24g: `OptiFiber_${suffix}_2.4G`,
      ssid5g: `OptiFiber_${suffix}_5G`,
    }));
    setClientRouter((prev) => ({
      ...prev,
      cpeModel: af.equipmentId,
      pppoeUsername: `sub${suffix.toLowerCase()}@optiroute.isp`,
    }));
    setFormError('');
  }

  function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedSn = sn.trim().toUpperCase();
    if (cleanedSn.length < 8) {
      setFormError('GPON/EPON Serial Number must be at least 8 characters.');
      setFormSection('pon');
      return;
    }
    if (device.onts.some((o) => o.sn === cleanedSn)) {
      setFormError(`ONT with SN ${cleanedSn} is already registered.`);
      setFormSection('pon');
      return;
    }
    if (pushWifiOnRegister) {
      if (effectiveWifi.enabled24g && effectiveWifi.password24g.length < 8) {
        setFormError('2.4 GHz Wi-Fi password must be at least 8 characters (WPA2/WPA3).');
        setFormSection('wifi');
        return;
      }
      if (effectiveWifi.enabled5g && effectiveWifi.password5g.length < 8) {
        setFormError('5 GHz Wi-Fi password must be at least 8 characters (WPA2/WPA3).');
        setFormSection('wifi');
        return;
      }
    }

    setFormError('');
    const newOnt: OntRecord = {
      id: `ont-${defaultFrame}-${slot}-${port}-${nextOntId}-${Date.now()}`,
      frame: defaultFrame,
      slot: Number(slot),
      port: Number(port),
      ontId: nextOntId,
      sn: cleanedSn,
      model: model.trim() || clientRouter.cpeModel || 'ONT',
      description: description.trim() || `ONT-${nextOntId}`,
      status: 'Online',
      rxPowerDbm: Number((-17.5 - Math.random() * 4.2).toFixed(2)),
      txPowerDbm: Number((2.1 + Math.random() * 0.5).toFixed(2)),
      distanceM: Math.floor(450 + Math.random() * 2400),
      lineProfileId: Number(lineProfileId),
      srvProfileId: Number(srvProfileId),
      serviceVlan: createServicePort ? Number(serviceVlan) : null,
      gemPort: Number(gemPort),
      wifi: pushWifiOnRegister ? effectiveWifi : undefined,
      clientRouter: {
        ...clientRouter,
        cpeModel: clientRouter.cpeModel.trim() || model.trim() || 'ONT',
      },
    };

    const newServicePort: ServicePortRecord | null = createServicePort
      ? {
          index: nextServicePortIdx,
          vlanId: Number(serviceVlan),
          fsp: `${defaultFrame}/${slot}/${port}`,
          ontId: nextOntId,
          gemPort: Number(gemPort),
          userVlan: Number(serviceVlan),
          tagTransform: 'translate',
          state: 'Up',
        }
      : null;

    onRegisterOnt(newOnt, newServicePort, selectedAutofindId, fullCliPreview);
    setSelectedAutofindId(null);
    setSn('48575443' + Math.random().toString(16).slice(2, 10).toUpperCase());
  }

  function openInspectModal(ont: OntRecord) {
    const preset =
      ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === ont.clientRouter?.cpeBrand) ??
      ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === device.vendor) ??
      ONT_CLIENT_BRAND_PRESETS[0];

    setInspectOnt(ont);
    setEditWifi(
      ont.wifi ? { ...ont.wifi } : createDefaultWifi(ont.description)
    );
    setEditRouter(
      ont.clientRouter
        ? { ...ont.clientRouter }
        : {
            ...createDefaultClientRouter(preset, ont.description),
            cpeModel: ont.model,
          }
    );
    setEditOltBrandId(resolveDefaultOltBrandId(device.vendor, device.cliDialect));
    setShowInspectSecrets(false);
    setInspectError('');
  }

  const editOltProfile =
    MULTI_BRAND_OLT_PROFILES.find((p) => p.id === editOltBrandId) ??
    MULTI_BRAND_OLT_PROFILES[0];

  function buildInspectBrandPushCli(
    ont: OntRecord,
    wifiCfg: OntWifiConfig,
    routerCfg: OntClientRouterDetails
  ): string[] {
    const commentPrefix = editOltProfile.fileExt === 'rsc' ? '#' : '!';
    const body = buildOntWifiAndRouterPushCli({
      dialect: editOltProfile.dialect,
      frame: ont.frame,
      slot: ont.slot,
      port: ont.port,
      ontId: ont.ontId,
      sn: ont.sn,
      serviceVlan: ont.serviceVlan ?? Number(serviceVlan) ?? 100,
      wifi: wifiCfg,
      clientRouter: routerCfg,
    });
    return [
      `${commentPrefix} === Target OLT: ${editOltProfile.brand} (${editOltProfile.models}) ===`,
      ...body,
      `${commentPrefix} Save configuration: ${editOltProfile.saveCommand}`,
      editOltProfile.saveCommand,
    ];
  }

  function handleApplyInspectPush(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectOnt || !editWifi || !editRouter) return;
    if (editWifi.enabled24g && editWifi.password24g.length < 8) {
      setInspectError('2.4 GHz Wi-Fi password must be at least 8 characters.');
      return;
    }
    if (editWifi.enabled5g && editWifi.password5g.length < 8) {
      setInspectError('5 GHz Wi-Fi password must be at least 8 characters.');
      return;
    }

    const pushCli = buildInspectBrandPushCli(inspectOnt, editWifi, editRouter);

    const updatedOnt: OntRecord = {
      ...inspectOnt,
      model: editRouter.cpeModel || inspectOnt.model,
      wifi: editWifi,
      clientRouter: editRouter,
    };

    onUpdateOntProvisioning(updatedOnt, pushCli);
    setInspectOnt(updatedOnt);
    setInspectError('');
  }

  async function copyText(text: string, setter: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      window.setTimeout(() => setter(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const filteredOnts = device.onts.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.sn.toLowerCase().includes(q) ||
      o.description.toLowerCase().includes(q) ||
      o.model.toLowerCase().includes(q) ||
      (o.wifi?.ssid24g.toLowerCase().includes(q) ?? false) ||
      (o.wifi?.ssid5g.toLowerCase().includes(q) ?? false) ||
      (o.clientRouter?.cpeBrand.toLowerCase().includes(q) ?? false) ||
      (o.clientRouter?.pppoeUsername?.toLowerCase().includes(q) ?? false) ||
      (o.clientRouter?.customerName?.toLowerCase().includes(q) ?? false) ||
      `${o.frame}/${o.slot}/${o.port}`.includes(q)
    );
  });

  const activeBrandPreset =
    ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === clientRouter.cpeBrand) ??
    ONT_CLIENT_BRAND_PRESETS[0];

  const editBrandPreset =
    ONT_CLIENT_BRAND_PRESETS.find((b) => b.brand === editRouter?.cpeBrand) ??
    ONT_CLIENT_BRAND_PRESETS[0];

  const inspectPushPreview =
    inspectOnt && editWifi && editRouter
      ? buildInspectBrandPushCli(inspectOnt, editWifi, editRouter)
      : [];

  return (
    <div className="space-y-8">
      {/* Unregistered Autofind Queue */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Autofind Unregistered ONTs ({device.autofindOnts.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Discovered via <span className="font-mono">display ont autofind all</span> · Click Register in GUI to prefill PON, Wi-Fi 2.4G/5G, and Client Router details
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshAutofind}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Run Autofind Query
          </button>
        </div>

        {device.autofindOnts.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No unregistered ONTs detected on GPON ports. Click Run Autofind Query to refresh.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-6">F/S/P</th>
                  <th className="py-2.5 px-4">Serial Number (SN)</th>
                  <th className="py-2.5 px-4">Equipment ID</th>
                  <th className="py-2.5 px-4">Software Version</th>
                  <th className="py-2.5 px-4">Discovered</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {device.autofindOnts.map((af) => (
                  <tr
                    key={af.id}
                    className={
                      selectedAutofindId === af.id
                        ? 'bg-red-50/60'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="py-3 px-6 font-mono font-semibold text-slate-900 tabular-nums">
                      {af.frame}/{af.slot}/{af.port}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-900">{af.sn}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {af.equipmentId} ({af.vendorId})
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {af.softwareVersion}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 tabular-nums">
                      {af.discoveredAt}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => populateFromAutofind(af)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Register in GUI
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ONT Registration, Service-Port, Dual-Band Wi-Fi 2.4G/5G Push & Client Router Login */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              ONT Registration, Service-Port, Wi-Fi 2.4G / 5G &amp; Client Router Login
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Provision PON registration, Service-Port VLAN, Dual-Band Wi-Fi SSID &amp; Password push, and Client-Site Router login details for all brands
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setFormSection('pon')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                formSection === 'pon'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1. PON &amp; Service-Port
            </button>
            <button
              type="button"
              onClick={() => setFormSection('wifi')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                formSection === 'wifi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              2. Wi-Fi 2.4G &amp; 5G Push
            </button>
            <button
              type="button"
              onClick={() => setFormSection('router')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                formSection === 'router'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Router className="w-3.5 h-3.5" />
              3. Client Router Login &amp; WAN
            </button>
          </div>
        </div>

        <form onSubmit={handleRegisterSubmit} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {/* TAB 1: PON & Service-Port */}
            {formSection === 'pon' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Target Multi-Brand OLT CLI ({MULTI_BRAND_OLT_PROFILES.length} OLT Brands Supported)
                  </label>
                  <select
                    value={targetOltBrandId}
                    onChange={(e) => setTargetOltBrandId(e.target.value as MultiBrandOltId)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {MULTI_BRAND_OLT_PROFILES.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.brand} — {profile.models}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      GPON Slot
                    </label>
                    <select
                      value={slot}
                      onChange={(e) => setSlot(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white"
                    >
                      {device.boards
                        .filter((b) => b.role === 'GPON' && b.status !== 'Empty')
                        .map((b) => (
                          <option key={b.slot} value={b.slot}>
                            Slot {defaultFrame}/{b.slot}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      PON Port (0–15)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Assigned ONT ID
                    </label>
                    <input
                      type="text"
                      value={`Auto (#${nextOntId})`}
                      readOnly
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 bg-slate-50 text-slate-600 rounded-md"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ONT Model
                    </label>
                    <input
                      type="text"
                      value={model}
                      onChange={(e) => {
                        setModel(e.target.value);
                        setClientRouter((prev) => ({ ...prev, cpeModel: e.target.value }));
                      }}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ONT Serial Number (sn-auth)
                    </label>
                    <input
                      type="text"
                      value={sn}
                      onChange={(e) => setSn(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Subscriber Description / Tag
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="CUST-ID-Location"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ONT Line Profile
                    </label>
                    <select
                      value={lineProfileId}
                      onChange={(e) => setLineProfileId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      {lineProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          ID {p.id} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      ONT Service Profile
                    </label>
                    <select
                      value={srvProfileId}
                      onChange={(e) => setSrvProfileId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      {srvProfiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          ID {p.id} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Service-Port VLAN translation */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createServicePort}
                      onChange={(e) => setCreateServicePort(e.target.checked)}
                      className="rounded border-slate-300 text-red-700 focus:ring-red-600"
                    />
                    Automatically create GPON Service-Port VLAN translation
                  </label>

                  {createServicePort && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Service VLAN
                        </label>
                        <select
                          value={serviceVlan}
                          onChange={(e) => setServiceVlan(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white"
                        >
                          {device.vlans.map((v) => (
                            <option key={v.id} value={v.id}>
                              VLAN {v.id} ({v.name})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          GEM Port ID
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={128}
                          value={gemPort}
                          onChange={(e) => setGemPort(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Wi-Fi 2.4GHz & 5GHz SSID & Password Push */}
            {formSection === 'wifi' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pushWifiOnRegister}
                      onChange={(e) => setPushWifiOnRegister(e.target.checked)}
                      className="rounded border-slate-300 text-red-700"
                    />
                    Push Wi-Fi 2.4G / 5G &amp; Client Router Login automatically on register
                  </label>

                  <select
                    value={wifi.pushMethod}
                    onChange={(e) =>
                      setWifi((prev) => ({
                        ...prev,
                        pushMethod: e.target.value as OntPushProtocol,
                      }))
                    }
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="both">Push via OLT OMCI CLI + TR-069 ACS</option>
                    <option value="omci-cli">OLT OMCI / Vendor CLI Only</option>
                    <option value="tr069-acs">TR-069 / CWMP ACS Push Only</option>
                  </select>
                </div>

                {/* 2.4 GHz Radio Block */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wifi.enabled24g}
                        onChange={(e) =>
                          setWifi((prev) => ({ ...prev, enabled24g: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-red-700"
                      />
                      2.4 GHz Wi-Fi Radio (Long Range)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const pwd = generateStrongWifiPassword('Wifi24');
                        setWifi((prev) => ({
                          ...prev,
                          password24g: pwd,
                          password5g: samePasswordFor5g ? pwd : prev.password5g,
                        }));
                      }}
                      className="text-[11px] font-medium text-red-700 hover:text-red-900 cursor-pointer"
                    >
                      Generate Strong Key
                    </button>
                  </div>

                  {wifi.enabled24g && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          2.4 GHz SSID Name
                        </label>
                        <input
                          type="text"
                          value={wifi.ssid24g}
                          onChange={(e) =>
                            setWifi((prev) => ({ ...prev, ssid24g: e.target.value }))
                          }
                          placeholder="Customer_Home_2.4G"
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          2.4 GHz Wi-Fi Password (min 8 chars)
                        </label>
                        <SecretField
                          value={wifi.password24g}
                          onChange={(val) =>
                            setWifi((prev) => ({
                              ...prev,
                              password24g: val,
                              password5g: samePasswordFor5g ? val : prev.password5g,
                            }))
                          }
                          placeholder="Enter 2.4G password"
                          compact
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          2.4 GHz Channel
                        </label>
                        <select
                          value={wifi.channel24g}
                          onChange={(e) =>
                            setWifi((prev) => ({ ...prev, channel24g: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          <option value="Auto">Auto (Recommended)</option>
                          <option value="1">Channel 1 (2412 MHz)</option>
                          <option value="6">Channel 6 (2437 MHz)</option>
                          <option value="11">Channel 11 (2462 MHz)</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          2.4 GHz Security
                        </label>
                        <select
                          value={wifi.security24g}
                          onChange={(e) =>
                            setWifi((prev) => ({
                              ...prev,
                              security24g: e.target.value as 'WPA2-PSK' | 'WPA2/WPA3-SAE',
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          <option value="WPA2-PSK">WPA2-PSK (AES)</option>
                          <option value="WPA2/WPA3-SAE">WPA2 / WPA3 Mixed</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5 GHz Radio Block */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wifi.enabled5g}
                        onChange={(e) =>
                          setWifi((prev) => ({ ...prev, enabled5g: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-red-700"
                      />
                      5 GHz Wi-Fi Radio (High Speed AC / Wi-Fi 6)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={samePasswordFor5g}
                        onChange={(e) => setSamePasswordFor5g(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      Use same password as 2.4 GHz
                    </label>
                  </div>

                  {wifi.enabled5g && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          5 GHz SSID Name
                        </label>
                        <input
                          type="text"
                          value={wifi.ssid5g}
                          onChange={(e) =>
                            setWifi((prev) => ({ ...prev, ssid5g: e.target.value }))
                          }
                          placeholder="Customer_Home_5G"
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          5 GHz Wi-Fi Password (min 8 chars)
                        </label>
                        <SecretField
                          value={effectiveWifi.password5g}
                          onChange={(val) => {
                            setSamePasswordFor5g(false);
                            setWifi((prev) => ({ ...prev, password5g: val }));
                          }}
                          placeholder="Enter 5G password"
                          compact
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          5 GHz Channel
                        </label>
                        <select
                          value={wifi.channel5g}
                          onChange={(e) =>
                            setWifi((prev) => ({ ...prev, channel5g: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          <option value="Auto">Auto</option>
                          <option value="36">Channel 36</option>
                          <option value="44">Channel 44</option>
                          <option value="149">Channel 149</option>
                          <option value="157">Channel 157</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Channel Width
                        </label>
                        <select
                          value={wifi.bandwidth5g}
                          onChange={(e) =>
                            setWifi((prev) => ({
                              ...prev,
                              bandwidth5g: e.target.value as '40MHz' | '80MHz',
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          <option value="80MHz">80 MHz (Max Speed)</option>
                          <option value="40MHz">40 MHz (High Stability)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Client-Site Router Login & WAN Details (All Brands) */}
            {formSection === 'router' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Client Router Brand (All Brands)
                    </label>
                    <select
                      value={clientRouter.cpeBrand}
                      onChange={(e) => handleSelectClientBrand(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {ONT_CLIENT_BRAND_PRESETS.map((b) => (
                        <option key={b.id} value={b.brand}>
                          {b.brand}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Client Router / ONT Model ({activeBrandPreset.models.length} Models)
                    </label>
                    <select
                      value={
                        activeBrandPreset.models.includes(clientRouter.cpeModel)
                          ? clientRouter.cpeModel
                          : '__custom__'
                      }
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setClientRouter((prev) => ({ ...prev, cpeModel: '' }));
                          return;
                        }
                        setModel(e.target.value);
                        setClientRouter((prev) => ({ ...prev, cpeModel: e.target.value }));
                      }}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md bg-white"
                    >
                      {activeBrandPreset.models.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                      <option value="__custom__">Custom Model (Type Manually)...</option>
                    </select>
                    {!activeBrandPreset.models.includes(clientRouter.cpeModel) && (
                      <input
                        type="text"
                        value={clientRouter.cpeModel}
                        onChange={(e) => {
                          setModel(e.target.value);
                          setClientRouter((prev) => ({ ...prev, cpeModel: e.target.value }));
                        }}
                        placeholder="Enter custom ONT / Router model..."
                        className="mt-1.5 w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Internet WAN Mode
                    </label>
                    <select
                      value={clientRouter.wanMode}
                      onChange={(e) =>
                        setClientRouter((prev) => ({
                          ...prev,
                          wanMode: e.target.value as OntWanMode,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="pppoe">PPPoE (ISP Username/Pass)</option>
                      <option value="dhcp">DHCP / IPoE Auto</option>
                      <option value="static">Static Public/Private IP</option>
                      <option value="bridge">L2 Transparent Bridge</option>
                    </select>
                  </div>
                </div>

                {/* PPPoE or Static WAN credentials */}
                {clientRouter.wanMode === 'pppoe' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        PPPoE Client Login Username
                      </label>
                      <input
                        type="text"
                        value={clientRouter.pppoeUsername || ''}
                        onChange={(e) =>
                          setClientRouter((prev) => ({
                            ...prev,
                            pppoeUsername: e.target.value,
                          }))
                        }
                        placeholder="cust2040@isp"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 bg-white rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        PPPoE Client Password
                      </label>
                      <SecretField
                        value={clientRouter.pppoePassword || ''}
                        onChange={(val) =>
                          setClientRouter((prev) => ({ ...prev, pppoePassword: val }))
                        }
                        placeholder="PPPoE password"
                        compact
                      />
                    </div>
                  </div>
                )}

                {clientRouter.wanMode === 'static' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Static WAN IP
                      </label>
                      <input
                        type="text"
                        value={clientRouter.staticIp || ''}
                        onChange={(e) =>
                          setClientRouter((prev) => ({ ...prev, staticIp: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 bg-white rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Subnet Mask
                      </label>
                      <input
                        type="text"
                        value={clientRouter.staticMask || ''}
                        onChange={(e) =>
                          setClientRouter((prev) => ({ ...prev, staticMask: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 bg-white rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Default Gateway
                      </label>
                      <input
                        type="text"
                        value={clientRouter.staticGateway || ''}
                        onChange={(e) =>
                          setClientRouter((prev) => ({
                            ...prev,
                            staticGateway: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 bg-white rounded-md"
                      />
                    </div>
                  </div>
                )}

                {/* Client Router Web Admin Login & Management */}
                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      LAN Gateway IP
                    </label>
                    <input
                      type="text"
                      value={clientRouter.lanGatewayIp}
                      onChange={(e) =>
                        setClientRouter((prev) => ({
                          ...prev,
                          lanGatewayIp: e.target.value,
                          webLoginUrl: `http://${e.target.value}`,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Router Web Login URL
                    </label>
                    <input
                      type="text"
                      value={clientRouter.webLoginUrl}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, webLoginUrl: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Router Web Username
                    </label>
                    <input
                      type="text"
                      value={clientRouter.webAdminUser}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, webAdminUser: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Router Web Password
                    </label>
                    <SecretField
                      value={clientRouter.webAdminPassword}
                      onChange={(val) =>
                        setClientRouter((prev) => ({ ...prev, webAdminPassword: val }))
                      }
                      placeholder="Router admin pass"
                      compact
                    />
                  </div>
                </div>

                {/* Remote Management, TR-069 & Customer Site Details */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      TR-069 / ACS Server URL
                    </label>
                    <input
                      type="text"
                      value={clientRouter.tr069AcsUrl || ''}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, tr069AcsUrl: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Remote Web Port
                    </label>
                    <input
                      type="number"
                      min={80}
                      max={65535}
                      value={clientRouter.remoteMgmtPort}
                      onChange={(e) =>
                        setClientRouter((prev) => ({
                          ...prev,
                          remoteMgmtPort: Number(e.target.value) || 8080,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clientRouter.remoteMgmtEnabled}
                        onChange={(e) =>
                          setClientRouter((prev) => ({
                            ...prev,
                            remoteMgmtEnabled: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-red-700"
                      />
                      Allow Remote WAN Web Login
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Customer Full Name
                    </label>
                    <input
                      type="text"
                      value={clientRouter.customerName || ''}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, customerName: e.target.value }))
                      }
                      placeholder="e.g. Rohan Mehta"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Phone / Account ID
                    </label>
                    <input
                      type="text"
                      value={clientRouter.customerPhone || ''}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, customerPhone: e.target.value }))
                      }
                      placeholder="+91-98xxx-xxxxx"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Client Site Address
                    </label>
                    <input
                      type="text"
                      value={clientRouter.installAddress || ''}
                      onChange={(e) =>
                        setClientRouter((prev) => ({ ...prev, installAddress: e.target.value }))
                      }
                      placeholder="Flat / Building / Street"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              </div>
            )}

            {formError && <p className="text-xs font-medium text-red-700">{formError}</p>}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
              <div className="text-[11px] text-slate-500">
                2.4G: <span className="font-mono text-slate-800">{effectiveWifi.enabled24g ? effectiveWifi.ssid24g : 'Off'}</span> · 5G:{' '}
                <span className="font-mono text-slate-800">{effectiveWifi.enabled5g ? effectiveWifi.ssid5g : 'Off'}</span> · Router:{' '}
                <span className="font-mono text-slate-800">{clientRouter.cpeBrand}</span>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Authorize ONT, Push Wi-Fi &amp; Save Client Login
              </button>
            </div>
          </div>

          {/* Right Panel: Live Multi-Brand OLT CLI + TR-069 Push Preview */}
          <div className="lg:col-span-5 bg-slate-950 rounded-md p-4 border border-slate-800 flex flex-col justify-between max-h-[600px]">
            <div className="min-h-0 flex flex-col">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    Generated Multi-Brand CLI &amp; TR-069 Push — {activeOltProfile.brand}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                    {activeOltProfile.models}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void copyText(fullCliPreview.join('\n'), setCopiedPreview)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded whitespace-nowrap cursor-pointer"
                  >
                    {copiedPreview ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedPreview ? 'Copied' : 'Copy CLI'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${activeOltProfile.id}-ont-${nextOntId}.${activeOltProfile.fileExt}`,
                        fullCliPreview.join('\n')
                      )
                    }
                    title={`Download ${activeOltProfile.brand} script (.${activeOltProfile.fileExt})`}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    .{activeOltProfile.fileExt}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `optiroute-all-${MULTI_BRAND_OLT_PROFILES.length}-olt-brands-${
                          sn.trim().toUpperCase() || 'ont'
                        }.txt`,
                        buildAllOltBrandsBundle(provisionInputBase)
                      )
                    }
                    title="Export complete CLI & TR-069 bundle for all 15 OLT brands"
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-200 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800/80 rounded whitespace-nowrap cursor-pointer"
                  >
                    <FileDown className="w-3 h-3" />
                    All {MULTI_BRAND_OLT_PROFILES.length} OLTs
                  </button>
                </div>
              </div>

              {/* Always-Visible Multi-Brand OLT Switcher (15 OLT Brands) */}
              <div className="mb-3 pb-2.5 border-b border-slate-800">
                <div className="flex flex-wrap gap-1">
                  {MULTI_BRAND_OLT_PROFILES.map((profile) => {
                    const selected = profile.id === targetOltBrandId;
                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => setTargetOltBrandId(profile.id)}
                        title={`${profile.brand} (${profile.models})`}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                          selected
                            ? 'bg-red-700 text-white'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                        }`}
                      >
                        {profile.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <pre className="text-[11px] font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap break-all overflow-y-auto pr-1">
                {fullCliPreview.join('\n')}
              </pre>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between gap-2">
              <span className="font-mono tabular-nums">
                PON {defaultFrame}/{slot}/{port} · ONT #{nextOntId}
              </span>
              <span className="font-mono truncate">
                {activeOltProfile.shortName} OLT → {clientRouter.cpeBrand} ({clientRouter.wanMode.toUpperCase()})
              </span>
            </div>
          </div>
        </form>
      </section>

      {/* Registered ONTs & Client-Site Router Directory */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Registered ONTs &amp; Client-Site Routers ({filteredOnts.length})
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['All', 'Online', 'Offline', 'LOS'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SN, SSID, customer, brand, PPPoE..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">F/S/P : ID</th>
                <th className="py-3 px-4">Serial &amp; Customer</th>
                <th className="py-3 px-4">Client Router &amp; WAN Login</th>
                <th className="py-3 px-4">Wi-Fi 2.4G / 5G SSIDs</th>
                <th className="py-3 px-4">State &amp; Rx</th>
                <th className="py-3 px-4 text-right">VLAN</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredOnts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500">
                    No ONTs match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredOnts.map((ont) => (
                  <tr key={ont.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {ont.frame}/{ont.slot}/{ont.port} : {ont.ontId}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-medium text-slate-900">{ont.sn}</div>
                      <div className="text-slate-600 text-[11px] mt-0.5">
                        {ont.description}
                        {ont.clientRouter?.customerName
                          ? ` · ${ont.clientRouter.customerName}`
                          : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {ont.clientRouter?.cpeBrand ?? device.vendor}{' '}
                        <span className="font-mono text-slate-600">
                          {ont.clientRouter?.cpeModel ?? ont.model}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {ont.clientRouter
                          ? `${ont.clientRouter.wanMode.toUpperCase()} · ${
                              ont.clientRouter.pppoeUsername || ont.clientRouter.lanGatewayIp
                            }`
                          : `LP ${ont.lineProfileId} / SP ${ont.srvProfileId}`}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700">
                      <div>
                        2.4G:{' '}
                        <span className="text-slate-900 font-medium">
                          {ont.wifi?.enabled24g ? ont.wifi.ssid24g : '--'}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        5G:{' '}
                        <span className="text-slate-800">
                          {ont.wifi?.enabled5g ? ont.wifi.ssid5g : 'Off'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div
                        className={`font-medium ${
                          ont.status === 'Online'
                            ? 'text-emerald-700'
                            : ont.status === 'LOS'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {ont.status}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {ont.rxPowerDbm !== null ? `${ont.rxPowerDbm.toFixed(2)} dBm` : '--'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {ont.serviceVlan ?? '--'}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openInspectModal(ont)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900 cursor-pointer"
                        >
                          <Wifi className="w-3.5 h-3.5" />
                          Wi-Fi &amp; Client Login
                        </button>
                        <button
                          type="button"
                          onClick={() => onRebootOnt(ont, buildOntResetCli(device, ont))}
                          className="text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                        >
                          Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOnt(ont, buildOntDeleteCli(device, ont))}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Client-Site Router Login Details & Live Wi-Fi 2.4G / 5G Push Modal */}
      {inspectOnt && editWifi && editRouter && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInspectOnt(null)}
        >
          <div
            className="w-full max-w-5xl bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Client-Site Router Login &amp; Wi-Fi Push · {inspectOnt.description}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  PON {inspectOnt.frame}/{inspectOnt.slot}/{inspectOnt.port} : ONT #{inspectOnt.ontId} · SN {inspectOnt.sn} · VLAN {inspectOnt.serviceVlan ?? '--'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowInspectSecrets((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                >
                  {showInspectSecrets ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showInspectSecrets ? 'Hide Passwords' : 'Show All Passwords'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      buildCustomerHandoverText({
                        ...inspectOnt,
                        wifi: editWifi,
                        clientRouter: editRouter,
                      }),
                      setCopiedHandover
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  {copiedHandover ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedHandover ? 'Handover Copied' : 'Copy Customer Handover'}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectOnt(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Summary Strip of Client-Site Login Credentials */}
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Client Router Web Login</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                  {editRouter.webLoginUrl}
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  {editRouter.webAdminUser} /{' '}
                  {showInspectSecrets ? editRouter.webAdminPassword : '••••••••'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  WAN ({editRouter.wanMode.toUpperCase()})
                </div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                  {editRouter.wanMode === 'pppoe'
                    ? editRouter.pppoeUsername || '--'
                    : editRouter.wanMode === 'static'
                      ? editRouter.staticIp || '--'
                      : 'DHCP / Bridge'}
                </div>
                {editRouter.wanMode === 'pppoe' && (
                  <div className="font-mono text-[11px] text-slate-600">
                    Pass: {showInspectSecrets ? editRouter.pppoePassword || '--' : '••••••••'}
                  </div>
                )}
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Wi-Fi 2.4 GHz</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                  {editWifi.enabled24g ? editWifi.ssid24g : 'Disabled'}
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  Key: {showInspectSecrets ? editWifi.password24g : '••••••••'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Wi-Fi 5 GHz</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                  {editWifi.enabled5g ? editWifi.ssid5g : 'Disabled'}
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  Key: {showInspectSecrets ? editWifi.password5g || '--' : '••••••••'}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleApplyInspectPush}
              className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[70vh] overflow-y-auto"
            >
              <div className="lg:col-span-7 space-y-5">
                {/* Push Brand & Protocol */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Target Multi-Brand OLT ({MULTI_BRAND_OLT_PROFILES.length} Brands)
                    </label>
                    <select
                      value={editOltBrandId}
                      onChange={(e) => setEditOltBrandId(e.target.value as MultiBrandOltId)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {MULTI_BRAND_OLT_PROFILES.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.brand} — {profile.models}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Push Delivery Method
                    </label>
                    <select
                      value={editWifi.pushMethod}
                      onChange={(e) =>
                        setEditWifi({
                          ...editWifi,
                          pushMethod: e.target.value as OntPushProtocol,
                        })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="both">OLT OMCI CLI + TR-069 ACS</option>
                      <option value="omci-cli">OLT OMCI CLI Only</option>
                      <option value="tr069-acs">TR-069 / CWMP ACS Only</option>
                    </select>
                  </div>
                </div>

                {/* Edit 2.4G & 5G Wi-Fi */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Wifi className="w-4 h-4 text-red-700" />
                    Update &amp; Push Wi-Fi 2.4 GHz &amp; 5 GHz SSID / Password
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        2.4 GHz SSID
                      </label>
                      <input
                        type="text"
                        value={editWifi.ssid24g}
                        onChange={(e) =>
                          setEditWifi({ ...editWifi, ssid24g: e.target.value, enabled24g: true })
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        2.4 GHz Password
                      </label>
                      <SecretField
                        value={editWifi.password24g}
                        onChange={(val) => setEditWifi({ ...editWifi, password24g: val })}
                        compact
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        5 GHz SSID
                      </label>
                      <input
                        type="text"
                        value={editWifi.ssid5g}
                        onChange={(e) =>
                          setEditWifi({ ...editWifi, ssid5g: e.target.value, enabled5g: Boolean(e.target.value.trim()) })
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        5 GHz Password
                      </label>
                      <SecretField
                        value={editWifi.password5g}
                        onChange={(val) => setEditWifi({ ...editWifi, password5g: val })}
                        compact
                      />
                    </div>
                  </div>
                </div>

                {/* Edit Client Router Login & WAN */}
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <KeyRound className="w-4 h-4 text-slate-600" />
                    Client-Site Router Web Login, Brand &amp; WAN Credentials
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Router Brand
                      </label>
                      <select
                        value={editRouter.cpeBrand}
                        onChange={(e) => {
                          const p = ONT_CLIENT_BRAND_PRESETS.find(
                            (b) => b.brand === e.target.value
                          );
                          setEditRouter({
                            ...editRouter,
                            cpeBrand: e.target.value,
                            cpeModel: p ? p.defaultModel : editRouter.cpeModel,
                            lanGatewayIp: p ? p.defaultLanIp : editRouter.lanGatewayIp,
                            webLoginUrl: p ? p.defaultWebUrl : editRouter.webLoginUrl,
                            webAdminUser: p ? p.defaultAdminUser : editRouter.webAdminUser,
                          });
                        }}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {ONT_CLIENT_BRAND_PRESETS.map((b) => (
                          <option key={b.id} value={b.brand}>
                            {b.brand}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Router / ONT Model ({editBrandPreset.models.length})
                      </label>
                      <select
                        value={
                          editBrandPreset.models.includes(editRouter.cpeModel)
                            ? editRouter.cpeModel
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setEditRouter({ ...editRouter, cpeModel: '' });
                            return;
                          }
                          setEditRouter({ ...editRouter, cpeModel: e.target.value });
                        }}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md bg-white"
                      >
                        {editBrandPreset.models.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                        <option value="__custom__">Custom Model...</option>
                      </select>
                      {!editBrandPreset.models.includes(editRouter.cpeModel) && (
                        <input
                          type="text"
                          value={editRouter.cpeModel}
                          onChange={(e) =>
                            setEditRouter({ ...editRouter, cpeModel: e.target.value })
                          }
                          placeholder="Enter custom model..."
                          className="mt-1.5 w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        WAN Mode
                      </label>
                      <select
                        value={editRouter.wanMode}
                        onChange={(e) =>
                          setEditRouter({
                            ...editRouter,
                            wanMode: e.target.value as OntWanMode,
                          })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        <option value="pppoe">PPPoE</option>
                        <option value="dhcp">DHCP / IPoE</option>
                        <option value="static">Static IP</option>
                        <option value="bridge">Bridge</option>
                      </select>
                    </div>
                  </div>

                  {editRouter.wanMode === 'pppoe' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          PPPoE Username
                        </label>
                        <input
                          type="text"
                          value={editRouter.pppoeUsername || ''}
                          onChange={(e) =>
                            setEditRouter({ ...editRouter, pppoeUsername: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          PPPoE Password
                        </label>
                        <SecretField
                          value={editRouter.pppoePassword || ''}
                          onChange={(val) =>
                            setEditRouter({ ...editRouter, pppoePassword: val })
                          }
                          compact
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Router Web URL
                      </label>
                      <input
                        type="text"
                        value={editRouter.webLoginUrl}
                        onChange={(e) =>
                          setEditRouter({ ...editRouter, webLoginUrl: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Router Admin User
                      </label>
                      <input
                        type="text"
                        value={editRouter.webAdminUser}
                        onChange={(e) =>
                          setEditRouter({ ...editRouter, webAdminUser: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Router Admin Pass
                      </label>
                      <SecretField
                        value={editRouter.webAdminPassword}
                        onChange={(val) =>
                          setEditRouter({ ...editRouter, webAdminPassword: val })
                        }
                        compact
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={editRouter.customerName || ''}
                        onChange={(e) =>
                          setEditRouter({ ...editRouter, customerName: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={editRouter.customerPhone || ''}
                        onChange={(e) =>
                          setEditRouter({ ...editRouter, customerPhone: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Site Address
                      </label>
                      <input
                        type="text"
                        value={editRouter.installAddress || ''}
                        onChange={(e) =>
                          setEditRouter({ ...editRouter, installAddress: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                </div>

                {inspectError && (
                  <p className="text-xs font-medium text-red-700">{inspectError}</p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setInspectOnt(null)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Push Wi-Fi &amp; Router Config Now
                  </button>
                </div>
              </div>

              {/* Right Preview of Multi-Brand OLT Push CLI & TR-069 */}
              <div className="lg:col-span-5 bg-slate-950 rounded-md p-4 border border-slate-800 flex flex-col justify-between">
                <div className="min-h-0 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      Push Commands — {editOltProfile.brand}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(inspectPushPreview.join('\n'), setCopiedPushCli)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded whitespace-nowrap cursor-pointer"
                      >
                        {copiedPushCli ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedPushCli ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${editOltProfile.id}-push-ont-${inspectOnt.ontId}.${editOltProfile.fileExt}`,
                            inspectPushPreview.join('\n')
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        .{editOltProfile.fileExt}
                      </button>
                    </div>
                  </div>
                  <div className="mb-2.5 pb-2 border-b border-slate-800 flex flex-wrap gap-1">
                    {MULTI_BRAND_OLT_PROFILES.map((profile) => {
                      const selected = profile.id === editOltBrandId;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => setEditOltBrandId(profile.id)}
                          title={`${profile.brand} (${profile.models})`}
                          className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                            selected
                              ? 'bg-red-700 text-white'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                          }`}
                        >
                          {profile.shortName}
                        </button>
                      );
                    })}
                  </div>
                  <pre className="text-[11px] font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap break-all overflow-y-auto max-h-[380px]">
                    {inspectPushPreview.join('\n')}
                  </pre>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between gap-2">
                  <span>
                    Remote Mgmt: {editRouter.remoteMgmtEnabled ? `Port ${editRouter.remoteMgmtPort}` : 'LAN Only'}
                  </span>
                  <span className="font-mono truncate">{editOltProfile.shortName}</span>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
