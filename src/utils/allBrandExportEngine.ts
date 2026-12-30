import { DIALECT_LABELS, VENDOR_CATALOG, VendorDefinition } from '../data/vendorCatalog';
import {
  BngServiceProfile,
  CliDialect,
  DbaProfile,
  DeviceType,
  NatRuleRecord,
  NetworkDevice,
  OntRecord,
  SwitchPort,
  VlanEntry,
} from '../types/network';
import {
  buildBngServiceCreateCli,
  buildDbaProfileCli,
  buildNatRuleCreateCli,
  buildOntRegisterCli,
  buildSwitchPortCli,
  buildVlanCreateCli,
  generateRunningConfig,
  getSaveCommand,
} from './cliEngine';
import { buildOntWifiAndRouterPushCli } from './ontProvisioningEngine';

export interface BrandExportTarget {
  vendorId: string;
  deviceType: DeviceType;
  model: string;
  hostname: string;
  ipAddress: string;
  username: string;
  port: number;
  useActiveDeviceData: boolean;
}

export interface BrandExportResult {
  vendor: string;
  model: string;
  deviceType: DeviceType;
  dialect: CliDialect;
  dialectLabel: string;
  filename: string;
  sshCommand: string;
  puttySummary: string;
  saveCommand: string;
  script: string;
}

const DEFAULT_VLANS: VlanEntry[] = [
  {
    id: 10,
    name: 'MGMT_OAM',
    type: 'standard',
    description: 'Out-of-Band Device Management',
    taggedPorts: ['0/19/0'],
    untaggedPorts: [],
  },
  {
    id: 100,
    name: 'FTTH_INTERNET',
    type: 'smart',
    description: 'PPPoE Residential Fiber Broadband',
    taggedPorts: ['0/19/0'],
    untaggedPorts: [],
  },
  {
    id: 200,
    name: 'IPTV_MULTICAST',
    type: 'smart',
    description: 'Carrier IPTV Video Delivery',
    taggedPorts: ['0/19/0'],
    untaggedPorts: [],
  },
];

const DEFAULT_DBAS: DbaProfile[] = [
  {
    id: 10,
    name: 'DBA_MGMT_10M',
    type: 1,
    fixKbps: 10240,
    assureKbps: 0,
    maxKbps: 10240,
  },
  {
    id: 20,
    name: 'DBA_FTTH_1G',
    type: 4,
    fixKbps: 0,
    assureKbps: 0,
    maxKbps: 1024000,
  },
];

const DEFAULT_ONTS: OntRecord[] = [
  {
    id: 'sample-ont-0',
    frame: 0,
    slot: 1,
    port: 0,
    ontId: 0,
    sn: '48575443A1B2C301',
    model: 'HG8145X6',
    description: 'CUST_FTTH_101',
    status: 'Online',
    rxPowerDbm: -17.8,
    txPowerDbm: 2.2,
    distanceM: 1420,
    lineProfileId: 10,
    srvProfileId: 10,
    serviceVlan: 100,
    gemPort: 1,
  },
];

const DEFAULT_SWITCH_PORTS: SwitchPort[] = [
  {
    name: 'XGigabitEthernet0/0/1',
    shortName: 'XGE0/0/1',
    slotGroup: 'XGE',
    adminUp: true,
    linkUp: true,
    speed: '10G',
    duplex: 'Full',
    linkType: 'trunk',
    pvid: 10,
    allowedVlans: [10, 100, 200],
    description: 'UPLINK_TO_CORE_BNG',
    poeEnabled: false,
    stpEdge: false,
  },
  {
    name: 'GigabitEthernet0/0/1',
    shortName: 'GE0/0/1',
    slotGroup: 'GE',
    adminUp: true,
    linkUp: true,
    speed: '1000M',
    duplex: 'Full',
    linkType: 'access',
    pvid: 100,
    allowedVlans: [100],
    description: 'ACCESS_SUBSCRIBER_PORT_1',
    poeEnabled: false,
    stpEdge: true,
  },
];

const DEFAULT_BNG_SERVICES: BngServiceProfile[] = [
  {
    id: 'sample-bng-pppoe',
    name: 'FTTH_PPPOE_MAIN',
    accessType: 'pppoe',
    accessInterface: 'xe-0/0/0',
    vlanMode: 'qinq-dual',
    sVlan: 100,
    cVlanRange: '100-4094',
    ipPoolName: 'POOL_CGNAT_100',
    ipPoolCidr: '100.64.10.0/24',
    gatewayIp: '100.64.10.1',
    dnsPrimary: '8.8.8.8',
    dnsSecondary: '1.1.1.1',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    downMbps: 300,
    upMbps: 150,
    activeSubscribers: 0,
    enabled: true,
  },
];

const DEFAULT_NAT_RULES: NatRuleRecord[] = [
  {
    id: 'sample-nat-cgnat',
    name: 'CGNAT_FTTH_POOL',
    natType: 'cgnat',
    insideInterface: 'xe-0/0/0',
    outsideInterface: 'xe-0/0/1',
    sourceCidr: '100.64.10.0/24',
    translatedPool: '203.0.113.16/28',
    portsPerSubscriber: 1024,
    loggingEnabled: true,
    enabled: true,
  },
];

function getCommentPrefix(dialect: CliDialect): string {
  if (dialect === 'mikrotik-ros' || dialect === 'juniper-junos' || dialect === 'nokia-sros') {
    return '#';
  }
  return '!';
}

function getFileExtension(dialect: CliDialect): string {
  if (dialect === 'mikrotik-ros') return 'rsc';
  if (dialect === 'juniper-junos') return 'set';
  return 'cfg';
}

function getDefaultInterfaceNames(dialect: CliDialect): {
  inside: string;
  outside: string;
  switchUplink: string;
  switchAccess: string;
} {
  switch (dialect) {
    case 'juniper-junos':
      return {
        inside: 'xe-0/0/0',
        outside: 'xe-0/0/1',
        switchUplink: 'xe-0/1/0',
        switchAccess: 'ge-0/0/1',
      };
    case 'mikrotik-ros':
      return {
        inside: 'sfp-sfpplus1',
        outside: 'sfp-sfpplus2',
        switchUplink: 'sfp-sfpplus1',
        switchAccess: 'ether1',
      };
    case 'huawei-vrp':
    case 'huawei-olt':
      return {
        inside: 'GigabitEthernet0/1/0',
        outside: 'XGigabitEthernet0/0/1',
        switchUplink: 'XGigabitEthernet0/0/1',
        switchAccess: 'GigabitEthernet0/0/1',
      };
    case 'nokia-sros':
      return {
        inside: '1/1/1',
        outside: '1/1/2',
        switchUplink: '1/1/1',
        switchAccess: '1/1/2',
      };
    default:
      return {
        inside: 'TenGigabitEthernet0/0/0',
        outside: 'TenGigabitEthernet0/0/1',
        switchUplink: 'TenGigabitEthernet0/1/1',
        switchAccess: 'GigabitEthernet0/0/1',
      };
  }
}

function sanitizeHostname(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 36);
  return cleaned || fallback;
}

export function getDefaultHostnameForVendor(
  vendor: VendorDefinition,
  deviceType: DeviceType
): string {
  const v = vendor.id.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);
  const roleTag = deviceType === 'olt' ? 'OLT-01' : deviceType === 'bng' ? 'BNG-01' : 'SW-01';
  return `${v}-${roleTag}`;
}

export function getDefaultIpForVendor(vendorIndex: number): string {
  return `10.10.0.${10 + (vendorIndex % 200)}`;
}

export function buildExportScriptForConnectedDevice(device: NetworkDevice): BrandExportResult {
  const comment = getCommentPrefix(device.cliDialect);
  const ext = getFileExtension(device.cliDialect);
  const save = getSaveCommand(device);
  const baseConfig = generateRunningConfig(device);

  // Append ONT Wi-Fi 2.4G/5G & Client Router push scripts for any OLT ONTs with Wi-Fi settings
  const ontWifiBlocks: string[] = [];
  if (device.type === 'olt') {
    for (const ont of device.onts) {
      if (ont.wifi || ont.clientRouter) {
        const pushCmds = buildOntWifiAndRouterPushCli({
          dialect: device.cliDialect,
          frame: ont.frame,
          slot: ont.slot,
          port: ont.port,
          ontId: ont.ontId,
          sn: ont.sn,
          serviceVlan: ont.serviceVlan ?? 100,
          wifi: ont.wifi ?? {
            enabled24g: true,
            ssid24g: `${ont.description}_2.4G`,
            password24g: 'ChangeMe24G!',
            channel24g: 'auto',
            security24g: 'WPA2-PSK',
            enabled5g: true,
            ssid5g: `${ont.description}_5G`,
            password5g: 'ChangeMe5G!',
            channel5g: 'auto',
            bandwidth5g: '80MHz',
            security5g: 'WPA2/WPA3-SAE',
            pushMethod: 'both',
          },
          clientRouter: ont.clientRouter ?? {
            cpeBrand: device.vendor,
            cpeModel: ont.model,
            wanMode: 'pppoe',
            pppoeUsername: `${ont.description.toLowerCase()}@isp`,
            pppoePassword: 'ChangeMeWan!',
            natEnabled: true,
            lanGatewayIp: '192.168.1.1',
            webLoginUrl: 'http://192.168.1.1',
            webAdminUser: 'admin',
            webAdminPassword: 'ChangeMeAdmin!',
            remoteMgmtEnabled: false,
            remoteMgmtPort: 8080,
            tr069AcsUrl: 'http://acs.isp.local:7547/acs',
            customerName: ont.description,
            customerPhone: '',
            installAddress: '',
          },
        });
        ontWifiBlocks.push(
          `${comment} --- ONT ${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId} (${ont.sn}) Wi-Fi 2.4G/5G & Client Router Push ---`,
          ...pushCmds
        );
      }
    }
  }

  const lines = [
    `${comment} =====================================================================`,
    `${comment} OptiRoute Console — Ready-to-Paste PuTTY / SSH Configuration Script`,
    `${comment} Brand & Model : ${device.vendor} ${device.model}`,
    `${comment} Hostname / IP : ${device.hostname} (${device.ipAddress}:${device.port})`,
    `${comment} CLI Dialect   : ${DIALECT_LABELS[device.cliDialect]}`,
    `${comment} =====================================================================`,
    `${comment} HOW TO APPLY IN PUTTY / SSH:`,
    `${comment}   1. Open PuTTY -> Host: ${device.ipAddress} | Port: ${device.port} | Type: ${device.protocol}`,
    `${comment}   2. Sign in as "${device.username}"`,
    `${comment}   3. Paste the lines below (Right-click inside PuTTY) and verify no errors.`,
    `${comment} =====================================================================`,
    '',
    baseConfig,
    ...(ontWifiBlocks.length > 0 ? ['', ...ontWifiBlocks] : []),
    '',
    `${comment} --- Commit / Save Running Configuration to Permanent Flash ---`,
    save.command,
  ];

  return {
    vendor: device.vendor,
    model: device.model,
    deviceType: device.type,
    dialect: device.cliDialect,
    dialectLabel: DIALECT_LABELS[device.cliDialect],
    filename: `${device.hostname.toLowerCase()}-${device.vendor.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`,
    sshCommand: `ssh ${device.username}@${device.ipAddress} -p ${device.port}`,
    puttySummary: `Host: ${device.ipAddress} · Port: ${device.port} · Protocol: ${device.protocol} · Login: ${device.username}`,
    saveCommand: save.command,
    script: lines.join('\n'),
  };
}

export function buildExportScriptForBrand(
  target: BrandExportTarget,
  activeDevice: NetworkDevice
): BrandExportResult {
  const vendor =
    VENDOR_CATALOG.find((v) => v.id === target.vendorId) ?? VENDOR_CATALOG[0];
  const deviceType = vendor.supportedTypes.includes(target.deviceType)
    ? target.deviceType
    : vendor.supportedTypes[0];
  const dialect = vendor.defaultDialect[deviceType];
  const model =
    target.model ||
    vendor.models[deviceType]?.[0] ||
    `${vendor.name} ${deviceType.toUpperCase()}`;
  const hostname = sanitizeHostname(
    target.hostname,
    getDefaultHostnameForVendor(vendor, deviceType)
  );
  const ipAddress = target.ipAddress.trim() || '10.10.0.10';
  const username = target.username.trim() || vendor.defaultUsername[deviceType];
  const port = Number.isFinite(target.port) && target.port > 0 ? target.port : 22;

  const ifaces = getDefaultInterfaceNames(dialect);
  const useActive = target.useActiveDeviceData;

  const vlans: VlanEntry[] =
    useActive && activeDevice.vlans.length > 0 ? activeDevice.vlans : DEFAULT_VLANS;

  const dbaProfiles: DbaProfile[] =
    useActive && activeDevice.dbaProfiles.length > 0
      ? activeDevice.dbaProfiles
      : DEFAULT_DBAS;

  const onts: OntRecord[] =
    useActive && activeDevice.onts.length > 0 ? activeDevice.onts : DEFAULT_ONTS;

  const switchPorts: SwitchPort[] =
    useActive && activeDevice.switchPorts.length > 0
      ? activeDevice.switchPorts
      : DEFAULT_SWITCH_PORTS.map((p, idx) => ({
          ...p,
          name: idx === 0 ? ifaces.switchUplink : ifaces.switchAccess,
          shortName: idx === 0 ? ifaces.switchUplink : ifaces.switchAccess,
        }));

  const bngServices: BngServiceProfile[] =
    useActive && (activeDevice.bngServices?.length ?? 0) > 0
      ? (activeDevice.bngServices ?? []).map((b) => ({
          ...b,
          accessInterface: b.accessInterface || ifaces.inside,
        }))
      : DEFAULT_BNG_SERVICES.map((b) => ({ ...b, accessInterface: ifaces.inside }));

  const natRules: NatRuleRecord[] =
    useActive && (activeDevice.natRules?.length ?? 0) > 0
      ? (activeDevice.natRules ?? []).map((n) => ({
          ...n,
          insideInterface: n.insideInterface || ifaces.inside,
          outsideInterface: n.outsideInterface || ifaces.outside,
        }))
      : DEFAULT_NAT_RULES.map((n) => ({
          ...n,
          insideInterface: ifaces.inside,
          outsideInterface: ifaces.outside,
        }));

  const syntheticDevice: NetworkDevice = {
    id: `export-${vendor.id.toLowerCase()}-${deviceType}`,
    name: `${vendor.name} ${deviceType.toUpperCase()}`,
    hostname,
    vendor: vendor.name,
    model,
    type: deviceType,
    cliDialect: dialect,
    ipAddress,
    protocol: 'SSH',
    port,
    username,
    softwareVersion: vendor.softwareLabel[deviceType],
    connected: true,
    uptime: '0d 0h 0m',
    unsavedChanges: 0,
    boards: [],
    vlans,
    dbaProfiles: deviceType === 'olt' ? dbaProfiles : [],
    ontProfiles: [],
    onts: deviceType === 'olt' ? onts : [],
    autofindOnts: [],
    servicePorts: [],
    switchPorts: deviceType === 'switch' ? switchPorts : [],
    bngServices: deviceType === 'bng' ? bngServices : [],
    natRules: deviceType === 'bng' ? natRules : [],
    cliHistory: [],
    stagedCommands: [],
  };

  const comment = getCommentPrefix(dialect);
  const ext = getFileExtension(dialect);
  const save = getSaveCommand(syntheticDevice);

  const hostnameLine =
    dialect === 'huawei-olt' || dialect === 'huawei-vrp'
      ? `sysname ${hostname}`
      : dialect === 'mikrotik-ros'
        ? `/system identity set name=${hostname}`
        : dialect === 'juniper-junos'
          ? `configure\nset system host-name ${hostname}\ncommit`
          : dialect === 'nokia-sros'
            ? `configure system name "${hostname}"`
            : `hostname ${hostname}`;

  const sections: string[] = [
    `${comment} =====================================================================`,
    `${comment} OptiRoute Console — All-Brand PuTTY / SSH Configuration Export`,
    `${comment} Brand & Model : ${vendor.name} — ${model}`,
    `${comment} Device Role   : ${deviceType.toUpperCase()}`,
    `${comment} Management IP : ${ipAddress}:${port} (SSH user: ${username})`,
    `${comment} Software      : ${vendor.softwareLabel[deviceType]}`,
    `${comment} CLI Dialect   : ${DIALECT_LABELS[dialect]}`,
    `${comment} Source Data   : ${useActive ? `Translated from active device (${activeDevice.hostname})` : 'Standard carrier template'}`,
    `${comment} =====================================================================`,
    `${comment} PASTE INTO PUTTY OR SSH SESSION:`,
    `${comment}   ssh ${username}@${ipAddress} -p ${port}`,
    `${comment} =====================================================================`,
    '',
    `${comment} 1. Device Identity / Hostname`,
    hostnameLine,
    '',
    `${comment} 2. VLAN & Uplink Configuration (${vlans.length} VLANs)`,
    ...vlans.flatMap((v) => buildVlanCreateCli(syntheticDevice, v)),
  ];

  if (deviceType === 'olt') {
    sections.push(
      '',
      `${comment} 3. GPON / EPON Bandwidth (DBA) Profiles (${dbaProfiles.length})`,
      ...dbaProfiles.flatMap((d) => buildDbaProfileCli(syntheticDevice, d)),
      '',
      `${comment} 4. ONT Registration & Service-Port Provisioning (${onts.length})`,
      ...onts.flatMap((o) =>
        buildOntRegisterCli(syntheticDevice, {
          frame: o.frame,
          slot: o.slot,
          port: o.port,
          ontId: o.ontId,
          sn: o.sn,
          model: o.model,
          description: o.description,
          lineProfileId: o.lineProfileId,
          srvProfileId: o.srvProfileId,
          createServicePort: o.serviceVlan !== null,
          servicePortIdx: o.ontId + 10,
          serviceVlan: o.serviceVlan ?? 100,
          gemPort: o.gemPort,
        })
      )
    );

    const ontsWithWifi = onts.filter((o) => o.wifi || o.clientRouter);
    if (ontsWithWifi.length > 0) {
      sections.push('', `${comment} 5. ONT Wi-Fi 2.4G/5G & Client-Site Router Push`);
      for (const ont of ontsWithWifi) {
        if (ont.wifi && ont.clientRouter) {
          sections.push(
            ...buildOntWifiAndRouterPushCli({
              dialect,
              frame: ont.frame,
              slot: ont.slot,
              port: ont.port,
              ontId: ont.ontId,
              sn: ont.sn,
              serviceVlan: ont.serviceVlan ?? 100,
              wifi: ont.wifi,
              clientRouter: ont.clientRouter,
            })
          );
        }
      }
    }
  } else if (deviceType === 'switch') {
    sections.push(
      '',
      `${comment} 3. Switch Trunk & Access Port Configuration (${switchPorts.length} Ports)`,
      ...switchPorts.flatMap((p) => buildSwitchPortCli(syntheticDevice, p))
    );
  } else if (deviceType === 'bng') {
    sections.push(
      '',
      `${comment} 3. BNG Subscriber Termination Services (PPPoE / IPoE)`,
      ...bngServices.flatMap((b) => buildBngServiceCreateCli(syntheticDevice, b)),
      '',
      `${comment} 4. NAT / CGNAT Translation Rules`,
      ...natRules.flatMap((n) => buildNatRuleCreateCli(syntheticDevice, n))
    );
  }

  sections.push(
    '',
    `${comment} Final Step: Save / Commit Configuration to Permanent Flash`,
    save.command
  );

  return {
    vendor: vendor.name,
    model,
    deviceType,
    dialect,
    dialectLabel: DIALECT_LABELS[dialect],
    filename: `${hostname.toLowerCase()}-${vendor.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`,
    sshCommand: `ssh ${username}@${ipAddress} -p ${port}`,
    puttySummary: `Host: ${ipAddress} · Port: ${port} · Protocol: SSH · Login: ${username}`,
    saveCommand: save.command,
    script: sections.join('\n'),
  };
}

export function buildAllBrandsMasterBundle(activeDevice: NetworkDevice): string {
  const header = [
    '========================================================================',
    'OPTIROUTE CONSOLE — ALL-BRAND PUTTY & SSH CONFIGURATION BUNDLE',
    `Generated: ${new Date().toISOString()}`,
    `Covers ALL ${VENDOR_CATALOG.length} Supported Network Brands (OLT, Switch, BNG & NAT)`,
    'Local XAMPP URL: http://localhost/optiroute/',
    '========================================================================',
    '',
  ];

  const blocks = VENDOR_CATALOG.map((vendor, index) => {
    const primaryType = vendor.supportedTypes[0];
    const primaryModel = vendor.models[primaryType]?.[0] ?? `${vendor.name} ${primaryType.toUpperCase()}`;
    const res = buildExportScriptForBrand(
      {
        vendorId: vendor.id,
        deviceType: primaryType,
        model: primaryModel,
        hostname: getDefaultHostnameForVendor(vendor, primaryType),
        ipAddress: getDefaultIpForVendor(index),
        username: vendor.defaultUsername[primaryType],
        port: 22,
        useActiveDeviceData: true,
      },
      activeDevice
    );
    return [
      `[${String(index + 1).padStart(2, '0')}/${VENDOR_CATALOG.length}] ${vendor.name.toUpperCase()} — ${res.model} (${res.deviceType.toUpperCase()})`,
      `SSH Login: ${res.sshCommand}`,
      `Save Cmd : ${res.saveCommand}`,
      '------------------------------------------------------------------------',
      res.script,
      '',
    ].join('\n');
  });

  return [...header, ...blocks].join('\n');
}
