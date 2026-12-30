import { useState } from 'react';
import { X } from 'lucide-react';
import {
  CliDialect,
  DeviceType,
  NetworkDevice,
  ProtocolType,
} from '../types/network';
import { buildDefaultSwitchPorts, INITIAL_DEVICES } from '../data/initialDevices';
import { DIALECT_LABELS, VENDOR_CATALOG } from '../data/vendorCatalog';
import { formatTimestamp } from '../utils/cliEngine';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectDevice: (device: NetworkDevice) => void;
}

const CUSTOM_VENDOR_ID = '__custom__';
const CUSTOM_MODEL_ID = '__custom_model__';

export function LoginModal({ isOpen, onClose, onConnectDevice }: LoginModalProps) {
  const [selectedVendorId, setSelectedVendorId] = useState<string>('Juniper');
  const [customVendorName, setCustomVendorName] = useState('');
  const [deviceType, setDeviceType] = useState<DeviceType>('bng');
  const [selectedModel, setSelectedModel] = useState<string>(
    VENDOR_CATALOG[0].models.bng[0]
  );
  const [customModelName, setCustomModelName] = useState('');
  const [cliDialect, setCliDialect] = useState<CliDialect>('juniper-junos');

  const [name, setName] = useState('Juniper BNG-02');
  const [hostname, setHostname] = useState('JUNIPER-BNG-02');
  const [ipAddress, setIpAddress] = useState('10.10.0.30');
  const [protocol, setProtocol] = useState<ProtocolType>('SSH');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const isCustomVendor = selectedVendorId === CUSTOM_VENDOR_ID;
  const activeVendorDef = VENDOR_CATALOG.find((v) => v.id === selectedVendorId);
  const availableTypes: DeviceType[] = isCustomVendor
    ? ['olt', 'switch', 'bng']
    : activeVendorDef?.supportedTypes ?? ['olt', 'switch', 'bng'];
  const presetModels: string[] = isCustomVendor
    ? []
    : activeVendorDef?.models[deviceType] ?? [];

  function applyVendorAndType(vendorId: string, nextType: DeviceType) {
    setSelectedVendorId(vendorId);
    if (vendorId === CUSTOM_VENDOR_ID) {
      setDeviceType(nextType);
      setSelectedModel(CUSTOM_MODEL_ID);
      setCliDialect(
        nextType === 'olt'
          ? 'vsol-olt'
          : nextType === 'bng'
            ? 'juniper-junos'
            : 'cisco-ios'
      );
      setUsername('admin');
      return;
    }

    const def = VENDOR_CATALOG.find((v) => v.id === vendorId);
    if (!def) return;
    const validType = def.supportedTypes.includes(nextType)
      ? nextType
      : def.supportedTypes[0];
    setDeviceType(validType);
    const models = def.models[validType];
    const firstModel = models[0] ?? CUSTOM_MODEL_ID;
    setSelectedModel(firstModel);
    setCliDialect(def.defaultDialect[validType]);
    setUsername(def.defaultUsername[validType]);

    const shortBrand = def.name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const roleLabel =
      validType === 'olt' ? 'OLT' : validType === 'bng' ? 'BNG' : 'Switch';
    const hostSuffix =
      validType === 'olt' ? 'OLT' : validType === 'bng' ? 'BNG' : 'SW';
    setName(`${def.name} ${roleLabel}`);
    setHostname(`${shortBrand}-${hostSuffix}-01`);
  }

  function handleProtocolChange(nextProtocol: ProtocolType) {
    setProtocol(nextProtocol);
    setPort(nextProtocol === 'SSH' ? '22' : nextProtocol === 'Telnet' ? '23' : '9600');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const resolvedVendor = isCustomVendor
      ? customVendorName.trim()
      : activeVendorDef?.name ?? selectedVendorId;

    const resolvedModel =
      isCustomVendor || selectedModel === CUSTOM_MODEL_ID
        ? customModelName.trim()
        : selectedModel;

    if (!resolvedVendor) {
      setError('Enter a brand or manufacturer name.');
      return;
    }
    if (!resolvedModel) {
      setError('Select or enter a device model name.');
      return;
    }

    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipPattern.test(ipAddress.trim())) {
      setError('Enter a valid IPv4 management address (e.g. 10.10.0.30).');
      return;
    }
    if (!username.trim()) {
      setError('Enter an operator username for the CLI session.');
      return;
    }

    setError('');
    const template =
      deviceType === 'olt'
        ? cliDialect === 'zte-olt'
          ? INITIAL_DEVICES.find((d) => d.id === 'zte-c320-pop2') ?? INITIAL_DEVICES[0]
          : INITIAL_DEVICES[0]
        : deviceType === 'bng'
          ? INITIAL_DEVICES.find((d) => d.type === 'bng') ?? INITIAL_DEVICES[0]
          : INITIAL_DEVICES.find((d) => d.type === 'switch') ?? INITIAL_DEVICES[0];

    const switchPrefix =
      cliDialect === 'huawei-vrp'
        ? 'GE'
        : cliDialect === 'mikrotik-ros'
          ? 'ether'
          : cliDialect === 'juniper-junos'
            ? 'ge-0/0/'
            : 'Gi';

    const cleanHost = (hostname.trim() || `${resolvedVendor}-${deviceType}`)
      .replace(/\s+/g, '-')
      .toUpperCase();

    const softwareVersion =
      activeVendorDef?.softwareLabel[deviceType] ??
      `${resolvedVendor} Network OS (${cliDialect})`;

    const newDevice: NetworkDevice = {
      ...structuredClone(template),
      id: `${resolvedVendor.toLowerCase().replace(/[^a-z0-9]/g, '')}-${deviceType}-${Date.now()}`,
      vendor: resolvedVendor,
      cliDialect,
      name: name.trim() || `${resolvedVendor} ${resolvedModel}`,
      hostname: cleanHost,
      type: deviceType,
      model: resolvedModel,
      softwareVersion,
      ipAddress: ipAddress.trim(),
      protocol,
      port: Number(port) || 22,
      username: username.trim(),
      connected: true,
      uptime: '0d 00h 01m',
      unsavedChanges: 0,
      switchPorts:
        deviceType === 'olt' ? [] : buildDefaultSwitchPorts(switchPrefix),
      bngServices: deviceType === 'bng' ? structuredClone(template.bngServices ?? []) : [],
      natRules: deviceType === 'bng' ? structuredClone(template.natRules ?? []) : [],
      cliHistory: [
        {
          id: `login-${Date.now()}`,
          timestamp: formatTimestamp(),
          source: 'system',
          prompt: protocol,
          command: `${protocol.toLowerCase()} ${username.trim()}@${ipAddress.trim()} -p ${port}`,
          output: `Connected to ${resolvedVendor} ${resolvedModel} (${cleanHost}).\nCLI dialect: ${DIALECT_LABELS[cliDialect]}.\nSession authenticated for "${username.trim()}". GUI configuration is synced to CLI.`,
        },
      ],
    };

    // Password is used only for the login dialog interaction and is never persisted
    setPassword('');
    onConnectDevice(newDevice);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cli-login-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl overflow-hidden shadow-xl my-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2
              id="cli-login-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Connect Any Brand OLT, Switch, or BNG Router
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose Juniper, Huawei, Cisco, MikroTik, Nokia, ZTE, or any custom brand and model
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Brand & Role Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Manufacturer / Brand
              </label>
              <select
                value={selectedVendorId}
                onChange={(e) => applyVendorAndType(e.target.value, deviceType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {VENDOR_CATALOG.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.supportedTypes.map((t) => t.toUpperCase()).join(' / ')})
                  </option>
                ))}
                <option value={CUSTOM_VENDOR_ID}>Other / Custom Brand...</option>
              </select>
            </div>

            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Device Role
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                {(['olt', 'switch', 'bng'] as const).map((role) => {
                  const supported = availableTypes.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={!supported}
                      onClick={() => applyVendorAndType(selectedVendorId, role)}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
                        deviceType === role
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {role === 'olt' ? 'OLT' : role === 'bng' ? 'BNG / NAT' : 'Switch'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Custom Brand Name Input */}
          {isCustomVendor && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Custom Brand Name
              </label>
              <input
                type="text"
                value={customVendorName}
                onChange={(e) => setCustomVendorName(e.target.value)}
                placeholder="e.g. Raisecom, Calix, D-Link, Syrotech, Netlink, DBC..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                required
              />
            </div>
          )}

          {/* Model & CLI Dialect */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Hardware Model
              </label>
              {!isCustomVendor && presetModels.length > 0 ? (
                <select
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {presetModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL_ID}>Other / Custom Model...</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={customModelName}
                  onChange={(e) => setCustomModelName(e.target.value)}
                  placeholder="Enter exact model number..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  required
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                CLI Syntax Dialect
              </label>
              <select
                value={cliDialect}
                onChange={(e) => setCliDialect(e.target.value as CliDialect)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {(Object.keys(DIALECT_LABELS) as CliDialect[]).map((key) => (
                  <option key={key} value={key}>
                    {DIALECT_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isCustomVendor && selectedModel === CUSTOM_MODEL_ID && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Custom {activeVendorDef?.name} Model Name
              </label>
              <input
                type="text"
                value={customModelName}
                onChange={(e) => setCustomModelName(e.target.value)}
                placeholder={`e.g. ${activeVendorDef?.name} custom chassis or switch model`}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                required
              />
            </div>
          )}

          {/* Naming */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                CLI Hostname / Sysname
              </label>
              <input
                type="text"
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md"
                required
              />
            </div>
          </div>

          {/* Connection Parameters */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Management IP
              </label>
              <input
                type="text"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="10.10.0.30"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                required
              />
            </div>

            <div className="col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Protocol
              </label>
              <select
                value={protocol}
                onChange={(e) => handleProtocolChange(e.target.value as ProtocolType)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="SSH">SSH</option>
                <option value="Telnet">Telnet</option>
                <option value="Console">Console</option>
              </select>
            </div>

            <div className="col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Port
              </label>
              <input
                type="number"
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Operator Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Session Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your device password"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            GUI changes automatically translate into native {DIALECT_LABELS[cliDialect]} syntax in the live CLI console and exportable .cfg scripts.
          </p>

          {error && <p className="text-xs font-medium text-red-700">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors cursor-pointer"
            >
              Start CLI Session
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
