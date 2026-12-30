import { NetworkDevice } from '../types/network';

export type FirewallRouterRole = 'core-router' | 'firewall-router' | 'combined';

export type FirewallBrandId =
  | 'mikrotik-ros7'
  | 'juniper-junos'
  | 'juniper-srx'
  | 'huawei-vrp'
  | 'huawei-usg'
  | 'cisco-iosxe'
  | 'cisco-iosxr'
  | 'cisco-asa'
  | 'fortinet-fortios'
  | 'paloalto-panos'
  | 'nokia-sros'
  | 'arista-eos'
  | 'zte-zxr10'
  | 'vyos-linux'
  | 'pfsense-opnsense'
  | 'omada-edgerouter';

export interface FirewallBrandOption {
  id: FirewallBrandId;
  name: string;
  category: 'Core Router' | 'Firewall Router' | 'Core & Firewall';
  modelsHint: string;
  fileExt: string;
  defaultWanIf: string;
  defaultLanIf: string;
  defaultLoopbackIf: string;
}

export const FIREWALL_BRANDS: FirewallBrandOption[] = [
  {
    id: 'mikrotik-ros7',
    name: 'MikroTik RouterOS v7',
    category: 'Core & Firewall',
    modelsHint: 'CCR1036, CCR1072, CCR2004, CCR2116, CCR2216, RB5009',
    fileExt: 'rsc',
    defaultWanIf: 'sfp-sfpplus1-WAN',
    defaultLanIf: 'sfp-sfpplus2-SUBSCRIBERS',
    defaultLoopbackIf: 'lo0',
  },
  {
    id: 'juniper-junos',
    name: 'Juniper Junos Core (MX / PTX / ACX)',
    category: 'Core Router',
    modelsHint: 'MX80, MX104, MX204, MX480, MX960, PTX10001, ACX7100',
    fileExt: 'conf',
    defaultWanIf: 'et-0/0/0.0',
    defaultLanIf: 'ae0.0',
    defaultLoopbackIf: 'lo0.0',
  },
  {
    id: 'juniper-srx',
    name: 'Juniper SRX Firewall (Junos Security)',
    category: 'Firewall Router',
    modelsHint: 'SRX300, SRX345, SRX1500, SRX2300, SRX4200, SRX4600, vSRX',
    fileExt: 'conf',
    defaultWanIf: 'reth0.0',
    defaultLanIf: 'reth1.0',
    defaultLoopbackIf: 'lo0.0',
  },
  {
    id: 'huawei-vrp',
    name: 'Huawei VRP Core (NE40E / NE8000 / ME60)',
    category: 'Core Router',
    modelsHint: 'NE40E-X8A, NE8000 M8/F1A, ME60-X8A, S6730/S12700E',
    fileExt: 'cfg',
    defaultWanIf: '100GE0/1/0',
    defaultLanIf: 'Eth-Trunk10',
    defaultLoopbackIf: 'LoopBack0',
  },
  {
    id: 'huawei-usg',
    name: 'Huawei HiSecEngine USG Firewall',
    category: 'Firewall Router',
    modelsHint: 'USG6500E, USG6600E, USG6700E, USG9500 Carrier Firewall',
    fileExt: 'cfg',
    defaultWanIf: 'XGigabitEthernet0/0/1',
    defaultLanIf: 'XGigabitEthernet0/0/2',
    defaultLoopbackIf: 'LoopBack0',
  },
  {
    id: 'cisco-iosxe',
    name: 'Cisco IOS-XE (ASR 1000 / Catalyst 8500)',
    category: 'Core & Firewall',
    modelsHint: 'ASR 1001-HX, ASR 1002-HX, ASR 1009-X, C8500, ISR 4461',
    fileExt: 'txt',
    defaultWanIf: 'TenGigabitEthernet0/0/0',
    defaultLanIf: 'Port-channel1',
    defaultLoopbackIf: 'Loopback0',
  },
  {
    id: 'cisco-iosxr',
    name: 'Cisco IOS-XR (ASR 9000 / NCS 5500)',
    category: 'Core Router',
    modelsHint: 'ASR 9001, ASR 9904, ASR 9910, ASR 9922, NCS 55A1/5500',
    fileExt: 'txt',
    defaultWanIf: 'HundredGigE0/0/0/0',
    defaultLanIf: 'Bundle-Ether10',
    defaultLoopbackIf: 'Loopback0',
  },
  {
    id: 'cisco-asa',
    name: 'Cisco ASA / Secure Firewall (FTD)',
    category: 'Firewall Router',
    modelsHint: 'Secure Firewall 3100, 4100, ASA 5500-X, Firepower 2100',
    fileExt: 'txt',
    defaultWanIf: 'outside',
    defaultLanIf: 'inside',
    defaultLoopbackIf: 'management',
  },
  {
    id: 'fortinet-fortios',
    name: 'Fortinet FortiGate (FortiOS)',
    category: 'Firewall Router',
    modelsHint: 'FG-100F, FG-400F, FG-600F, FG-1800F, FG-3000F, FG-4400F',
    fileExt: 'conf',
    defaultWanIf: 'port1',
    defaultLanIf: 'port2',
    defaultLoopbackIf: 'loopback0',
  },
  {
    id: 'paloalto-panos',
    name: 'Palo Alto Networks (PAN-OS)',
    category: 'Firewall Router',
    modelsHint: 'PA-1410, PA-3410, PA-5410, PA-5450, PA-7000 Series',
    fileExt: 'txt',
    defaultWanIf: 'ethernet1/1',
    defaultLanIf: 'ethernet1/2',
    defaultLoopbackIf: 'loopback.1',
  },
  {
    id: 'nokia-sros',
    name: 'Nokia SR OS (7750 SR / 7250 IXR)',
    category: 'Core Router',
    modelsHint: '7750 SR-1, SR-7s, SR-14s, 7250 IXR-e/R6',
    fileExt: 'cfg',
    defaultWanIf: 'to-upstream-transit',
    defaultLanIf: 'to-subscriber-bng',
    defaultLoopbackIf: 'system',
  },
  {
    id: 'arista-eos',
    name: 'Arista EOS (7280R3 / 7500R3 / 7050X3)',
    category: 'Core Router',
    modelsHint: '7280R3, 7280SR3, 7500R3, 7050X3, 7060X',
    fileExt: 'txt',
    defaultWanIf: 'Ethernet1/1',
    defaultLanIf: 'Port-Channel10',
    defaultLoopbackIf: 'Loopback0',
  },
  {
    id: 'zte-zxr10',
    name: 'ZTE ZXR10 (M6000-S / T8000 / C600 Uplink)',
    category: 'Core Router',
    modelsHint: 'ZXR10 M6000-3S/8S/18S, ZXR10 T8000, ZXA10 C600',
    fileExt: 'txt',
    defaultWanIf: 'xgei-0/1/0/1',
    defaultLanIf: 'smartgroup1',
    defaultLoopbackIf: 'loopback1',
  },
  {
    id: 'vyos-linux',
    name: 'VyOS / Linux FRR ISP Router',
    category: 'Core & Firewall',
    modelsHint: 'VyOS 1.4/1.5 Rolling, FRRouting, Linux x86 Core/Edge',
    fileExt: 'conf',
    defaultWanIf: 'eth0',
    defaultLanIf: 'bond0',
    defaultLoopbackIf: 'lo',
  },
  {
    id: 'pfsense-opnsense',
    name: 'pfSense / OPNsense (FreeBSD pf)',
    category: 'Firewall Router',
    modelsHint: 'Netgate 6100/8200/1541, OPNsense DEC2750/DEC4040',
    fileExt: 'conf',
    defaultWanIf: 'ix0',
    defaultLanIf: 'ix1',
    defaultLoopbackIf: 'lo0',
  },
  {
    id: 'omada-edgerouter',
    name: 'Ubiquiti EdgeRouter / TP-Link Omada',
    category: 'Core & Firewall',
    modelsHint: 'EdgeRouter Infinity ER-8-XG, ER-4, Omada ER8411',
    fileExt: 'txt',
    defaultWanIf: 'eth0',
    defaultLanIf: 'eth1',
    defaultLoopbackIf: 'lo',
  },
];

export type IspRuleModuleId =
  | 'copp_mgmt'
  | 'bogon_martian'
  | 'bcp38_urpf'
  | 'ddos_flood'
  | 'udp_amplification'
  | 'bgp_routing_guard'
  | 'infra_isolation'
  | 'abuse_spam_ports'
  | 'stateful_scan_bruteforce'
  | 'cgnat_pppoe_guard'
  | 'dns_resolver_guard'
  | 'tr069_cpe_guard';

export interface IspRuleModuleDefinition {
  id: IspRuleModuleId;
  title: string;
  category: 'Control Plane' | 'Edge / Transit' | 'DDoS & Flood' | 'Subscriber & Abuse';
  recommendedFor: FirewallRouterRole;
  summary: string;
  portsOrVectors: string;
}

export const ISP_FIREWALL_MODULES: IspRuleModuleDefinition[] = [
  {
    id: 'copp_mgmt',
    title: 'Control-Plane & Management Shield (CoPP / Protect-RE)',
    category: 'Control Plane',
    recommendedFor: 'combined',
    summary:
      'Allow SSH, Winbox, HTTPS/API, and SNMP strictly from your NOC Management CIDR; rate-limit ICMP; drop all unauthorized traffic targeting the router CPU.',
    portsOrVectors: 'TCP 22, 443, 8291, 8728 · UDP 161 · ICMP',
  },
  {
    id: 'bogon_martian',
    title: 'WAN Bogon & Martian Ingress Filter (RFC 1918 / 6890)',
    category: 'Edge / Transit',
    recommendedFor: 'core-router',
    summary:
      'Drop spoofed private, loopback, link-local, documentation, and unallocated bogon source prefixes arriving on external upstream transit links.',
    portsOrVectors: '0.0.0.0/8, 10/8, 100.64/10, 127/8, 172.16/12, 192.168/16, 224/4+',
  },
  {
    id: 'bcp38_urpf',
    title: 'BCP38 Anti-Spoofing & uRPF (Source Validation)',
    category: 'Edge / Transit',
    recommendedFor: 'core-router',
    summary:
      'Permit customer egress ONLY from your legitimate ISP public allocation or CGNAT subnet and enable Unicast RPF to stop outbound IP spoofing.',
    portsOrVectors: 'RFC 2827 / BCP38 · Loose/Strict uRPF',
  },
  {
    id: 'ddos_flood',
    title: 'DDoS SYN / UDP / ICMP Flood & Malformed TCP Drop',
    category: 'DDoS & Flood',
    recommendedFor: 'combined',
    summary:
      'Mitigate volumetric SYN floods (SYN cookies/proxy), UDP/ICMP floods, TCP XMAS/NULL/FIN-SYN attacks, and tiny/fragmented ICMP packets in hardware/RAW.',
    portsOrVectors: 'TCP SYN Limit · Invalid Flags · ICMP/UDP Policing',
  },
  {
    id: 'udp_amplification',
    title: 'UDP Amplification & Reflection Blocker',
    category: 'DDoS & Flood',
    recommendedFor: 'combined',
    summary:
      'Block major ISP amplification/reflection DDoS vectors across WAN ingress & subscriber edges: Memcached, SSDP, CLDAP, CharGEN, NTP monlist, and open SNMP.',
    portsOrVectors: 'UDP 17, 19, 123, 161, 389, 1900, 11211',
  },
  {
    id: 'bgp_routing_guard',
    title: 'BGP & Routing Protocol Protection (GTSM TTL=255)',
    category: 'Control Plane',
    recommendedFor: 'core-router',
    summary:
      'Restrict eBGP TCP/179 strictly to configured Upstream/IXP neighbor IPs with TTL security, and block spoofed OSPF/LDP/BGP packets from customer ports.',
    portsOrVectors: 'TCP 179 (eBGP) · IP 89 (OSPF) · UDP 3784 (BFD)',
  },
  {
    id: 'infra_isolation',
    title: 'Core, OLT & Billing Infrastructure Isolation',
    category: 'Subscriber & Abuse',
    recommendedFor: 'combined',
    summary:
      'Block subscriber CGNAT/PPPoE pools from reaching OLT/Switch management subnets, core loopbacks, RADIUS/AAA, and internal billing networks.',
    portsOrVectors: 'Customer Pool -> Infra/OLT Mgmt = DROP',
  },
  {
    id: 'abuse_spam_ports',
    title: 'Abuse, Spam & Worm Port Filter (SMTP 25 / SMB 445)',
    category: 'Subscriber & Abuse',
    recommendedFor: 'firewall-router',
    summary:
      'Stop residential botnet spam (outbound TCP 25, keeping 587/465 open) and block WAN-to-subscriber SMB (445), NetBIOS (135–139), Telnet (23), and TFTP (69).',
    portsOrVectors: 'TCP 23, 25, 135-139, 445 · UDP 69, 137-138',
  },
  {
    id: 'stateful_scan_bruteforce',
    title: 'Stateful Conntrack, Port-Scan & Brute-Force Guard',
    category: 'DDoS & Flood',
    recommendedFor: 'firewall-router',
    summary:
      'Fast-path established/related flows, drop invalid connection states, detect rapid port scanners, and auto-quarantine SSH/Winbox/RDP brute-force IPs.',
    portsOrVectors: 'Established/Related · Invalid Drop · Brute-Force Ban',
  },
  {
    id: 'cgnat_pppoe_guard',
    title: 'CGNAT Pool Protection, PPPoE MSS Clamp & Syslog',
    category: 'Subscriber & Abuse',
    recommendedFor: 'firewall-router',
    summary:
      'Block unsolicited inbound probes hitting your CGNAT public pool, clamp PPPoE TCP MSS to 1440 bytes to prevent MTU blackholing, and forward drop logs to Syslog.',
    portsOrVectors: 'TCP MSS 1440 · CGNAT Inbound Shield · Syslog 514',
  },
  {
    id: 'dns_resolver_guard',
    title: 'Open DNS Resolver Protection (Prevent DNS Abuse)',
    category: 'DDoS & Flood',
    recommendedFor: 'combined',
    summary:
      'Block external internet hosts from querying your ISP recursive DNS servers on UDP/TCP 53 while permitting your own subscribers and internal servers.',
    portsOrVectors: 'UDP/TCP 53 WAN -> ISP Resolver = DROP',
  },
  {
    id: 'tr069_cpe_guard',
    title: 'TR-069 / CWMP (7547) & ONT Remote Access Guard',
    category: 'Subscriber & Abuse',
    recommendedFor: 'firewall-router',
    summary:
      'Block internet scanners from reaching customer ONT/CPE CWMP (7547) and HTTP/SSH management ports while permitting your ISP ACS server IP.',
    portsOrVectors: 'TCP 7547, 8080, 8443 -> Only ACS IP Allowed',
  },
];

export interface CustomFirewallRule {
  id: string;
  name: string;
  direction: 'input' | 'forward-in' | 'forward-out';
  action: 'accept' | 'drop' | 'log-drop';
  protocol: 'any' | 'tcp' | 'udp' | 'icmp';
  sourceCidr: string;
  destCidr: string;
  port: string;
  comment: string;
}

export interface IspFirewallConfig {
  brand: FirewallBrandId;
  routerRole: FirewallRouterRole;
  hostname: string;
  wanInterface: string;
  lanInterface: string;
  loopbackInterface: string;
  mgmtCidr: string;
  infraMgmtCidr: string;
  ispPublicPrefix: string;
  cgnatPool: string;
  cgnatPublicPool: string;
  bgpPeers: string;
  ispDnsServers: string;
  acsServerIp: string;
  syslogServer: string;
  synLimitRate: number;
  icmpLimitRate: number;
  enabledModules: Record<IspRuleModuleId, boolean>;
  customRules: CustomFirewallRule[];
}

export const DEFAULT_ENABLED_MODULES: Record<IspRuleModuleId, boolean> = {
  copp_mgmt: true,
  bogon_martian: true,
  bcp38_urpf: true,
  ddos_flood: true,
  udp_amplification: true,
  bgp_routing_guard: true,
  infra_isolation: true,
  abuse_spam_ports: true,
  stateful_scan_bruteforce: true,
  cgnat_pppoe_guard: true,
  dns_resolver_guard: true,
  tr069_cpe_guard: true,
};

export const BOGON_PREFIXES = [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '198.51.100.0/24',
  '203.0.113.0/24',
  '224.0.0.0/4',
  '240.0.0.0/4',
];

export function detectFirewallBrandForDevice(device: NetworkDevice): FirewallBrandId {
  const vendor = device.vendor.toLowerCase();
  const model = device.model.toLowerCase();
  if (vendor.includes('mikrotik')) return 'mikrotik-ros7';
  if (vendor.includes('juniper')) {
    return model.includes('srx') ? 'juniper-srx' : 'juniper-junos';
  }
  if (vendor.includes('huawei')) {
    return model.includes('usg') || model.includes('hisec') ? 'huawei-usg' : 'huawei-vrp';
  }
  if (vendor.includes('cisco')) {
    if (model.includes('asa') || model.includes('firewall') || model.includes('ftd')) {
      return 'cisco-asa';
    }
    if (model.includes('asr 9') || model.includes('ncs') || model.includes('ios-xr')) {
      return 'cisco-iosxr';
    }
    return 'cisco-iosxe';
  }
  if (vendor.includes('nokia')) return 'nokia-sros';
  if (vendor.includes('arista')) return 'arista-eos';
  if (vendor.includes('zte')) return 'zte-zxr10';
  if (vendor.includes('forti')) return 'fortinet-fortios';
  if (vendor.includes('palo')) return 'paloalto-panos';
  if (vendor.includes('tp-link') || vendor.includes('omada') || vendor.includes('ubiquiti')) {
    return 'omada-edgerouter';
  }
  return 'mikrotik-ros7';
}

function parseList(raw: string, fallback: string[]): string[] {
  const items = raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
}

function cidrToCiscoWildcard(cidr: string): string {
  const [ip, prefixStr] = cidr.trim().split('/');
  if (!ip) return 'any';
  const prefix = prefixStr !== undefined ? Number(prefixStr) : 32;
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) return `${ip} 0.0.0.0`;
  if (prefix === 0) return 'any';
  if (prefix === 32) return `host ${ip}`;
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  const wildcard = (~mask) >>> 0;
  const octets = [
    (wildcard >>> 24) & 255,
    (wildcard >>> 16) & 255,
    (wildcard >>> 8) & 255,
    wildcard & 255,
  ];
  return `${ip} ${octets.join('.')}`;
}

function cidrToMask(cidr: string): { ip: string; mask: string } {
  const [ip, prefixStr] = cidr.trim().split('/');
  const prefix = prefixStr !== undefined ? Number(prefixStr) : 32;
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
    return { ip: ip || '0.0.0.0', mask: '255.255.255.255' };
  }
  const maskInt = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  const mask = [
    (maskInt >>> 24) & 255,
    (maskInt >>> 16) & 255,
    (maskInt >>> 8) & 255,
    maskInt & 255,
  ].join('.');
  return { ip: ip || '0.0.0.0', mask };
}

function sanitizeName(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40) || 'CUSTOM_RULE';
}

export interface GeneratedFirewallScript {
  brandName: string;
  roleLabel: string;
  fileName: string;
  ruleCount: number;
  lines: string[];
  notes: string[];
}

export function generateIspFirewallScript(
  cfg: IspFirewallConfig
): GeneratedFirewallScript {
  const brandMeta =
    FIREWALL_BRANDS.find((b) => b.id === cfg.brand) ?? FIREWALL_BRANDS[0];
  const roleLabel =
    cfg.routerRole === 'core-router'
      ? 'ISP Core / Edge Router (Stateless Fast-Path + CoPP)'
      : cfg.routerRole === 'firewall-router'
        ? 'Dedicated ISP Firewall Router (Stateful Perimeter & Subscriber Guard)'
        : 'Combined ISP Core + Stateful Firewall Router';

  const peers = parseList(cfg.bgpPeers, ['198.51.100.1']);
  const dnsList = parseList(cfg.ispDnsServers, ['203.0.113.53']);
  const m = cfg.enabledModules;

  const lines: string[] = [];
  const notes: string[] = [];

  const headerComment = (char: string) => {
    lines.push(`${char} =========================================================================`);
    lines.push(`${char} OptiRoute ISP Firewall & Security Policy Script`);
    lines.push(`${char} Brand / OS  : ${brandMeta.name}`);
    lines.push(`${char} Router Role : ${roleLabel}`);
    lines.push(`${char} Hostname    : ${cfg.hostname}`);
    lines.push(`${char} WAN / LAN   : ${cfg.wanInterface}  <-->  ${cfg.lanInterface}`);
    lines.push(`${char} NOC Mgmt    : ${cfg.mgmtCidr}  |  Infra/OLT: ${cfg.infraMgmtCidr}`);
    lines.push(`${char} Public/CGNAT: ${cfg.ispPublicPrefix}  |  ${cfg.cgnatPool}`);
    lines.push(`${char} =========================================================================`);
    lines.push('');
  };

  switch (cfg.brand) {
    case 'mikrotik-ros7': {
      headerComment('#');
      lines.push(`/system identity set name="${cfg.hostname}"`);
      if (m.bcp38_urpf) {
        lines.push('/ip settings set rp-filter=loose tcp-syncookies=yes max-neighbor-entries=16384');
      } else if (m.ddos_flood) {
        lines.push('/ip settings set tcp-syncookies=yes');
      }
      lines.push('');
      lines.push('# --- 1. Interface Lists & Address Lists ---');
      lines.push('/interface list add name=WAN_TRANSIT comment="ISP Upstream Transit"');
      lines.push('/interface list add name=LAN_SUBSCRIBERS comment="Customer / BNG Access"');
      lines.push(`/interface list member add list=WAN_TRANSIT interface=${cfg.wanInterface}`);
      lines.push(`/interface list member add list=LAN_SUBSCRIBERS interface=${cfg.lanInterface}`);
      lines.push(`/ip firewall address-list add list=NOC_MGMT address=${cfg.mgmtCidr} comment="Trusted ISP NOC Management"`);
      lines.push(`/ip firewall address-list add list=INFRA_CORE address=${cfg.infraMgmtCidr} comment="OLT / Switch / Core Mgmt"`);
      lines.push(`/ip firewall address-list add list=ISP_PUBLIC address=${cfg.ispPublicPrefix} comment="ISP Allocated Public IP Block"`);
      lines.push(`/ip firewall address-list add list=CGNAT_SUBSCRIBERS address=${cfg.cgnatPool} comment="RFC 6598 Subscriber Pool"`);
      lines.push(`/ip firewall address-list add list=CGNAT_PUBLIC address=${cfg.cgnatPublicPool} comment="CGNAT Outside Public Pool"`);
      peers.forEach((p) => {
        lines.push(`/ip firewall address-list add list=BGP_PEERS address=${p} comment="Authorized eBGP Neighbor"`);
      });
      dnsList.forEach((d) => {
        lines.push(`/ip firewall address-list add list=ISP_DNS address=${d} comment="ISP Authoritative/Recursive DNS"`);
      });
      lines.push(`/ip firewall address-list add list=ISP_ACS address=${cfg.acsServerIp} comment="TR-069 ACS Server"`);

      if (m.bogon_martian) {
        lines.push('');
        lines.push('# --- 2. Bogon & Martian Prefix List (RFC 1918 / RFC 6890) ---');
        BOGON_PREFIXES.forEach((prefix) => {
          lines.push(`/ip firewall address-list add list=BOGONS address=${prefix} comment="RFC6890 Bogon"`);
        });
      }

      lines.push('');
      lines.push('# --- 3. RAW Table (Hardware-Speed Pre-Conntrack DDoS & Bogon Drop) ---');
      if (m.bogon_martian) {
        lines.push(
          '/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT src-address-list=BOGONS action=drop comment="Drop Bogons/Martians from WAN Transit"'
        );
      }
      if (m.ddos_flood) {
        lines.push(
          '/ip firewall raw add chain=prerouting protocol=tcp tcp-flags=fin,syn,rst,psh,ack,urg action=drop comment="Drop TCP XMAS flood"'
        );
        lines.push(
          '/ip firewall raw add chain=prerouting protocol=tcp tcp-flags=!fin,!syn,!rst,!psh,!ack,!urg action=drop comment="Drop TCP NULL scan"'
        );
        lines.push(
          '/ip firewall raw add chain=prerouting protocol=tcp tcp-flags=fin,syn action=drop comment="Drop malformed FIN+SYN"'
        );
        lines.push(
          '/ip firewall raw add chain=prerouting protocol=tcp tcp-flags=syn,rst action=drop comment="Drop malformed SYN+RST"'
        );
        lines.push(
          `/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT protocol=tcp tcp-flags=syn limit=${cfg.synLimitRate},500:packet action=accept comment="Allow Normal SYN Rate"`
        );
        lines.push(
          '/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT protocol=tcp tcp-flags=syn action=drop comment="Drop Excess SYN Flood in RAW"'
        );
      }
      if (m.udp_amplification) {
        lines.push(
          '/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT protocol=udp dst-port=17,19,123,161,389,1900,11211 action=drop comment="Block UDP Amplification/Reflection Vectors (WAN)"'
        );
      }
      if (m.dns_resolver_guard) {
        lines.push(
          '/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT protocol=udp dst-port=53 dst-address-list=ISP_DNS action=drop comment="Prevent Open DNS Resolver Abuse from Internet"'
        );
        lines.push(
          '/ip firewall raw add chain=prerouting in-interface-list=WAN_TRANSIT protocol=tcp dst-port=53 dst-address-list=ISP_DNS action=drop comment="Prevent External TCP/53 Recursion Abuse"'
        );
      }
      if (cfg.routerRole === 'core-router') {
        lines.push(
          '/ip firewall raw add chain=prerouting action=notrack src-address-list=ISP_PUBLIC comment="Core Router Fast-Path: Bypass Conntrack for Routed Public Transit"'
        );
      }

      lines.push('');
      lines.push('# --- 4. INPUT Chain (Control-Plane & Router CPU Protection) ---');
      lines.push(
        '/ip firewall filter add chain=input connection-state=established,related,untracked action=accept comment="Accept Established/Related to Router"'
      );
      lines.push(
        '/ip firewall filter add chain=input connection-state=invalid action=drop comment="Drop Invalid Input Packets"'
      );
      if (m.copp_mgmt) {
        lines.push(
          '/ip firewall filter add chain=input src-address-list=NOC_MGMT protocol=tcp dst-port=22,443,8291,8728,8729 action=accept comment="Allow NOC Management (SSH/HTTPS/Winbox/API)"'
        );
        lines.push(
          '/ip firewall filter add chain=input src-address-list=NOC_MGMT protocol=udp dst-port=161 action=accept comment="Allow NOC SNMP Monitoring"'
        );
      }
      if (m.bgp_routing_guard) {
        lines.push(
          '/ip firewall filter add chain=input src-address-list=BGP_PEERS protocol=tcp dst-port=179 action=accept comment="Allow Authorized eBGP Peers (TCP 179)"'
        );
        lines.push(
          '/ip firewall filter add chain=input in-interface-list=LAN_SUBSCRIBERS protocol=tcp dst-port=179 action=drop comment="Drop Spoofed BGP from Subscribers"'
        );
        lines.push(
          '/ip firewall filter add chain=input in-interface-list=LAN_SUBSCRIBERS protocol=ospf action=drop comment="Drop Unauthorized OSPF from Subscribers"'
        );
      }
      if (m.ddos_flood || m.copp_mgmt) {
        lines.push(
          `/ip firewall filter add chain=input protocol=icmp limit=${cfg.icmpLimitRate},20:packet action=accept comment="Rate-Limit ICMP to Control Plane"`
        );
      }
      if (m.stateful_scan_bruteforce) {
        lines.push(
          '/ip firewall filter add chain=input protocol=tcp dst-port=22,23,8291 src-address-list=!NOC_MGMT action=add-src-to-address-list address-list=BRUTEFORCE_BLACKLIST address-list-timeout=1d comment="Auto-Blacklist Unauthorized Mgmt Scanners"'
        );
        lines.push(
          '/ip firewall filter add chain=input src-address-list=BRUTEFORCE_BLACKLIST action=drop comment="Drop Blacklisted Brute-Force IPs"'
        );
      }
      if (m.copp_mgmt) {
        lines.push(
          '/ip firewall filter add chain=input action=drop log=yes log-prefix="ISP_COPP_DROP:" comment="Default Drop All Other Control-Plane Input"'
        );
      }

      lines.push('');
      lines.push('# --- 5. FORWARD Chain (Transit, BCP38, Subscriber & Abuse Protection) ---');
      if (cfg.routerRole !== 'core-router' && m.stateful_scan_bruteforce) {
        lines.push(
          '/ip firewall filter add chain=forward connection-state=established,related action=fasttrack-connection hw-offload=yes comment="Hardware FastTrack Established Flows"'
        );
        lines.push(
          '/ip firewall filter add chain=forward connection-state=established,related,untracked action=accept comment="Accept Established/Related Forwarded Flows"'
        );
        lines.push(
          '/ip firewall filter add chain=forward connection-state=invalid action=drop comment="Drop Invalid Forwarded Packets"'
        );
      }
      if (m.bcp38_urpf) {
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=LAN_SUBSCRIBERS src-address-list=!CGNAT_SUBSCRIBERS action=jump jump-target=BCP38_CHECK comment="Verify BCP38 Customer Source IP"'
        );
        lines.push(
          '/ip firewall filter add chain=BCP38_CHECK src-address-list=ISP_PUBLIC action=return comment="Allow Legitimate ISP Public Customers"'
        );
        lines.push(
          '/ip firewall filter add chain=BCP38_CHECK action=drop log=yes log-prefix="BCP38_SPOOF:" comment="Drop Spoofed Outbound Customer Source IP"'
        );
      }
      if (m.infra_isolation) {
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=LAN_SUBSCRIBERS dst-address-list=INFRA_CORE action=drop comment="Isolate OLT/Switch/Core Management from Subscribers"'
        );
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=LAN_SUBSCRIBERS dst-address-list=NOC_MGMT action=drop comment="Block Subscribers from Reaching NOC Subnet"'
        );
      }
      if (m.abuse_spam_ports) {
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=LAN_SUBSCRIBERS protocol=tcp dst-port=25 action=drop comment="Block Outbound Residential SMTP/25 Spam (Allow 587/465)"'
        );
        lines.push(
          '/ip firewall filter add chain=forward protocol=tcp dst-port=23,135-139,445 action=drop comment="Block Telnet, NetBIOS & SMB/445 Worm Propagation"'
        );
        lines.push(
          '/ip firewall filter add chain=forward protocol=udp dst-port=69,137-138 action=drop comment="Block TFTP & NetBIOS UDP"'
        );
      }
      if (m.tr069_cpe_guard) {
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=WAN_TRANSIT src-address-list=!ISP_ACS protocol=tcp dst-port=7547,8080,8443 action=drop comment="Block External Internet Access to CPE TR-069/CWMP & Web Mgmt"'
        );
      }
      if (m.cgnat_pppoe_guard) {
        lines.push(
          '/ip firewall filter add chain=forward in-interface-list=WAN_TRANSIT dst-address-list=CGNAT_PUBLIC connection-nat-state=!dstnat action=drop comment="Drop Unsolicited Inbound Probes to CGNAT Pool"'
        );
        lines.push(
          '/ip firewall mangle add chain=forward protocol=tcp tcp-flags=syn tcp-mss=1441-65535 action=change-mss new-mss=1440 passthrough=yes comment="PPPoE Subscriber TCP MSS Clamping (1440)"'
        );
        lines.push(
          `/system logging action set remote remote=${cfg.syslogServer} remote-port=514`
        );
      }

      if (cfg.customRules.length > 0) {
        lines.push('');
        lines.push('# --- 6. Custom ISP Firewall Rules ---');
        cfg.customRules.forEach((r) => {
          const chain = r.direction === 'input' ? 'input' : 'forward';
          const ifClause =
            r.direction === 'forward-in'
              ? ' in-interface-list=WAN_TRANSIT'
              : r.direction === 'forward-out'
                ? ' in-interface-list=LAN_SUBSCRIBERS'
                : '';
          const proto = r.protocol === 'any' ? '' : ` protocol=${r.protocol}`;
          const src = r.sourceCidr && r.sourceCidr !== 'any' ? ` src-address=${r.sourceCidr}` : '';
          const dst = r.destCidr && r.destCidr !== 'any' ? ` dst-address=${r.destCidr}` : '';
          const port =
            r.port && (r.protocol === 'tcp' || r.protocol === 'udp') ? ` dst-port=${r.port}` : '';
          const act =
            r.action === 'accept'
              ? 'action=accept'
              : r.action === 'log-drop'
                ? `action=drop log=yes log-prefix="${sanitizeName(r.name)}:"`
                : 'action=drop';
          lines.push(
            `/ip firewall filter add chain=${chain}${ifClause}${proto}${src}${dst}${port} ${act} comment="${r.name}: ${r.comment}"`
          );
        });
      }

      notes.push(
        'RouterOS v7 RAW rules execute before Connection Tracking, protecting CCR1036/CCR2116/CCR2216 CPUs during multi-Mpps DDoS floods.'
      );
      notes.push(
        'In Core Router mode, notrack bypasses conntrack for routed public prefixes so full 10G/100G line-rate forwarding is maintained.'
      );
      break;
    }

    case 'juniper-junos': {
      headerComment('#');
      lines.push(`set system host-name ${cfg.hostname}`);
      lines.push(`set policy-options prefix-list NOC-MGMT ${cfg.mgmtCidr}`);
      lines.push(`set policy-options prefix-list INFRA-CORE ${cfg.infraMgmtCidr}`);
      lines.push(`set policy-options prefix-list ISP-PUBLIC ${cfg.ispPublicPrefix}`);
      lines.push(`set policy-options prefix-list CGNAT-POOL ${cfg.cgnatPool}`);
      peers.forEach((p) => lines.push(`set policy-options prefix-list BGP-PEERS ${p}/32`));
      dnsList.forEach((d) => lines.push(`set policy-options prefix-list ISP-DNS ${d}/32`));
      lines.push(`set policy-options prefix-list ISP-ACS ${cfg.acsServerIp}/32`);
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => lines.push(`set policy-options prefix-list BOGONS ${b}`));
      }

      lines.push('');
      lines.push('# --- 1. Hardware Policers (ICMP & SYN Flood Protection) ---');
      lines.push(
        `set firewall policer POLICER-ICMP if-exceeding bandwidth-limit 1m burst-size-limit 64k`
      );
      lines.push('set firewall policer POLICER-ICMP then discard');
      lines.push(
        `set firewall policer POLICER-SYN-FLOOD if-exceeding bandwidth-limit 50m burst-size-limit 256k`
      );
      lines.push('set firewall policer POLICER-SYN-FLOOD then discard');

      lines.push('');
      lines.push('# --- 2. PROTECT-RE Filter (Control-Plane Protection on lo0.0) ---');
      if (m.copp_mgmt) {
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-MGMT from source-prefix-list NOC-MGMT');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-MGMT from protocol tcp');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-MGMT from destination-port [ ssh https 830 ]');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-MGMT then accept');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-SNMP from source-prefix-list NOC-MGMT');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-SNMP from protocol udp');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-SNMP from destination-port snmp');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-NOC-SNMP then accept');
      }
      if (m.bgp_routing_guard) {
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-EBGP from source-prefix-list BGP-PEERS');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-EBGP from protocol tcp');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-EBGP from port bgp');
        lines.push('set firewall family inet filter PROTECT-RE term ALLOW-EBGP then accept');
      }
      if (m.ddos_flood || m.copp_mgmt) {
        lines.push('set firewall family inet filter PROTECT-RE term RATE-LIMIT-ICMP from protocol icmp');
        lines.push('set firewall family inet filter PROTECT-RE term RATE-LIMIT-ICMP then policer POLICER-ICMP');
        lines.push('set firewall family inet filter PROTECT-RE term RATE-LIMIT-ICMP then accept');
      }
      lines.push('set firewall family inet filter PROTECT-RE term DEFAULT-DROP then count RE-DROPPED');
      lines.push('set firewall family inet filter PROTECT-RE term DEFAULT-DROP then log');
      lines.push('set firewall family inet filter PROTECT-RE term DEFAULT-DROP then discard');
      lines.push(`set interfaces ${cfg.loopbackInterface} family inet filter input PROTECT-RE`);

      lines.push('');
      lines.push('# --- 3. WAN Transit Ingress Filter (Hardware ASIC Line-Rate) ---');
      if (m.bogon_martian) {
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-BOGONS from source-prefix-list BOGONS');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-BOGONS then count BOGON-DROPS');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-BOGONS then discard');
      }
      if (m.udp_amplification) {
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-UDP-AMP from protocol udp');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-UDP-AMP from port [ 17 19 123 161 389 1900 11211 ]');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-UDP-AMP then count UDP-AMP-DROPS');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term DROP-UDP-AMP then discard');
      }
      if (m.dns_resolver_guard) {
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-OPEN-DNS from destination-prefix-list ISP-DNS');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-OPEN-DNS from protocol [ udp tcp ]');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-OPEN-DNS from destination-port 53');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-OPEN-DNS then discard');
      }
      if (m.tr069_cpe_guard) {
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term ALLOW-ACS-TR069 from source-prefix-list ISP-ACS');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term ALLOW-ACS-TR069 from protocol tcp');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term ALLOW-ACS-TR069 from destination-port 7547');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term ALLOW-ACS-TR069 then accept');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-EXT-TR069 from protocol tcp');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-EXT-TR069 from destination-port [ 7547 8080 8443 ]');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term BLOCK-EXT-TR069 then discard');
      }
      if (m.ddos_flood) {
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term POLICE-SYN-FLOOD from protocol tcp');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term POLICE-SYN-FLOOD from tcp-flags "(syn & !ack)"');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term POLICE-SYN-FLOOD then policer POLICER-SYN-FLOOD');
        lines.push('set firewall family inet filter WAN-TRANSIT-IN term POLICE-SYN-FLOOD then accept');
      }
      lines.push('set firewall family inet filter WAN-TRANSIT-IN term ACCEPT-TRANSIT then accept');
      lines.push(`set interfaces ${cfg.wanInterface} family inet filter input WAN-TRANSIT-IN`);

      lines.push('');
      lines.push('# --- 4. Subscriber Edge Ingress Filter (BCP38, Infra Isolation & Abuse) ---');
      if (m.infra_isolation) {
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-INFRA from destination-prefix-list INFRA-CORE');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-INFRA then discard');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-NOC from destination-prefix-list NOC-MGMT');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-NOC then discard');
      }
      if (m.abuse_spam_ports) {
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-SPAM-SMB from protocol tcp');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-SPAM-SMB from destination-port [ 23 25 135-139 445 ]');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-SPAM-SMB then count ABUSE-DROPS');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term BLOCK-SPAM-SMB then discard');
      }
      if (m.bcp38_urpf) {
        lines.push('set firewall family inet filter SUBSCRIBER-IN term ALLOW-BCP38-PUBLIC from source-prefix-list ISP-PUBLIC');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term ALLOW-BCP38-PUBLIC then accept');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term ALLOW-BCP38-CGNAT from source-prefix-list CGNAT-POOL');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term ALLOW-BCP38-CGNAT then accept');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term DROP-SPOOFED then count BCP38-SPOOF');
        lines.push('set firewall family inet filter SUBSCRIBER-IN term DROP-SPOOFED then discard');
        lines.push(`set interfaces ${cfg.lanInterface} family inet rpf-check mode loose`);
      } else {
        lines.push('set firewall family inet filter SUBSCRIBER-IN term ACCEPT-ALL then accept');
      }
      lines.push(`set interfaces ${cfg.lanInterface} family inet filter input SUBSCRIBER-IN`);

      if (m.cgnat_pppoe_guard) {
        lines.push(`set system syslog host ${cfg.syslogServer} any notice`);
        lines.push('set system ddos-protection global');
      }

      if (cfg.customRules.length > 0) {
        lines.push('');
        lines.push('# --- 5. Custom Junos Firewall Terms ---');
        cfg.customRules.forEach((r) => {
          const filterName =
            r.direction === 'input'
              ? 'PROTECT-RE'
              : r.direction === 'forward-in'
                ? 'WAN-TRANSIT-IN'
                : 'SUBSCRIBER-IN';
          const term = sanitizeName(r.name).toUpperCase();
          if (r.sourceCidr && r.sourceCidr !== 'any') {
            lines.push(`set firewall family inet filter ${filterName} term ${term} from source-address ${r.sourceCidr}`);
          }
          if (r.destCidr && r.destCidr !== 'any') {
            lines.push(`set firewall family inet filter ${filterName} term ${term} from destination-address ${r.destCidr}`);
          }
          if (r.protocol !== 'any') {
            lines.push(`set firewall family inet filter ${filterName} term ${term} from protocol ${r.protocol}`);
          }
          if (r.port && (r.protocol === 'tcp' || r.protocol === 'udp')) {
            lines.push(`set firewall family inet filter ${filterName} term ${term} from destination-port ${r.port}`);
          }
          if (r.action === 'log-drop') {
            lines.push(`set firewall family inet filter ${filterName} term ${term} then log`);
          }
          lines.push(
            `set firewall family inet filter ${filterName} term ${term} then ${r.action === 'accept' ? 'accept' : 'discard'}`
          );
        });
      }

      lines.push('commit check');
      lines.push('commit and-quit');
      notes.push(
        'Stateless Junos filters on MX80/MX104/MX204/MX480/MX960 run inside Trio/Triton ASICs at 100% hardware wire speed with zero CPU impact.'
      );
      break;
    }

    case 'juniper-srx': {
      headerComment('#');
      lines.push(`set system host-name ${cfg.hostname}`);
      lines.push(`set security zones security-zone UNTRUST interfaces ${cfg.wanInterface}`);
      lines.push(`set security zones security-zone TRUST-SUBSCRIBERS interfaces ${cfg.lanInterface}`);
      if (m.copp_mgmt) {
        lines.push('set security zones security-zone UNTRUST host-inbound-traffic system-services ping');
        lines.push('set security zones security-zone UNTRUST host-inbound-traffic protocols bgp');
        lines.push('set security zones security-zone TRUST-SUBSCRIBERS host-inbound-traffic system-services ssh');
        lines.push('set security zones security-zone TRUST-SUBSCRIBERS host-inbound-traffic system-services https');
      }
      if (m.ddos_flood || m.stateful_scan_bruteforce) {
        lines.push('');
        lines.push('# --- 1. SRX IDS Screen (SYN Flood, Port Scan, Land, TearDrop, Ping of Death) ---');
        lines.push(`set security screen ids-option ISP-WAN-SCREEN tcp syn-flood alarm-threshold ${cfg.synLimitRate}`);
        lines.push(`set security screen ids-option ISP-WAN-SCREEN tcp syn-flood attack-threshold ${cfg.synLimitRate * 2}`);
        lines.push('set security screen ids-option ISP-WAN-SCREEN tcp syn-fin');
        lines.push('set security screen ids-option ISP-WAN-SCREEN tcp fin-no-ack');
        lines.push('set security screen ids-option ISP-WAN-SCREEN tcp tcp-no-flag');
        lines.push('set security screen ids-option ISP-WAN-SCREEN tcp land');
        lines.push('set security screen ids-option ISP-WAN-SCREEN icmp ping-death');
        lines.push(`set security screen ids-option ISP-WAN-SCREEN icmp flood threshold ${cfg.icmpLimitRate}`);
        lines.push('set security screen ids-option ISP-WAN-SCREEN udp flood threshold 5000');
        lines.push('set security screen ids-option ISP-WAN-SCREEN ip tear-drop');
        lines.push('set security screen ids-option ISP-WAN-SCREEN ip spoofing');
        lines.push('set security zones security-zone UNTRUST screen ISP-WAN-SCREEN');
      }
      lines.push('');
      lines.push('# --- 2. Address Book & Stateful Security Policies ---');
      lines.push(`set security address-book global address NOC-MGMT ${cfg.mgmtCidr}`);
      lines.push(`set security address-book global address INFRA-CORE ${cfg.infraMgmtCidr}`);
      lines.push(`set security address-book global address CGNAT-POOL ${cfg.cgnatPool}`);
      lines.push(`set security address-book global address ISP-PUBLIC ${cfg.ispPublicPrefix}`);
      lines.push(`set security address-book global address ISP-ACS ${cfg.acsServerIp}/32`);
      if (m.infra_isolation) {
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone TRUST-SUBSCRIBERS policy BLOCK-INFRA match source-address CGNAT-POOL destination-address [ INFRA-CORE NOC-MGMT ] application any');
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone TRUST-SUBSCRIBERS policy BLOCK-INFRA then deny');
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone TRUST-SUBSCRIBERS policy BLOCK-INFRA then log session-init');
      }
      if (m.abuse_spam_ports) {
        lines.push('set applications application BLOCK-ABUSE-PORTS term T1 protocol tcp destination-port 23');
        lines.push('set applications application BLOCK-ABUSE-PORTS term T2 protocol tcp destination-port 25');
        lines.push('set applications application BLOCK-ABUSE-PORTS term T3 protocol tcp destination-port 135-139');
        lines.push('set applications application BLOCK-ABUSE-PORTS term T4 protocol tcp destination-port 445');
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone UNTRUST policy DENY-SPAM-SMB match source-address any destination-address any application BLOCK-ABUSE-PORTS');
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone UNTRUST policy DENY-SPAM-SMB then deny');
      }
      if (m.bcp38_urpf) {
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone UNTRUST policy ALLOW-VALID-SUBSCRIBERS match source-address [ CGNAT-POOL ISP-PUBLIC ] destination-address any application any');
        lines.push('set security policies from-zone TRUST-SUBSCRIBERS to-zone UNTRUST policy ALLOW-VALID-SUBSCRIBERS then permit');
      }
      if (m.tr069_cpe_guard) {
        lines.push('set applications application TR069-CWMP protocol tcp destination-port 7547');
        lines.push('set security policies from-zone UNTRUST to-zone TRUST-SUBSCRIBERS policy ALLOW-ACS match source-address ISP-ACS destination-address any application TR069-CWMP');
        lines.push('set security policies from-zone UNTRUST to-zone TRUST-SUBSCRIBERS policy ALLOW-ACS then permit');
      }
      if (m.cgnat_pppoe_guard) {
        lines.push('set security flow tcp-mss all-tcp mss 1440');
        lines.push(`set security log stream SYSLOG-ISP host ${cfg.syslogServer}`);
      }
      if (cfg.customRules.length > 0) {
        lines.push('');
        lines.push('# --- 3. Custom SRX Security Policies ---');
        cfg.customRules.forEach((r) => {
          const fromZ = r.direction === 'forward-in' ? 'UNTRUST' : 'TRUST-SUBSCRIBERS';
          const toZ = r.direction === 'forward-in' ? 'TRUST-SUBSCRIBERS' : 'UNTRUST';
          const pname = sanitizeName(r.name).toUpperCase();
          lines.push(
            `set security policies from-zone ${fromZ} to-zone ${toZ} policy ${pname} match source-address any destination-address any application any`
          );
          lines.push(
            `set security policies from-zone ${fromZ} to-zone ${toZ} policy ${pname} then ${r.action === 'accept' ? 'permit' : 'deny'}`
          );
        });
      }
      lines.push('commit and-quit');
      notes.push('Juniper SRX Screens provide built-in ASIC SYN-proxy, IP spoofing, and DDoS flood defense per security zone.');
      break;
    }

    case 'huawei-vrp': {
      headerComment('#');
      lines.push('system-view');
      lines.push(`sysname ${cfg.hostname}`);
      lines.push('');
      if (m.copp_mgmt) {
        lines.push('# --- 1. Control-Plane CPU-Defend (CoPP) & Management ACL ---');
        lines.push('acl number 3000');
        lines.push(' description ISP-NOC-MGMT-AND-BGP');
        lines.push(` rule 10 permit tcp source ${cidrToCiscoWildcard(cfg.mgmtCidr)} destination-port eq 22`);
        lines.push(` rule 15 permit tcp source ${cidrToCiscoWildcard(cfg.mgmtCidr)} destination-port eq 443`);
        lines.push(` rule 20 permit udp source ${cidrToCiscoWildcard(cfg.mgmtCidr)} destination-port eq 161`);
        if (m.bgp_routing_guard) {
          peers.forEach((p, idx) => {
            lines.push(` rule ${30 + idx * 5} permit tcp source ${p} 0 destination-port eq 179`);
          });
        }
        lines.push(' rule 900 deny ip');
        lines.push('quit');
        lines.push('cpu-defend policy ISP-COPP');
        lines.push(' auto-defend enable');
        lines.push(' auto-defend attack-packet sample 5');
        lines.push(' auto-defend action deny');
        lines.push(' car packet-type bgp cir 2048 cbs 128000');
        lines.push(` car packet-type icmp cir ${Math.max(128, cfg.icmpLimitRate * 8)} cbs 32000`);
        lines.push(' car packet-type ssh cir 512 cbs 32000');
        lines.push('quit');
        lines.push('cpu-defend-policy ISP-COPP global');
      }

      lines.push('');
      lines.push('# --- 2. WAN Transit Ingress ACL 3100 (Bogons, UDP Amp, Open DNS, TR-069) ---');
      lines.push('acl number 3100');
      lines.push(' description WAN-TRANSIT-INGRESS-SECURITY');
      let seq = 10;
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => {
          lines.push(` rule ${seq} deny ip source ${cidrToCiscoWildcard(b)}`);
          seq += 5;
        });
      }
      if (m.udp_amplification) {
        ['17', '19', '123', '161', '389', '1900', '11211'].forEach((port) => {
          lines.push(` rule ${seq} deny udp destination-port eq ${port}`);
          seq += 5;
        });
      }
      if (m.dns_resolver_guard) {
        dnsList.forEach((d) => {
          lines.push(` rule ${seq} deny udp destination ${d} 0 destination-port eq 53`);
          seq += 5;
        });
      }
      if (m.tr069_cpe_guard) {
        lines.push(` rule ${seq} permit tcp source ${cfg.acsServerIp} 0 destination-port eq 7547`);
        seq += 5;
        lines.push(` rule ${seq} deny tcp destination-port eq 7547`);
        seq += 5;
      }
      lines.push(' rule 9999 permit ip');
      lines.push('quit');

      lines.push('');
      lines.push('# --- 3. Subscriber Edge ACL 3200 (BCP38, Infra Isolation, Spam/SMB) ---');
      lines.push('acl number 3200');
      lines.push(' description SUBSCRIBER-EDGE-GUARD');
      let cseq = 10;
      if (m.infra_isolation) {
        lines.push(` rule ${cseq} deny ip destination ${cidrToCiscoWildcard(cfg.infraMgmtCidr)}`);
        cseq += 5;
        lines.push(` rule ${cseq} deny ip destination ${cidrToCiscoWildcard(cfg.mgmtCidr)}`);
        cseq += 5;
      }
      if (m.abuse_spam_ports) {
        lines.push(` rule ${cseq} deny tcp destination-port eq 25`);
        cseq += 5;
        lines.push(` rule ${cseq} deny tcp destination-port eq 23`);
        cseq += 5;
        lines.push(` rule ${cseq} deny tcp destination-port eq 445`);
        cseq += 5;
        lines.push(` rule ${cseq} deny tcp destination-port range 135 139`);
        cseq += 5;
      }
      if (m.bcp38_urpf) {
        lines.push(` rule ${cseq} permit ip source ${cidrToCiscoWildcard(cfg.cgnatPool)}`);
        cseq += 5;
        lines.push(` rule ${cseq} permit ip source ${cidrToCiscoWildcard(cfg.ispPublicPrefix)}`);
        cseq += 5;
        lines.push(' rule 9999 deny ip');
      } else {
        lines.push(' rule 9999 permit ip');
      }
      lines.push('quit');

      lines.push('');
      lines.push('# --- 4. Apply Traffic Policies & uRPF on Interfaces ---');
      lines.push(`interface ${cfg.wanInterface}`);
      lines.push(' traffic-filter inbound acl 3100');
      if (m.bcp38_urpf) lines.push(' ip urpf loose enable');
      lines.push('quit');
      lines.push(`interface ${cfg.lanInterface}`);
      lines.push(' traffic-filter inbound acl 3200');
      if (m.bcp38_urpf) lines.push(' ip urpf loose enable');
      if (m.cgnat_pppoe_guard) lines.push(' tcp adjust-mss 1440');
      lines.push('quit');
      if (m.cgnat_pppoe_guard) {
        lines.push(`info-center loghost ${cfg.syslogServer}`);
      }

      if (cfg.customRules.length > 0) {
        lines.push('');
        lines.push('# --- 5. Custom Huawei VRP ACL Rules ---');
        lines.push('acl number 3300');
        cfg.customRules.forEach((r, idx) => {
          const act = r.action === 'accept' ? 'permit' : 'deny';
          const proto = r.protocol === 'any' ? 'ip' : r.protocol;
          const src = r.sourceCidr && r.sourceCidr !== 'any' ? ` source ${cidrToCiscoWildcard(r.sourceCidr)}` : '';
          const dst = r.destCidr && r.destCidr !== 'any' ? ` destination ${cidrToCiscoWildcard(r.destCidr)}` : '';
          const port =
            r.port && (r.protocol === 'tcp' || r.protocol === 'udp') ? ` destination-port eq ${r.port}` : '';
          lines.push(` rule ${(idx + 1) * 10} ${act} ${proto}${src}${dst}${port}`);
        });
        lines.push('quit');
      }

      lines.push('commit');
      lines.push('save');
      notes.push('Huawei NetEngine NE40E/NE8000/ME60 cpu-defend policy enforces hardware CAR per control protocol to keep BGP sessions up under attack.');
      break;
    }

    case 'huawei-usg': {
      headerComment('#');
      lines.push('system-view');
      lines.push(`sysname ${cfg.hostname}`);
      lines.push(`firewall zone untrust`);
      lines.push(` add interface ${cfg.wanInterface}`);
      lines.push('quit');
      lines.push(`firewall zone trust`);
      lines.push(` add interface ${cfg.lanInterface}`);
      lines.push('quit');
      if (m.ddos_flood) {
        lines.push('firewall defend syn-flood enable');
        lines.push(`firewall defend syn-flood max-rate ${cfg.synLimitRate}`);
        lines.push('firewall defend udp-flood enable');
        lines.push('firewall defend icmp-flood enable');
        lines.push('firewall defend land enable');
        lines.push('firewall defend ip-sweep enable');
        lines.push('firewall defend port-scan enable');
      }
      lines.push('');
      lines.push('security-policy');
      if (m.infra_isolation) {
        lines.push(' rule name BLOCK_SUBSCRIBER_TO_INFRA');
        lines.push('  source-zone trust');
        lines.push(`  source-address ${cidrToMask(cfg.cgnatPool).ip} mask ${cidrToMask(cfg.cgnatPool).mask}`);
        lines.push(`  destination-address ${cidrToMask(cfg.infraMgmtCidr).ip} mask ${cidrToMask(cfg.infraMgmtCidr).mask}`);
        lines.push('  action deny');
        lines.push(' quit');
      }
      if (m.abuse_spam_ports) {
        lines.push(' rule name BLOCK_SPAM_SMTP25_AND_SMB');
        lines.push('  source-zone trust');
        lines.push('  destination-zone untrust');
        lines.push('  service smtp');
        lines.push('  action deny');
        lines.push(' quit');
      }
      if (m.udp_amplification) {
        lines.push(' rule name BLOCK_WAN_UDP_AMP');
        lines.push('  source-zone untrust');
        lines.push('  service ntp snmp');
        lines.push('  action deny');
        lines.push(' quit');
      }
      lines.push(' rule name ALLOW_SUBSCRIBER_INTERNET');
      lines.push('  source-zone trust');
      lines.push('  destination-zone untrust');
      lines.push(`  source-address ${cidrToMask(cfg.cgnatPool).ip} mask ${cidrToMask(cfg.cgnatPool).mask}`);
      lines.push(`  source-address ${cidrToMask(cfg.ispPublicPrefix).ip} mask ${cidrToMask(cfg.ispPublicPrefix).mask}`);
      lines.push('  action permit');
      lines.push(' quit');
      lines.push('quit');
      if (m.cgnat_pppoe_guard) {
        lines.push('firewall tcp-mss 1440');
        lines.push(`info-center loghost ${cfg.syslogServer}`);
      }
      lines.push('save');
      notes.push('Huawei HiSecEngine USG hardware anti-DDoS defends SYN/UDP/ICMP floods and scans at carrier line rate.');
      break;
    }

    case 'cisco-iosxe': {
      headerComment('!');
      lines.push('configure terminal');
      lines.push(`hostname ${cfg.hostname}`);
      lines.push('no ip source-route');
      lines.push('no ip redirects');
      lines.push('no ip unreachables');
      lines.push('service tcp-keepalives-in');
      lines.push('service tcp-keepalives-out');
      lines.push('');
      if (m.copp_mgmt) {
        lines.push('! --- 1. Control-Plane Policing (CoPP) & Management Protection ---');
        lines.push('ip access-list extended COPP-MGMT');
        lines.push(` permit tcp ${cidrToCiscoWildcard(cfg.mgmtCidr)} any eq 22`);
        lines.push(` permit tcp ${cidrToCiscoWildcard(cfg.mgmtCidr)} any eq 443`);
        lines.push(` permit udp ${cidrToCiscoWildcard(cfg.mgmtCidr)} any eq snmp`);
        lines.push('ip access-list extended COPP-BGP');
        peers.forEach((p) => lines.push(` permit tcp host ${p} any eq bgp`));
        lines.push('class-map match-any CM-COPP-MGMT');
        lines.push(' match access-group name COPP-MGMT');
        lines.push('class-map match-any CM-COPP-BGP');
        lines.push(' match access-group name COPP-BGP');
        lines.push('class-map match-any CM-COPP-ICMP');
        lines.push(' match protocol icmp');
        lines.push('policy-map PM-ISP-COPP');
        lines.push(' class CM-COPP-BGP');
        lines.push('  police 2000000 conform-action transmit exceed-action drop');
        lines.push(' class CM-COPP-MGMT');
        lines.push('  police 1000000 conform-action transmit exceed-action drop');
        lines.push(' class CM-COPP-ICMP');
        lines.push(`  police ${Math.max(128000, cfg.icmpLimitRate * 8000)} conform-action transmit exceed-action drop`);
        lines.push(' class class-default');
        lines.push('  police 256000 conform-action transmit exceed-action drop');
        lines.push('control-plane');
        lines.push(' service-policy input PM-ISP-COPP');
        lines.push('exit');
      }

      lines.push('');
      lines.push('! --- 2. WAN Transit Ingress ACL (Bogons, UDP Amp, Open DNS, TR-069) ---');
      lines.push('ip access-list extended ISP-WAN-IN');
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => lines.push(` deny ip ${cidrToCiscoWildcard(b)} any log`));
      }
      if (m.udp_amplification) {
        ['17', '19', '123', '161', '389', '1900', '11211'].forEach((p) => {
          lines.push(` deny udp any any eq ${p}`);
        });
      }
      if (m.dns_resolver_guard) {
        dnsList.forEach((d) => lines.push(` deny udp any host ${d} eq domain`));
      }
      if (m.tr069_cpe_guard) {
        lines.push(` permit tcp host ${cfg.acsServerIp} any eq 7547`);
        lines.push(' deny tcp any any eq 7547');
      }
      lines.push(' permit ip any any');
      lines.push('exit');

      lines.push('');
      lines.push('! --- 3. Subscriber Edge ACL (BCP38, Infra Isolation, Spam/SMB) ---');
      lines.push('ip access-list extended ISP-SUBSCRIBER-IN');
      if (m.infra_isolation) {
        lines.push(` deny ip any ${cidrToCiscoWildcard(cfg.infraMgmtCidr)} log`);
        lines.push(` deny ip any ${cidrToCiscoWildcard(cfg.mgmtCidr)} log`);
      }
      if (m.abuse_spam_ports) {
        lines.push(' deny tcp any any eq 25');
        lines.push(' deny tcp any any eq 23');
        lines.push(' deny tcp any any eq 445');
        lines.push(' deny tcp any any range 135 139');
      }
      if (m.bcp38_urpf) {
        lines.push(` permit ip ${cidrToCiscoWildcard(cfg.cgnatPool)} any`);
        lines.push(` permit ip ${cidrToCiscoWildcard(cfg.ispPublicPrefix)} any`);
        lines.push(' deny ip any any log');
      } else {
        lines.push(' permit ip any any');
      }
      lines.push('exit');

      lines.push('');
      lines.push(`interface ${cfg.wanInterface}`);
      lines.push(' ip access-group ISP-WAN-IN in');
      if (m.bcp38_urpf) lines.push(' ip verify unicast source reachable-via any');
      lines.push('exit');
      lines.push(`interface ${cfg.lanInterface}`);
      lines.push(' ip access-group ISP-SUBSCRIBER-IN in');
      if (m.bcp38_urpf) lines.push(' ip verify unicast source reachable-via rx');
      if (m.cgnat_pppoe_guard) lines.push(' ip tcp adjust-mss 1440');
      lines.push('exit');
      if (m.cgnat_pppoe_guard) {
        lines.push(`logging host ${cfg.syslogServer}`);
      }

      if (cfg.customRules.length > 0) {
        lines.push('');
        lines.push('! --- 4. Custom Cisco IOS-XE Rules ---');
        lines.push('ip access-list extended ISP-CUSTOM-RULES');
        cfg.customRules.forEach((r) => {
          const act = r.action === 'accept' ? 'permit' : 'deny';
          const proto = r.protocol === 'any' ? 'ip' : r.protocol;
          const src = r.sourceCidr && r.sourceCidr !== 'any' ? cidrToCiscoWildcard(r.sourceCidr) : 'any';
          const dst = r.destCidr && r.destCidr !== 'any' ? cidrToCiscoWildcard(r.destCidr) : 'any';
          const port = r.port && (r.protocol === 'tcp' || r.protocol === 'udp') ? ` eq ${r.port}` : '';
          lines.push(` ${act} ${proto} ${src} ${dst}${port}${r.action === 'log-drop' ? ' log' : ''}`);
        });
        lines.push('exit');
      }

      lines.push('end');
      lines.push('write memory');
      notes.push('Cisco ASR 1000 / Catalyst 8500 executes ACLs, uRPF, and CoPP inside QFP hardware without saturating the Route Processor.');
      break;
    }

    case 'cisco-iosxr': {
      headerComment('!');
      lines.push('configure');
      lines.push(`hostname ${cfg.hostname}`);
      if (m.bogon_martian) {
        lines.push('prefix-set BOGON-PREFIXES');
        BOGON_PREFIXES.forEach((b, i) => {
          lines.push(`  ${b}${i < BOGON_PREFIXES.length - 1 ? ',' : ''}`);
        });
        lines.push('end-set');
      }
      lines.push('ipv4 access-list ISP-WAN-IN');
      let s = 10;
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => {
          lines.push(` ${s} deny ipv4 ${b} any`);
          s += 10;
        });
      }
      if (m.udp_amplification) {
        lines.push(` ${s} deny udp any any eq 19`); s += 10;
        lines.push(` ${s} deny udp any any eq 123`); s += 10;
        lines.push(` ${s} deny udp any any eq 161`); s += 10;
        lines.push(` ${s} deny udp any any eq 389`); s += 10;
        lines.push(` ${s} deny udp any any eq 1900`); s += 10;
        lines.push(` ${s} deny udp any any eq 11211`); s += 10;
      }
      if (m.tr069_cpe_guard) {
        lines.push(` ${s} permit tcp host ${cfg.acsServerIp} any eq 7547`); s += 10;
        lines.push(` ${s} deny tcp any any eq 7547`); s += 10;
      }
      lines.push(' 9999 permit ipv4 any any');
      lines.push('!');
      lines.push('ipv4 access-list ISP-SUBSCRIBER-IN');
      let cs = 10;
      if (m.infra_isolation) {
        lines.push(` ${cs} deny ipv4 any ${cfg.infraMgmtCidr}`); cs += 10;
        lines.push(` ${cs} deny ipv4 any ${cfg.mgmtCidr}`); cs += 10;
      }
      if (m.abuse_spam_ports) {
        lines.push(` ${cs} deny tcp any any eq 25`); cs += 10;
        lines.push(` ${cs} deny tcp any any eq 23`); cs += 10;
        lines.push(` ${cs} deny tcp any any eq 445`); cs += 10;
      }
      if (m.bcp38_urpf) {
        lines.push(` ${cs} permit ipv4 ${cfg.cgnatPool} any`); cs += 10;
        lines.push(` ${cs} permit ipv4 ${cfg.ispPublicPrefix} any`); cs += 10;
        lines.push(' 9999 deny ipv4 any any log');
      } else {
        lines.push(' 9999 permit ipv4 any any');
      }
      lines.push('!');
      if (m.copp_mgmt) {
        lines.push('lpts pifib hardware police');
        lines.push(' flow bgp known rate 2000');
        lines.push(' flow bgp default rate 100');
        lines.push(` flow icmp default rate ${Math.max(100, cfg.icmpLimitRate)}`);
        lines.push(' flow ssh known rate 500');
        lines.push('!');
      }
      lines.push(`interface ${cfg.wanInterface}`);
      lines.push(' ipv4 access-group ISP-WAN-IN ingress');
      if (m.bcp38_urpf) lines.push(' ipv4 verify unicast source reachable-via any');
      lines.push('!');
      lines.push(`interface ${cfg.lanInterface}`);
      lines.push(' ipv4 access-group ISP-SUBSCRIBER-IN ingress');
      if (m.bcp38_urpf) lines.push(' ipv4 verify unicast source reachable-via rx');
      lines.push('!');
      lines.push('commit');
      lines.push('end');
      notes.push('Cisco IOS-XR LPTS hardware policing protects ASR 9000 & NCS 5500 control planes automatically alongside edge ACLs.');
      break;
    }

    case 'cisco-asa': {
      headerComment('!');
      lines.push('configure terminal');
      lines.push(`hostname ${cfg.hostname}`);
      lines.push('object-group network ISP_BOGONS');
      BOGON_PREFIXES.forEach((b) => {
        const { ip, mask } = cidrToMask(b);
        lines.push(` network-object ${ip} ${mask}`);
      });
      lines.push('object-group service UDP_AMP_VECTORS udp');
      ['17', '19', '123', '161', '389', '1900', '11211'].forEach((p) => {
        lines.push(` port-object eq ${p}`);
      });
      if (m.bogon_martian) {
        lines.push('access-list OUTSIDE_IN extended deny ip object-group ISP_BOGONS any log');
      }
      if (m.udp_amplification) {
        lines.push('access-list OUTSIDE_IN extended deny udp any any object-group UDP_AMP_VECTORS');
      }
      if (m.tr069_cpe_guard) {
        lines.push(`access-list OUTSIDE_IN extended permit tcp host ${cfg.acsServerIp} any eq 7547`);
        lines.push('access-list OUTSIDE_IN extended deny tcp any any eq 7547');
      }
      lines.push(`access-group OUTSIDE_IN in interface ${cfg.wanInterface}`);
      if (m.abuse_spam_ports) {
        lines.push('access-list INSIDE_IN extended deny tcp any any eq 25');
        lines.push('access-list INSIDE_IN extended deny tcp any any eq 445');
        lines.push('access-list INSIDE_IN extended deny tcp any any eq 23');
      }
      if (m.infra_isolation) {
        const infra = cidrToMask(cfg.infraMgmtCidr);
        lines.push(`access-list INSIDE_IN extended deny ip any ${infra.ip} ${infra.mask} log`);
      }
      lines.push('access-list INSIDE_IN extended permit ip any any');
      lines.push(`access-group INSIDE_IN in interface ${cfg.lanInterface}`);
      if (m.ddos_flood) {
        lines.push('threat-detection basic-threat');
        lines.push('threat-detection scanning-threat shun');
        lines.push('class-map ISP_SYN_CLASS');
        lines.push(' match any');
        lines.push('policy-map global_policy');
        lines.push(' class ISP_SYN_CLASS');
        lines.push(`  set connection embryonic-conn-max ${cfg.synLimitRate * 5} per-client-embryonic-max 200`);
      }
      if (m.bcp38_urpf) {
        lines.push(`ip verify reverse-path interface ${cfg.wanInterface}`);
        lines.push(`ip verify reverse-path interface ${cfg.lanInterface}`);
      }
      if (m.cgnat_pppoe_guard) {
        lines.push('sysopt connection tcpmss 1440');
        lines.push(`logging host ${cfg.lanInterface} ${cfg.syslogServer}`);
      }
      lines.push('write memory');
      notes.push('Cisco ASA / Secure Firewall combines embryonic TCP SYN-cookie limits with threat-detection scanning shun.');
      break;
    }

    case 'fortinet-fortios': {
      headerComment('#');
      lines.push('config system global');
      lines.push(`    set hostname "${cfg.hostname}"`);
      lines.push('end');
      lines.push('');
      lines.push('config firewall address');
      lines.push(`    edit "NOC_MGMT"`);
      lines.push(`        set subnet ${cfg.mgmtCidr}`);
      lines.push('    next');
      lines.push(`    edit "INFRA_CORE"`);
      lines.push(`        set subnet ${cfg.infraMgmtCidr}`);
      lines.push('    next');
      lines.push(`    edit "CGNAT_SUBSCRIBERS"`);
      lines.push(`        set subnet ${cfg.cgnatPool}`);
      lines.push('    next');
      lines.push(`    edit "ISP_PUBLIC"`);
      lines.push(`        set subnet ${cfg.ispPublicPrefix}`);
      lines.push('    next');
      lines.push(`    edit "ISP_ACS"`);
      lines.push(`        set subnet ${cfg.acsServerIp}/32`);
      lines.push('    next');
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b, idx) => {
          lines.push(`    edit "BOGON_${idx + 1}"`);
          lines.push(`        set subnet ${b}`);
          lines.push('    next');
        });
      }
      lines.push('end');

      if (m.ddos_flood || m.stateful_scan_bruteforce) {
        lines.push('');
        lines.push('config firewall DoS-policy');
        lines.push('    edit 1');
        lines.push(`        set interface "${cfg.wanInterface}"`);
        lines.push('        set srcaddr "all"');
        lines.push('        set dstaddr "all"');
        lines.push('        set service "ALL"');
        lines.push('        config anomaly');
        lines.push('            edit "tcp_syn_flood"');
        lines.push('                set status enable');
        lines.push('                set action block');
        lines.push(`                set threshold ${cfg.synLimitRate}`);
        lines.push('            next');
        lines.push('            edit "udp_flood"');
        lines.push('                set status enable');
        lines.push('                set action block');
        lines.push('                set threshold 5000');
        lines.push('            next');
        lines.push('            edit "icmp_flood"');
        lines.push('                set status enable');
        lines.push('                set action block');
        lines.push(`                set threshold ${cfg.icmpLimitRate}`);
        lines.push('            next');
        lines.push('            edit "tcp_port_scan"');
        lines.push('                set status enable');
        lines.push('                set action block');
        lines.push('                set threshold 500');
        lines.push('            next');
        lines.push('        end');
        lines.push('    next');
        lines.push('end');
      }

      if (m.copp_mgmt) {
        lines.push('');
        lines.push('config firewall local-in-policy');
        lines.push('    edit 1');
        lines.push(`        set intf "${cfg.wanInterface}"`);
        lines.push('        set srcaddr "NOC_MGMT"');
        lines.push('        set dstaddr "all"');
        lines.push('        set service "SSH" "HTTPS" "SNMP"');
        lines.push('        set action accept');
        lines.push('    next');
        lines.push('    edit 2');
        lines.push(`        set intf "${cfg.wanInterface}"`);
        lines.push('        set srcaddr "all"');
        lines.push('        set dstaddr "all"');
        lines.push('        set service "SSH" "HTTPS" "HTTP" "SNMP" "TELNET"');
        lines.push('        set action deny');
        lines.push('    next');
        lines.push('end');
      }

      lines.push('');
      lines.push('config firewall policy');
      if (m.infra_isolation) {
        lines.push('    edit 10');
        lines.push('        set name "Block-Subscribers-To-Infra"');
        lines.push(`        set srcintf "${cfg.lanInterface}"`);
        lines.push('        set dstintf "any"');
        lines.push('        set srcaddr "CGNAT_SUBSCRIBERS"');
        lines.push('        set dstaddr "INFRA_CORE" "NOC_MGMT"');
        lines.push('        set service "ALL"');
        lines.push('        set action deny');
        lines.push('        set logtraffic all');
        lines.push('    next');
      }
      if (m.abuse_spam_ports) {
        lines.push('    edit 20');
        lines.push('        set name "Block-Spam-SMTP25-SMB445"');
        lines.push(`        set srcintf "${cfg.lanInterface}"`);
        lines.push(`        set dstintf "${cfg.wanInterface}"`);
        lines.push('        set srcaddr "CGNAT_SUBSCRIBERS"');
        lines.push('        set dstaddr "all"');
        lines.push('        set service "SMTP" "SMB" "TELNET"');
        lines.push('        set action deny');
        lines.push('        set logtraffic all');
        lines.push('    next');
      }
      lines.push('    edit 100');
      lines.push('        set name "Allow-ISP-Subscribers-Internet"');
      lines.push(`        set srcintf "${cfg.lanInterface}"`);
      lines.push(`        set dstintf "${cfg.wanInterface}"`);
      lines.push('        set srcaddr "CGNAT_SUBSCRIBERS" "ISP_PUBLIC"');
      lines.push('        set dstaddr "all"');
      lines.push('        set service "ALL"');
      lines.push('        set action accept');
      lines.push('        set schedule "always"');
      lines.push('        set tcp-mss-sender 1440');
      lines.push('        set tcp-mss-receiver 1440');
      lines.push('    next');
      lines.push('end');
      notes.push('FortiGate DoS-policy executes in NP6/NP7 network processors for high-capacity carrier SYN/UDP/port-scan mitigation.');
      break;
    }

    case 'paloalto-panos': {
      headerComment('#');
      lines.push('configure');
      lines.push(`set deviceconfig system hostname ${cfg.hostname}`);
      lines.push(`set address NOC-MGMT ip-netmask ${cfg.mgmtCidr}`);
      lines.push(`set address INFRA-CORE ip-netmask ${cfg.infraMgmtCidr}`);
      lines.push(`set address CGNAT-POOL ip-netmask ${cfg.cgnatPool}`);
      lines.push(`set address ISP-PUBLIC ip-netmask ${cfg.ispPublicPrefix}`);
      lines.push(`set address ISP-ACS ip-netmask ${cfg.acsServerIp}/32`);
      if (m.ddos_flood) {
        lines.push(`set network profiles zone-protection-profile ISP-ZONE-PROTECT flood tcp-syn enable yes red activate-rate ${cfg.synLimitRate} maximal-rate ${cfg.synLimitRate * 3}`);
        lines.push(`set network profiles zone-protection-profile ISP-ZONE-PROTECT flood udp enable yes red activate-rate 5000 maximal-rate 15000`);
        lines.push(`set network profiles zone-protection-profile ISP-ZONE-PROTECT flood icmp enable yes red activate-rate ${cfg.icmpLimitRate} maximal-rate ${cfg.icmpLimitRate * 3}`);
        lines.push('set network profiles zone-protection-profile ISP-ZONE-PROTECT discard-tcp-syn-with-data yes');
        lines.push('set network profiles zone-protection-profile ISP-ZONE-PROTECT discard-spoofed-ip yes');
        lines.push('set network profiles zone-protection-profile ISP-ZONE-PROTECT discard-malformed-option yes');
        lines.push('set zone UNTRUST network zone-protection-profile ISP-ZONE-PROTECT');
      }
      if (m.infra_isolation) {
        lines.push('set rulebase security rules BLOCK-SUBSCRIBER-INFRA from TRUST-SUBSCRIBERS to any source CGNAT-POOL destination [ INFRA-CORE NOC-MGMT ] application any service any action deny log-end yes');
      }
      if (m.abuse_spam_ports) {
        lines.push('set rulebase security rules BLOCK-SPAM-SMB from TRUST-SUBSCRIBERS to UNTRUST source CGNAT-POOL destination any application [ smtp ms-ds-smb telnet netbios-dg ] service application-default action deny log-end yes');
      }
      if (m.udp_amplification) {
        lines.push('set rulebase security rules BLOCK-UDP-AMP from UNTRUST to any source any destination any application [ memcached ssdp chargen ntp-base snmp ] service any action deny');
      }
      if (m.tr069_cpe_guard) {
        lines.push('set service SVC-TR069 protocol tcp port 7547');
        lines.push('set rulebase security rules ALLOW-ACS-TR069 from UNTRUST to TRUST-SUBSCRIBERS source ISP-ACS destination any application any service SVC-TR069 action allow');
        lines.push('set rulebase security rules DENY-EXT-TR069 from UNTRUST to TRUST-SUBSCRIBERS source any destination any application any service SVC-TR069 action deny');
      }
      lines.push('set rulebase security rules ALLOW-VALID-SUBSCRIBERS from TRUST-SUBSCRIBERS to UNTRUST source [ CGNAT-POOL ISP-PUBLIC ] destination any application any service any action allow');
      lines.push('commit');
      notes.push('PAN-OS Zone Protection Profiles enforce hardware RED SYN-cookie/flood limits and IP spoofing checks before App-ID evaluation.');
      break;
    }

    case 'nokia-sros': {
      headerComment('#');
      lines.push(`configure system name "${cfg.hostname}"`);
      if (m.copp_mgmt) {
        lines.push('configure system security cpm-filter');
        lines.push('  ip-filter');
        lines.push(`    entry 10 create match protocol tcp dst-port eq 22 src-ip ${cfg.mgmtCidr} action accept`);
        peers.forEach((p, idx) => {
          lines.push(`    entry ${20 + idx * 5} create match protocol tcp dst-port eq 179 src-ip ${p}/32 action accept`);
        });
        lines.push('    entry 999 create action drop');
        lines.push('  exit');
        lines.push('exit');
      }
      lines.push('configure filter');
      lines.push('  ip-filter 100 create');
      lines.push('    description "ISP-WAN-TRANSIT-INGRESS"');
      let ne = 10;
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => {
          lines.push(`    entry ${ne} create match src-ip ${b} action drop`);
          ne += 10;
        });
      }
      if (m.udp_amplification) {
        ['19', '123', '161', '389', '1900', '11211'].forEach((p) => {
          lines.push(`    entry ${ne} create match protocol udp dst-port eq ${p} action drop`);
          ne += 10;
        });
      }
      lines.push('    default-action forward');
      lines.push('  exit');
      lines.push('  ip-filter 200 create');
      lines.push('    description "ISP-SUBSCRIBER-BCP38-ABUSE"');
      let se = 10;
      if (m.infra_isolation) {
        lines.push(`    entry ${se} create match dst-ip ${cfg.infraMgmtCidr} action drop`); se += 10;
        lines.push(`    entry ${se} create match dst-ip ${cfg.mgmtCidr} action drop`); se += 10;
      }
      if (m.abuse_spam_ports) {
        lines.push(`    entry ${se} create match protocol tcp dst-port eq 25 action drop`); se += 10;
        lines.push(`    entry ${se} create match protocol tcp dst-port eq 445 action drop`); se += 10;
        lines.push(`    entry ${se} create match protocol tcp dst-port eq 23 action drop`); se += 10;
      }
      if (m.bcp38_urpf) {
        lines.push(`    entry ${se} create match src-ip ${cfg.cgnatPool} action forward`); se += 10;
        lines.push(`    entry ${se} create match src-ip ${cfg.ispPublicPrefix} action forward`); se += 10;
        lines.push('    default-action drop');
      } else {
        lines.push('    default-action forward');
      }
      lines.push('  exit');
      lines.push('exit');
      lines.push(`configure router interface "${cfg.wanInterface}" ingress filter ip 100`);
      lines.push(`configure router interface "${cfg.lanInterface}" ingress filter ip 200`);
      if (m.bcp38_urpf) {
        lines.push(`configure router interface "${cfg.lanInterface}" urpf-check mode loose`);
      }
      lines.push('admin save');
      notes.push('Nokia 7750 SR / 7250 IXR FP4/FP5 silicon executes CPM filters and line-card IP filters at full terabit capacity.');
      break;
    }

    case 'arista-eos':
    case 'zte-zxr10':
    case 'omada-edgerouter': {
      headerComment('!');
      lines.push('configure terminal');
      lines.push(`hostname ${cfg.hostname}`);
      lines.push('ip access-list extended ISP-WAN-IN');
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => lines.push(` deny ip ${cidrToCiscoWildcard(b)} any`));
      }
      if (m.udp_amplification) {
        ['17', '19', '123', '161', '389', '1900', '11211'].forEach((p) => {
          lines.push(` deny udp any any eq ${p}`);
        });
      }
      if (m.dns_resolver_guard) {
        dnsList.forEach((d) => lines.push(` deny udp any host ${d} eq 53`));
      }
      if (m.tr069_cpe_guard) {
        lines.push(` permit tcp host ${cfg.acsServerIp} any eq 7547`);
        lines.push(' deny tcp any any eq 7547');
      }
      lines.push(' permit ip any any');
      lines.push('exit');

      lines.push('ip access-list extended ISP-SUBSCRIBER-IN');
      if (m.infra_isolation) {
        lines.push(` deny ip any ${cidrToCiscoWildcard(cfg.infraMgmtCidr)}`);
        lines.push(` deny ip any ${cidrToCiscoWildcard(cfg.mgmtCidr)}`);
      }
      if (m.abuse_spam_ports) {
        lines.push(' deny tcp any any eq 25');
        lines.push(' deny tcp any any eq 23');
        lines.push(' deny tcp any any eq 445');
        lines.push(' deny tcp any any range 135 139');
      }
      if (m.bcp38_urpf) {
        lines.push(` permit ip ${cidrToCiscoWildcard(cfg.cgnatPool)} any`);
        lines.push(` permit ip ${cidrToCiscoWildcard(cfg.ispPublicPrefix)} any`);
        lines.push(' deny ip any any');
      } else {
        lines.push(' permit ip any any');
      }
      lines.push('exit');

      lines.push(`interface ${cfg.wanInterface}`);
      lines.push(' ip access-group ISP-WAN-IN in');
      lines.push('exit');
      lines.push(`interface ${cfg.lanInterface}`);
      lines.push(' ip access-group ISP-SUBSCRIBER-IN in');
      lines.push('exit');
      lines.push('end');
      lines.push('write memory');
      notes.push(`Standard extended ACL policy formatted for ${brandMeta.name}. Verify interface names match your chassis slot/port layout before committing.`);
      break;
    }

    case 'vyos-linux': {
      headerComment('#');
      lines.push('configure');
      lines.push(`set system host-name '${cfg.hostname}'`);
      if (m.bcp38_urpf) {
        lines.push('set firewall global-options source-validation loose');
      }
      if (m.ddos_flood) {
        lines.push('set firewall global-options syn-cookies enable');
        lines.push('set firewall global-options state-policy invalid action drop');
      }
      lines.push(`set firewall group network-group NOC_MGMT network '${cfg.mgmtCidr}'`);
      lines.push(`set firewall group network-group INFRA_CORE network '${cfg.infraMgmtCidr}'`);
      lines.push(`set firewall group network-group ISP_PUBLIC network '${cfg.ispPublicPrefix}'`);
      lines.push(`set firewall group network-group CGNAT_POOL network '${cfg.cgnatPool}'`);
      if (m.bogon_martian) {
        BOGON_PREFIXES.forEach((b) => lines.push(`set firewall group network-group BOGONS network '${b}'`));
      }
      lines.push('');
      lines.push('# --- Input Chain (Control Plane) ---');
      lines.push('set firewall ipv4 input filter default-action drop');
      lines.push('set firewall ipv4 input filter rule 10 action accept');
      lines.push('set firewall ipv4 input filter rule 10 state established');
      lines.push('set firewall ipv4 input filter rule 10 state related');
      if (m.copp_mgmt) {
        lines.push('set firewall ipv4 input filter rule 20 action accept');
        lines.push('set firewall ipv4 input filter rule 20 source group network-group NOC_MGMT');
        lines.push('set firewall ipv4 input filter rule 20 protocol tcp');
        lines.push('set firewall ipv4 input filter rule 20 destination port 22,443');
      }
      if (m.bgp_routing_guard) {
        peers.forEach((p, idx) => {
          const rnum = 30 + idx;
          lines.push(`set firewall ipv4 input filter rule ${rnum} action accept`);
          lines.push(`set firewall ipv4 input filter rule ${rnum} source address '${p}'`);
          lines.push(`set firewall ipv4 input filter rule ${rnum} protocol tcp`);
          lines.push(`set firewall ipv4 input filter rule ${rnum} destination port 179`);
        });
      }
      lines.push('');
      lines.push('# --- Forward Chain (WAN Bogons, UDP Amp, BCP38, Infra Isolation, Spam) ---');
      lines.push('set firewall ipv4 forward filter default-action accept');
      if (m.bogon_martian) {
        lines.push(`set firewall ipv4 forward filter rule 10 inbound-interface name '${cfg.wanInterface}'`);
        lines.push('set firewall ipv4 forward filter rule 10 source group network-group BOGONS');
        lines.push('set firewall ipv4 forward filter rule 10 action drop');
      }
      if (m.udp_amplification) {
        lines.push(`set firewall ipv4 forward filter rule 20 inbound-interface name '${cfg.wanInterface}'`);
        lines.push('set firewall ipv4 forward filter rule 20 protocol udp');
        lines.push('set firewall ipv4 forward filter rule 20 destination port 17,19,123,161,389,1900,11211');
        lines.push('set firewall ipv4 forward filter rule 20 action drop');
      }
      if (m.infra_isolation) {
        lines.push(`set firewall ipv4 forward filter rule 30 inbound-interface name '${cfg.lanInterface}'`);
        lines.push('set firewall ipv4 forward filter rule 30 destination group network-group INFRA_CORE');
        lines.push('set firewall ipv4 forward filter rule 30 action drop');
      }
      if (m.abuse_spam_ports) {
        lines.push(`set firewall ipv4 forward filter rule 40 inbound-interface name '${cfg.lanInterface}'`);
        lines.push('set firewall ipv4 forward filter rule 40 protocol tcp');
        lines.push('set firewall ipv4 forward filter rule 40 destination port 23,25,135-139,445');
        lines.push('set firewall ipv4 forward filter rule 40 action drop');
      }
      if (m.tr069_cpe_guard) {
        lines.push(`set firewall ipv4 forward filter rule 50 inbound-interface name '${cfg.wanInterface}'`);
        lines.push(`set firewall ipv4 forward filter rule 50 source address '!${cfg.acsServerIp}'`);
        lines.push('set firewall ipv4 forward filter rule 50 protocol tcp');
        lines.push('set firewall ipv4 forward filter rule 50 destination port 7547');
        lines.push('set firewall ipv4 forward filter rule 50 action drop');
      }
      lines.push('commit');
      lines.push('save');
      notes.push('VyOS 1.4/1.5 compiles directly to Linux nftables with hardware flow offloading support.');
      break;
    }

    case 'pfsense-opnsense': {
      headerComment('#');
      lines.push(`wan_if = "${cfg.wanInterface}"`);
      lines.push(`lan_if = "${cfg.lanInterface}"`);
      lines.push(`table <noc_mgmt> persist { ${cfg.mgmtCidr} }`);
      lines.push(`table <infra_core> persist { ${cfg.infraMgmtCidr} }`);
      lines.push(`table <isp_public> persist { ${cfg.ispPublicPrefix} }`);
      lines.push(`table <cgnat_pool> persist { ${cfg.cgnatPool} }`);
      lines.push(`table <bgp_peers> persist { ${peers.join(', ')} }`);
      lines.push(`table <isp_dns> persist { ${dnsList.join(', ')} }`);
      lines.push(`table <isp_acs> persist { ${cfg.acsServerIp} }`);
      if (m.bogon_martian) {
        lines.push(`table <bogons> persist { ${BOGON_PREFIXES.join(', ')} }`);
      }
      lines.push('table <bruteforce> persist');
      lines.push('');
      lines.push('set block-policy drop');
      lines.push('set skip on lo0');
      lines.push(m.cgnat_pppoe_guard ? 'scrub in all max-mss 1440 fragment reassemble' : 'scrub in all fragment reassemble');
      if (m.bcp38_urpf) {
        lines.push('antispoof quick for { $wan_if $lan_if }');
      }
      if (m.bogon_martian) {
        lines.push('block drop in quick on $wan_if from <bogons> to any label "Drop WAN Bogons"');
      }
      if (m.stateful_scan_bruteforce) {
        lines.push('block drop in quick from <bruteforce> label "Drop Brute-Force Scanners"');
      }
      if (m.udp_amplification) {
        lines.push('block drop in quick on $wan_if proto udp to any port { 17, 19, 123, 161, 389, 1900, 11211 } label "Block UDP Amp"');
      }
      if (m.dns_resolver_guard) {
        lines.push('block drop in quick on $wan_if proto { udp, tcp } to <isp_dns> port 53 label "Block Open DNS"');
      }
      if (m.copp_mgmt) {
        lines.push('pass in quick proto tcp from <noc_mgmt> to (self) port { 22, 443 } keep state');
        lines.push('pass in quick proto udp from <noc_mgmt> to (self) port 161 keep state');
      }
      if (m.bgp_routing_guard) {
        lines.push('pass in quick proto tcp from <bgp_peers> to (self) port 179 keep state');
      }
      if (m.infra_isolation) {
        lines.push('block drop in quick on $lan_if from <cgnat_pool> to { <infra_core>, <noc_mgmt> } label "Isolate Core/OLT"');
      }
      if (m.abuse_spam_ports) {
        lines.push('block drop in quick on $lan_if proto tcp to any port { 23, 25, 135:139, 445 } label "Block Spam & SMB"');
      }
      if (m.tr069_cpe_guard) {
        lines.push('pass in quick on $wan_if proto tcp from <isp_acs> to any port 7547 keep state');
        lines.push('block drop in quick on $wan_if proto tcp to any port { 7547, 8080, 8443 } label "Block Ext TR-069"');
      }
      if (m.bcp38_urpf) {
        lines.push('pass in quick on $lan_if from { <cgnat_pool>, <isp_public> } to any keep state');
        lines.push('block drop in quick on $lan_if all label "BCP38 Drop Spoofed Source"');
      }
      notes.push('pfSense / OPNsense pf rules use persistent kernel tables (<bogons>, <bruteforce>) and SYN-proxy/scrub normalization.');
      break;
    }
  }

  const ruleCount = lines.filter(
    (l) => l.trim().length > 0 && !l.trim().startsWith('#') && !l.trim().startsWith('!')
  ).length;

  return {
    brandName: brandMeta.name,
    roleLabel,
    fileName: `${cfg.hostname.toLowerCase()}-${cfg.brand}-${cfg.routerRole}.${brandMeta.fileExt}`,
    ruleCount,
    lines,
    notes,
  };
}
