export type DeviceType = 'olt' | 'switch' | 'bng';
export type ProtocolType = 'SSH' | 'Telnet' | 'Console';
export type CliMode = 'user' | 'enable' | 'config';

export type CliDialect =
  | 'huawei-olt'
  | 'huawei-vrp'
  | 'zte-olt'
  | 'fiberhome-olt'
  | 'bdcom-olt'
  | 'vsol-olt'
  | 'cisco-ios'
  | 'mikrotik-ros'
  | 'juniper-junos'
  | 'nokia-sros';

export interface BngServiceProfile {
  id: string;
  name: string;
  accessType: 'pppoe' | 'ipoe-dhcp';
  vlanMode: 'single-tag' | 'qinq-dual';
  sVlan: number;
  cVlanRange: string;
  accessInterface: string;
  ipPoolName: string;
  ipPoolCidr: string;
  gatewayIp: string;
  dnsPrimary: string;
  dnsSecondary: string;
  radiusServerIp: string;
  radiusAuthPort: number;
  downMbps: number;
  upMbps: number;
  activeSubscribers: number;
  enabled: boolean;
}

export interface NatRuleRecord {
  id: string;
  name: string;
  natType: 'cgnat' | 'pat-masquerade' | 'static-1to1' | 'dnat-port-forward';
  sourceCidr: string;
  translatedPool: string;
  insideInterface: string;
  outsideInterface: string;
  portsPerSubscriber?: number;
  protocol?: 'any' | 'tcp' | 'udp';
  externalPort?: number;
  internalPort?: number;
  loggingEnabled: boolean;
  enabled: boolean;
}

export interface MikroTikNasNode {
  id: string;
  name: string;
  nasIdentifier: string;
  loopbackIp: string;
  serviceMode: 'pppoe' | 'ipoe-dhcp' | 'hotspot';
  accessInterface: string;
  subscriberVlan: number;
  subscriberPoolName: string;
  subscriberPoolCidr: string;
  subscriberGateway: string;
  dnsPrimary: string;
  dnsSecondary: string;
  radiusServerIp: string;
  radiusAuthPort: number;
  radiusAcctPort: number;
  coaPort: number;
  transitInterface: string;
  transitLocalIp: string;
  transitPeerIp: string;
  routingMode: 'static' | 'ospf' | 'bgp';
  targetNatId: string;
  defaultRateLimit: string;
  enabled: boolean;
}

export interface MikroTikNatNode {
  id: string;
  name: string;
  wanInterface: string;
  wanGateway: string;
  publicPoolCidr: string;
  transitInterface: string;
  transitLocalIp: string;
  natEngine: 'deterministic-cgnat' | 'src-nat-pool' | 'netmap-1to1' | 'multi-wan-pcc';
  secondaryWanInterface?: string;
  secondaryWanGateway?: string;
  portsPerSubscriber: number;
  syslogServerIp: string;
  syslogEnabled: boolean;
  conntrackMaxEntries: number;
  routingMode: 'static' | 'ospf' | 'bgp';
  enabled: boolean;
}

export interface OltBoard {
  slot: number;
  boardName: string;
  role: 'Control' | 'GPON' | 'Uplink' | 'Power';
  status: 'Active' | 'Standby' | 'Normal' | 'Empty';
  ports: number;
  cpuPercent?: number;
  tempC?: number;
}

export interface VlanEntry {
  id: number;
  name: string;
  type: 'smart' | 'standard' | 'mux' | 'super' | 'common';
  description: string;
  taggedPorts: string[];
  untaggedPorts: string[];
}

export type OntWanMode = 'pppoe' | 'dhcp' | 'static' | 'bridge';
export type OntPushProtocol = 'omci-cli' | 'tr069-acs' | 'both';

export interface OntWifiConfig {
  enabled24g: boolean;
  ssid24g: string;
  password24g: string;
  channel24g: string;
  security24g: 'WPA2-PSK' | 'WPA2/WPA3-SAE';
  enabled5g: boolean;
  ssid5g: string;
  password5g: string;
  channel5g: string;
  bandwidth5g: '40MHz' | '80MHz';
  security5g: 'WPA2-PSK' | 'WPA2/WPA3-SAE';
  pushMethod: OntPushProtocol;
}

export interface OntClientRouterDetails {
  cpeBrand: string;
  cpeModel: string;
  wanMode: OntWanMode;
  pppoeUsername?: string;
  pppoePassword?: string;
  staticIp?: string;
  staticMask?: string;
  staticGateway?: string;
  natEnabled: boolean;
  lanGatewayIp: string;
  webLoginUrl: string;
  webAdminUser: string;
  webAdminPassword: string;
  remoteMgmtEnabled: boolean;
  remoteMgmtPort: number;
  tr069AcsUrl?: string;
  customerName?: string;
  customerPhone?: string;
  installAddress?: string;
}

export interface OntRecord {
  id: string;
  frame: number;
  slot: number;
  port: number;
  ontId: number;
  sn: string;
  model: string;
  description: string;
  status: 'Online' | 'Offline' | 'LOS';
  rxPowerDbm: number | null;
  txPowerDbm: number | null;
  distanceM: number | null;
  lineProfileId: number;
  srvProfileId: number;
  serviceVlan: number | null;
  gemPort: number;
  wifi?: OntWifiConfig;
  clientRouter?: OntClientRouterDetails;
}

export interface AutofindOnt {
  id: string;
  frame: number;
  slot: number;
  port: number;
  sn: string;
  vendorId: string;
  equipmentId: string;
  softwareVersion: string;
  discoveredAt: string;
}

export interface ServicePortRecord {
  index: number;
  vlanId: number;
  fsp: string;
  ontId: number;
  gemPort: number;
  userVlan: number;
  tagTransform: 'translate' | 'transparent' | 'add-double';
  state: 'Up' | 'Down';
}

export interface DbaProfile {
  id: number;
  name: string;
  type: 1 | 2 | 3 | 4 | 5;
  fixKbps: number;
  assureKbps: number;
  maxKbps: number;
}

export interface OntProfile {
  id: number;
  name: string;
  kind: 'line' | 'service';
  dbaProfileId?: number;
  gemPorts?: number;
  ethPorts?: number;
  potsPorts?: number;
  vlanMappings?: string;
}

export interface SwitchPort {
  name: string;
  shortName: string;
  slotGroup: 'GE' | 'XGE';
  adminUp: boolean;
  linkUp: boolean;
  speed: '1000M' | '10G' | '100M' | 'Auto';
  duplex: 'Full' | 'Half' | 'Auto';
  linkType: 'access' | 'trunk' | 'hybrid';
  pvid: number;
  allowedVlans: number[];
  description: string;
  stpEdge: boolean;
  poeEnabled: boolean;
}

export interface CliLogEntry {
  id: string;
  timestamp: string;
  source: 'gui' | 'cli' | 'system';
  prompt: string;
  command: string;
  output: string;
  isError?: boolean;
}

export interface NetworkDevice {
  id: string;
  vendor: string;
  cliDialect: CliDialect;
  name: string;
  hostname: string;
  type: DeviceType;
  model: string;
  softwareVersion: string;
  ipAddress: string;
  protocol: ProtocolType;
  port: number;
  username: string;
  connected: boolean;
  uptime: string;
  unsavedChanges: number;
  boards: OltBoard[];
  vlans: VlanEntry[];
  onts: OntRecord[];
  autofindOnts: AutofindOnt[];
  servicePorts: ServicePortRecord[];
  dbaProfiles: DbaProfile[];
  ontProfiles: OntProfile[];
  switchPorts: SwitchPort[];
  bngServices: BngServiceProfile[];
  natRules: NatRuleRecord[];
  cliHistory: CliLogEntry[];
  stagedCommands: string[];
}
