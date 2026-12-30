import {
  RadiusNasEntry,
  RadiusServerConfig,
  RadiusVendorTarget,
  ResellerBranchRecord,
} from '../types/ispHub';

export const RADIUS_VENDOR_OPTIONS: {
  id: RadiusVendorTarget;
  label: string;
  extension: string;
}[] = [
  { id: 'mikrotik-ros', label: 'MikroTik RouterOS v6/v7 (PPPoE/Hotspot/CoA)', extension: 'rsc' },
  { id: 'freeradius', label: 'FreeRADIUS Server (SQL + clients.conf + CoA)', extension: 'sql' },
  { id: 'huawei-vrp', label: 'Huawei ME60 / NE40E / VRP (BNG AAA)', extension: 'cfg' },
  { id: 'juniper-junos', label: 'Juniper MX / JunOS (Subscriber Access)', extension: 'conf' },
  { id: 'cisco-ios', label: 'Cisco ASR / IOS-XE (BNG / AAA)', extension: 'cfg' },
  { id: 'nokia-sros', label: 'Nokia SR OS (7750 BNG)', extension: 'cfg' },
  { id: 'zte-olt', label: 'ZTE ZXA10 C300/C320/C600 OLT (Mgmt AAA)', extension: 'cfg' },
  { id: 'fiberhome-olt', label: 'FiberHome AN5516 / AN6000 OLT (AAA)', extension: 'cfg' },
  { id: 'bdcom-olt', label: 'BDCOM GP3600 / P3310 OLT (AAA)', extension: 'cfg' },
  { id: 'vsol-olt', label: 'VSOL GPON/EPON OLT (RADIUS)', extension: 'cfg' },
  { id: 'ubiquiti-edgeos', label: 'Ubiquiti EdgeOS / VyOS (PPPoE RADIUS)', extension: 'conf' },
];

export function buildBranchRadiusScript(
  branch: ResellerBranchRecord,
  vendor: RadiusVendorTarget,
  sharedSecretPlaceholder = '<REPLACE_WITH_RADIUS_SECRET>'
): string[] {
  const safeCode = branch.code.replace(/[^A-Za-z0-9_-]/g, '-').toUpperCase();
  const safeNas = branch.nasIdentifier.replace(/[^A-Za-z0-9_-]/g, '-');
  const poolName = `POOL-${safeCode}`;
  const groupName = `GRP-${safeCode}`;
  const secret = sharedSecretPlaceholder.trim() || '<REPLACE_WITH_RADIUS_SECRET>';
  const firstVlan = branch.vlanRange.split('-')[0]?.trim() || '200';

  switch (vendor) {
    case 'mikrotik-ros':
      return [
        `# OptiRoute Branch/Reseller RADIUS — ${branch.name} (${branch.code})`,
        `/system identity set name="${safeNas}"`,
        `/ip pool add name="${poolName}" ranges=${branch.pppoePoolCidr}`,
        `/ppp profile add name="${groupName}" local-address=10.254.0.1 remote-address="${poolName}" dns-server=1.1.1.1,8.8.8.8 rate-limit=100M/100M change-tcp-mss=yes`,
        `/radius add service=ppp,hotspot,dhcp address=${branch.radiusServerIp} secret="${secret}" authentication-port=${branch.radiusAuthPort} accounting-port=${branch.radiusAcctPort} timeout=3s src-address=0.0.0.0 comment="Branch:${branch.code}"`,
        `/radius incoming set accept=yes port=${branch.coaPort}`,
        `/ppp aaa set use-radius=yes accounting=yes interim-update=5m use-circuit-id-in-nas-port-id=yes`,
        `/interface pppoe-server server add service-name="${safeCode}-PPPOE" interface=vlan${firstVlan} default-profile="${groupName}" authentication=chap,mschap2,pap disabled=no`,
        `/ip firewall address-list add list=BRANCH_${safeCode} address=${branch.pppoePoolCidr} comment="${branch.name}"`,
        `# CoA Disconnect test: echo "User-Name=<user>" | radclient -x <nas-ip>:${branch.coaPort} disconnect "${secret}"`,
      ];

    case 'freeradius':
      return [
        `-- FreeRADIUS SQL + Clients Configuration for ${branch.name} (${branch.code})`,
        `-- 1) Add NAS entry inside /etc/freeradius/3.0/clients.conf`,
        `-- client ${safeNas} {`,
        `--   ipaddr    = <NAS_LOOPBACK_IP>`,
        `--   secret    = ${secret}`,
        `--   shortname = ${safeCode}`,
        `--   nastype   = other`,
        `-- }`,
        ``,
        `INSERT INTO nas (nasname, shortname, type, ports, secret, server, description)`,
        `VALUES ('<NAS_LOOPBACK_IP>', '${safeCode}', 'other', ${branch.coaPort}, '${secret}', NULL, '${branch.name} (${branch.kind})');`,
        ``,
        `INSERT INTO radgroupreply (groupname, attribute, op, value) VALUES`,
        `  ('${groupName}', 'Framed-Pool', ':=', '${poolName}'),`,
        `  ('${groupName}', 'Mikrotik-Rate-Limit', ':=', '100M/100M'),`,
        `  ('${groupName}', 'Acct-Interim-Interval', ':=', '300'),`,
        `  ('${groupName}', 'WISPr-Bandwidth-Max-Down', ':=', '104857600'),`,
        `  ('${groupName}', 'WISPr-Bandwidth-Max-Up', ':=', '104857600');`,
        ``,
        `-- Assign reseller max simultaneous check:`,
        `INSERT INTO radgroupcheck (groupname, attribute, op, value) VALUES`,
        `  ('${groupName}', 'Simultaneous-Use', ':=', '1');`,
        ``,
        `-- Branch Quota / Wallet Policy Note:`,
        `-- Kind: ${branch.kind} | Max Subscribers: ${branch.maxSubscribers} | VLAN Range: ${branch.vlanRange} | Commission: ${branch.commissionPercent}%`,
        `-- Instant CoA Suspend Command:`,
        `-- echo "User-Name=<pppoe_user>,NAS-Identifier=${safeNas}" | radclient -x <NAS_IP>:${branch.coaPort} disconnect "${secret}"`,
      ];

    case 'huawei-vrp':
      return [
        `# Huawei ME60 / NE40E / VRP AAA & RADIUS — ${branch.name} (${branch.code})`,
        `system-view`,
        `radius-server template TPL-${safeCode}`,
        ` radius-server shared-key cipher ${secret}`,
        ` radius-server authentication ${branch.radiusServerIp} ${branch.radiusAuthPort} weight 80`,
        ` radius-server accounting ${branch.radiusServerIp} ${branch.radiusAcctPort} weight 80`,
        ` radius-server nas-ip-address <BNG_LOOPBACK_IP>`,
        ` undo radius-server user-name domain-included`,
        `radius-server authorization ${branch.radiusServerIp} shared-key cipher ${secret}`,
        `aaa`,
        ` authentication-scheme AUTH-${safeCode}`,
        `  authentication-mode radius local`,
        ` accounting-scheme ACCT-${safeCode}`,
        `  accounting-mode radius`,
        `  accounting realtime 5`,
        ` domain ${safeCode.toLowerCase()}`,
        `  authentication-scheme AUTH-${safeCode}`,
        `  accounting-scheme ACCT-${safeCode}`,
        `  radius-server TPL-${safeCode}`,
        `  ip-pool ${poolName}`,
        `quit`,
        `ip pool ${poolName} bas local`,
        ` gateway 10.254.0.1 255.255.240.0`,
        ` section 0 ${branch.pppoePoolCidr}`,
        `quit`,
        `commit`,
      ];

    case 'juniper-junos':
      return [
        `# Juniper MX JunOS Subscriber Access Profile — ${branch.name} (${branch.code})`,
        `configure`,
        `set access profile PRF-${safeCode} authentication-order radius`,
        `set access profile PRF-${safeCode} radius authentication-server ${branch.radiusServerIp}`,
        `set access profile PRF-${safeCode} radius accounting-server ${branch.radiusServerIp}`,
        `set access profile PRF-${safeCode} radius-server ${branch.radiusServerIp} port ${branch.radiusAuthPort}`,
        `set access profile PRF-${safeCode} radius-server ${branch.radiusServerIp} accounting-port ${branch.radiusAcctPort}`,
        `set access profile PRF-${safeCode} radius-server ${branch.radiusServerIp} secret "${secret}"`,
        `set access profile PRF-${safeCode} radius-server ${branch.radiusServerIp} timeout 3`,
        `set access profile PRF-${safeCode} radius-server ${branch.radiusServerIp} retry 3`,
        `set access profile PRF-${safeCode} accounting order radius`,
        `set access profile PRF-${safeCode} accounting accounting-stop-on-failure`,
        `set access profile PRF-${safeCode} accounting accounting-stop-on-access-deny`,
        `set access address-assignment pool ${poolName} family inet network ${branch.pppoePoolCidr}`,
        `set access radius-options nas-identifier "${safeNas}"`,
        `commit and-quit`,
      ];

    case 'cisco-ios':
      return [
        `! Cisco ASR / IOS-XE BNG RADIUS & CoA — ${branch.name} (${branch.code})`,
        `configure terminal`,
        `aaa new-model`,
        `radius server RS-${safeCode}`,
        ` address ipv4 ${branch.radiusServerIp} auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort}`,
        ` key ${secret}`,
        ` exit`,
        `aaa group server radius GRP-${safeCode}`,
        ` server name RS-${safeCode}`,
        ` exit`,
        `aaa authentication ppp PPP-${safeCode} group GRP-${safeCode} local`,
        `aaa authorization network NET-${safeCode} group GRP-${safeCode}`,
        `aaa accounting network ACCT-${safeCode} start-stop group GRP-${safeCode}`,
        `aaa server radius dynamic-author`,
        ` client ${branch.radiusServerIp} server-key ${secret}`,
        ` port ${branch.coaPort}`,
        ` auth-type any`,
        ` exit`,
        `ip local pool ${poolName} ${branch.pppoePoolCidr}`,
        `end`,
        `write memory`,
      ];

    case 'nokia-sros':
      return [
        `# Nokia SR OS 7750 BNG RADIUS Policy — ${branch.name} (${branch.code})`,
        `/configure aaa radius-server-policy "${safeCode}"`,
        `  server 1 address ${branch.radiusServerIp} secret "${secret}" auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort}`,
        `  accept-coa`,
        `  retries 3`,
        `  timeout 3`,
        `exit`,
        `/configure subscriber-mgmt authentication-policy "${safeCode}-AUTH"`,
        `  radius-authentication-server "${safeCode}"`,
        `  user-name-format user-domain`,
        `  fallback-action accept`,
        `exit`,
        `/configure subscriber-mgmt sla-profile "${branch.rateLimitProfile}"`,
        `  ingress-qos 10`,
        `  egress-qos 10`,
        `exit`,
      ];

    case 'zte-olt':
      return [
        `! ZTE ZXA10 OLT Management RADIUS — ${branch.name} (${branch.code})`,
        `configure terminal`,
        `radius-server host ${branch.radiusServerIp} auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort} key ${secret}`,
        `radius-server deadtime 10`,
        `aaa-authentication-template 1`,
        ` bind aaa-authentication-type radius local`,
        ` exit`,
        `aaa-accounting-template 1`,
        ` bind aaa-accounting-type radius`,
        ` exit`,
        `! Branch VLAN Range reserved on OLT: ${branch.vlanRange}`,
        `end`,
        `write`,
      ];

    case 'fiberhome-olt':
      return [
        `# FiberHome AN5516 / AN6000 OLT RADIUS — ${branch.name} (${branch.code})`,
        `cd service`,
        `set radius server ip ${branch.radiusServerIp} auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort} key ${secret}`,
        `set aaa auth-mode radius local`,
        `set aaa acct-mode radius`,
        `# Branch/Reseller VLAN Range: ${branch.vlanRange} | NAS-ID: ${safeNas}`,
        `save`,
      ];

    case 'bdcom-olt':
      return [
        `! BDCOM GP3600 / P3310 OLT RADIUS — ${branch.name} (${branch.code})`,
        `enable`,
        `config`,
        `aaa new-model`,
        `radius-server host ${branch.radiusServerIp} auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort} key ${secret}`,
        `aaa authentication login default group radius local`,
        `aaa accounting exec default start-stop group radius`,
        `! Branch/Reseller VLAN Range: ${branch.vlanRange}`,
        `write all`,
      ];

    case 'vsol-olt':
      return [
        `# VSOL GPON/EPON OLT RADIUS — ${branch.name} (${branch.code})`,
        `configure terminal`,
        `radius-server address ${branch.radiusServerIp} auth-port ${branch.radiusAuthPort} acct-port ${branch.radiusAcctPort} secret ${secret}`,
        `aaa authentication login radius local`,
        `# Branch/Reseller VLAN Range: ${branch.vlanRange} | Pool: ${branch.pppoePoolCidr}`,
        `write`,
      ];

    case 'ubiquiti-edgeos':
      return [
        `# Ubiquiti EdgeOS / VyOS PPPoE RADIUS — ${branch.name} (${branch.code})`,
        `configure`,
        `set service pppoe-server authentication mode radius`,
        `set service pppoe-server authentication radius server ${branch.radiusServerIp} key '${secret}'`,
        `set service pppoe-server authentication radius server ${branch.radiusServerIp} port ${branch.radiusAuthPort}`,
        `set service pppoe-server client-ip-pool subnet ${branch.pppoePoolCidr}`,
        `set service pppoe-server access-concentrator '${safeNas}'`,
        `commit`,
        `save`,
        `exit`,
      ];
  }
}

function cidrToPoolRange(cidr: string): string {
  const parts = cidr.trim().split('/');
  const ip = parts[0] || '100.64.0.0';
  const octets = ip.split('.').map((o) => Number(o));
  if (octets.length !== 4 || octets.some((n) => !Number.isFinite(n))) {
    return '100.64.0.2-100.64.3.254';
  }
  const mask = Math.min(30, Math.max(16, Number(parts[1]) || 24));
  const baseInt =
    (((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0);
  const hostBits = 32 - mask;
  const network = (baseInt & (~((1 << hostBits) - 1) >>> 0)) >>> 0;
  const first = (network + 2) >>> 0;
  const last = (network + (1 << hostBits) - 2) >>> 0;
  const fmt = (n: number) =>
    `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}`;
  return `${fmt(first)}-${fmt(last)}`;
}

export function buildNasRadiusLinkScript(
  nas: RadiusNasEntry,
  server: RadiusServerConfig
): {
  vendorCli: string[];
  pppoeServerCli: string[];
  ipoeServerCli: string[];
  freeradiusSql: string[];
  clientsConf: string[];
} {
  const secret =
    nas.radiusSecret?.trim() ||
    nas.secretPlaceholder.trim() ||
    server.sharedSecretPlaceholder ||
    '<RADIUS_SECRET_ENV>';
  const safeShort = nas.shortname.replace(/[^A-Za-z0-9_-]/g, '-').toUpperCase();
  const mgmtUser = nas.nasUsername?.trim() || 'nas_api_user';
  const mgmtPass = nas.nasPassword?.trim() || '<SET_STRONG_PASSWORD>';
  const apiPort = nas.apiPort || (nas.vendor === 'mikrotik-ros' ? 8728 : 22);
  const svcName = nas.pppoeServiceName?.trim() || `pppoe-${safeShort.toLowerCase()}`;
  const iface = nas.pppoeInterface?.trim() || 'vlan100-pppoe';
  const poolCidr = nas.pppoePoolCidr?.trim() || '100.64.0.0/22';
  const poolRange = cidrToPoolRange(poolCidr);
  const gateway = nas.pppoeGateway?.trim() || '100.64.0.1';
  const dns = nas.pppoeDns?.trim() || '1.1.1.1,8.8.8.8';

  const ipoeIface = nas.ipoeInterface?.trim() || 'vlan200-ipoe';
  const ipoePoolCidr = nas.ipoePoolCidr?.trim() || '100.64.16.0/22';
  const ipoePoolRange = cidrToPoolRange(ipoePoolCidr);
  const ipoeGateway = nas.ipoeGateway?.trim() || '100.64.16.1';
  const ipoeDns = nas.ipoeDns?.trim() || '1.1.1.1,8.8.8.8';
  const ipoeLease = nas.ipoeLeaseTime?.trim() || '1h';
  const ipoeAuthMode = nas.ipoeAuthMode || 'DHCP Option 82';
  const ipoeRelay = nas.ipoeRelayIp?.trim() || '';

  const clientsConf = [
    `# /etc/freeradius/3.0/clients.conf — ${nas.name}`,
    `client ${safeShort} {`,
    `    ipaddr = ${nas.ipAddress}`,
    `    secret = ${secret}`,
    `    shortname = ${safeShort}`,
    `    nastype = ${nas.nasType || 'other'}`,
    `    require_message_authenticator = no`,
    `    coa_server = ${safeShort}-coa`,
    `}`,
    `home_server ${safeShort}-coa {`,
    `    type = coa`,
    `    ipaddr = ${nas.ipAddress}`,
    `    port = ${nas.coaPort}`,
    `    secret = ${secret}`,
    `}`,
  ];

  const freeradiusSql = [
    `-- FreeRADIUS SQL (${server.sqlDatabaseName}) — Register NAS ${safeShort}`,
    `INSERT INTO nas (nasname, shortname, type, ports, secret, server, description)`,
    `VALUES ('${nas.ipAddress}', '${safeShort}', '${nas.nasType || 'other'}', ${nas.coaPort}, '${secret}', NULL, '${nas.description.replace(/'/g, "''")}');`,
    `-- NAS Mgmt/API User Reference: ${mgmtUser} (Port ${apiPort})`,
    `-- Verify live link with radtest:`,
    `-- radtest <test_user> <test_pass> ${server.primaryIp}:${server.authPort} 0 "${secret}"`,
  ];

  let vendorCli: string[] = [];
  let pppoeServerCli: string[] = [];
  let ipoeServerCli: string[] = [];
  switch (nas.vendor) {
    case 'mikrotik-ros':
      vendorCli = [
        `# MikroTik RouterOS Link to RADIUS Server ${server.name}`,
        `/radius add service=ppp,hotspot,dhcp,login address=${server.primaryIp} secret="${secret}" authentication-port=${nas.authPort} accounting-port=${nas.acctPort} timeout=${server.timeoutSec}s comment="${safeShort}"`,
        ...(server.secondaryIp
          ? [`/radius add service=ppp,hotspot,dhcp,login address=${server.secondaryIp} secret="${secret}" authentication-port=${nas.authPort} accounting-port=${nas.acctPort} timeout=${server.timeoutSec}s comment="${safeShort}-BACKUP"`]
          : []),
        `/radius incoming set accept=${server.enableCoaDisconnect ? 'yes' : 'no'} port=${nas.coaPort}`,
        `/ppp aaa set use-radius=yes accounting=yes interim-update=${server.interimIntervalSec}s`,
      ];
      pppoeServerCli = [
        `# MikroTik RouterOS — PPPoE Server + NAS User/Password + RADIUS (${nas.name})`,
        `/user add name="${mgmtUser}" password="${mgmtPass}" group=full comment="ISP Console API / Billing User"`,
        `/ip service set api port=${apiPort} disabled=no`,
        `/ip pool add name="POOL-${safeShort}" ranges=${poolRange}`,
        `/ppp profile add name="PROF-${safeShort}" local-address=${gateway} remote-address="POOL-${safeShort}" dns-server=${dns} use-encryption=yes only-one=yes`,
        `/interface pppoe-server server add service-name="${svcName}" interface=${iface} default-profile="PROF-${safeShort}" authentication=pap,chap,mschap2 one-session-per-host=yes disabled=no`,
        `/radius add service=ppp,login address=${server.primaryIp} secret="${secret}" authentication-port=${nas.authPort} accounting-port=${nas.acctPort} timeout=${server.timeoutSec}s comment="${safeShort}"`,
        `/radius incoming set accept=${server.enableCoaDisconnect ? 'yes' : 'no'} port=${nas.coaPort}`,
        `/ppp aaa set use-radius=yes accounting=yes interim-update=${server.interimIntervalSec}s`,
        `# Firewall NAT Masquerade (adjust out-interface to WAN)`,
        `/ip firewall nat add chain=srcnat src-address=${poolCidr} action=masquerade comment="PPPoE-${safeShort}-NAT"`,
      ];
      ipoeServerCli = [
        `# MikroTik RouterOS — IPoE Server (${ipoeAuthMode}) + DHCP Option 82 + RADIUS (${nas.name})`,
        `/ip pool add name="IPOE-POOL-${safeShort}" ranges=${ipoePoolRange}`,
        `/ip address add address=${ipoeGateway}/22 interface=${ipoeIface} comment="IPoE-${safeShort}-GW"`,
        `/ip dhcp-server add name="IPOE-${safeShort}" interface=${ipoeIface} address-pool="IPOE-POOL-${safeShort}" lease-time=${ipoeLease} use-radius=${ipoeAuthMode === 'Static Binding' ? 'no' : 'yes'} add-arp=yes disabled=no`,
        `/ip dhcp-server network add address=${ipoePoolCidr} gateway=${ipoeGateway} dns-server=${ipoeDns} comment="IPoE-${safeShort}"`,
        ...(ipoeRelay
          ? [`/ip dhcp-relay add name="RELAY-${safeShort}" interface=${ipoeIface} dhcp-server=${ipoeRelay} local-address=${ipoeGateway} add-relay-info=yes disabled=no`]
          : []),
        `/radius add service=dhcp,login address=${server.primaryIp} secret="${secret}" authentication-port=${nas.authPort} accounting-port=${nas.acctPort} timeout=${server.timeoutSec}s comment="IPoE-${safeShort}"`,
        `/radius incoming set accept=${server.enableCoaDisconnect ? 'yes' : 'no'} port=${nas.coaPort}`,
        `/ip firewall nat add chain=srcnat src-address=${ipoePoolCidr} action=masquerade comment="IPoE-${safeShort}-NAT"`,
      ];
      break;
    case 'huawei-vrp':
      vendorCli = [
        `system-view`,
        `radius-server template TPL-${safeShort}`,
        ` radius-server shared-key cipher ${secret}`,
        ` radius-server authentication ${server.primaryIp} ${nas.authPort} weight 80`,
        ` radius-server accounting ${server.primaryIp} ${nas.acctPort} weight 80`,
        ...(server.secondaryIp
          ? [` radius-server authentication ${server.secondaryIp} ${nas.authPort} weight 40`]
          : []),
        ` radius-server nas-ip-address ${nas.ipAddress}`,
        `radius-server authorization ${server.primaryIp} shared-key cipher ${secret}`,
        `commit`,
      ];
      pppoeServerCli = [
        `# Huawei VRP / ME60 — PPPoE Server + NAS User/Password + RADIUS (${nas.name})`,
        `system-view`,
        `aaa`,
        ` local-user ${mgmtUser} password irreversible-cipher ${mgmtPass}`,
        ` local-user ${mgmtUser} service-type ssh terminal`,
        ` local-user ${mgmtUser} level 15`,
        `quit`,
        `ip pool POOL-${safeShort} bas local`,
        ` gateway ${gateway} 255.255.252.0`,
        ` dns-server ${dns.replace(/,/g, ' ')}`,
        `quit`,
        `interface Virtual-Template 1`,
        ` ppp authentication-mode pap chap`,
        ` remote address pool POOL-${safeShort}`,
        `quit`,
        `interface ${iface}`,
        ` pppoe-server bind Virtual-Template 1`,
        ` bas`,
        `  access-type layer2-subscriber default-domain authentication ${svcName}`,
        `commit`,
      ];
      ipoeServerCli = [
        `# Huawei VRP / ME60 — IPoE Server (${ipoeAuthMode}) + DHCP Option 82 (${nas.name})`,
        `system-view`,
        `dhcp enable`,
        `ip pool IPOE-${safeShort} bas local`,
        ` gateway ${ipoeGateway} 255.255.252.0`,
        ` section 0 ${ipoePoolRange.replace('-', ' ')}`,
        ` dns-server ${ipoeDns.replace(/,/g, ' ')}`,
        ` lease day 0 hour 1`,
        `quit`,
        `interface ${ipoeIface}`,
        ` dhcp select server`,
        ` bas`,
        `  access-type layer2-subscriber default-domain authentication ipoe-${safeShort.toLowerCase()}`,
        ...(ipoeAuthMode === 'DHCP Option 82'
          ? [`  authentication-method bind`, `  dhcp-option82 rebuild`]
          : [`  authentication-method mac`]),
        ...(ipoeRelay ? [` # DHCP Relay Target: ${ipoeRelay}`] : []),
        `  default-user-name ipoe`,
        `commit`,
      ];
      break;
    case 'juniper-junos':
      vendorCli = [
        `configure`,
        `set access profile RAD-${safeShort} authentication-order radius`,
        `set access profile RAD-${safeShort} radius authentication-server ${server.primaryIp}`,
        `set access profile RAD-${safeShort} radius accounting-server ${server.primaryIp}`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} port ${nas.authPort}`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} accounting-port ${nas.acctPort}`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} secret "${secret}"`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} timeout ${server.timeoutSec}`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} retry ${server.retries}`,
        `set access radius-options nas-identifier "${safeShort}"`,
        `commit and-quit`,
      ];
      pppoeServerCli = [
        `# Juniper Junos BNG — PPPoE Server + NAS User/Password + RADIUS (${nas.name})`,
        `configure`,
        `set system login user ${mgmtUser} class super-user authentication plain-text-password-value "${mgmtPass}"`,
        `set access address-assignment pool POOL-${safeShort} family inet network ${poolCidr}`,
        `set access address-assignment pool POOL-${safeShort} family inet xauth-attributes primary-dns ${dns.split(',')[0] || '1.1.1.1'}`,
        `set interfaces ${iface} unit 0 encapsulation ppp-over-ethernet`,
        `set access profile RAD-${safeShort} authentication-order radius`,
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} port ${nas.authPort} accounting-port ${nas.acctPort} secret "${secret}"`,
        `set access radius-options nas-identifier "${safeShort}"`,
        `# Service Name: ${svcName} | Gateway: ${gateway}`,
        `commit and-quit`,
      ];
      ipoeServerCli = [
        `# Juniper Junos BNG — IPoE / DHCP Local Server (${ipoeAuthMode}) (${nas.name})`,
        `configure`,
        `set access address-assignment pool IPOE-${safeShort} family inet network ${ipoePoolCidr}`,
        `set access address-assignment pool IPOE-${safeShort} family inet range R1 low ${ipoePoolRange.split('-')[0] || '100.64.16.2'} high ${ipoePoolRange.split('-')[1] || '100.64.19.254'}`,
        `set access address-assignment pool IPOE-${safeShort} family inet dhcp-attributes maximum-lease-time 3600`,
        `set access address-assignment pool IPOE-${safeShort} family inet dhcp-attributes name-server ${ipoeDns.split(',')[0] || '1.1.1.1'}`,
        `set access address-assignment pool IPOE-${safeShort} family inet dhcp-attributes router ${ipoeGateway}`,
        `set system services dhcp-local-server group IPOE-${safeShort} interface ${ipoeIface}`,
        `set system services dhcp-local-server group IPOE-${safeShort} authentication username-include option-82`,
        `set system services dhcp-local-server group IPOE-${safeShort} dynamic-profile IPOE-DYN-PROF`,
        ...(ipoeRelay ? [`# DHCP Relay / Helper Target: ${ipoeRelay}`] : []),
        `set access profile RAD-${safeShort} radius-server ${server.primaryIp} port ${nas.authPort} accounting-port ${nas.acctPort} secret "${secret}"`,
        `commit and-quit`,
      ];
      break;
    case 'cisco-ios':
      vendorCli = [
        `configure terminal`,
        `aaa new-model`,
        `radius server ${safeShort}`,
        ` address ipv4 ${server.primaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort}`,
        ` key ${secret}`,
        ` exit`,
        `aaa server radius dynamic-author`,
        ` client ${server.primaryIp} server-key ${secret}`,
        ` port ${nas.coaPort}`,
        ` exit`,
        `end`,
        `write memory`,
      ];
      pppoeServerCli = [
        `! Cisco IOS-XE — PPPoE Server + NAS User/Password + RADIUS (${nas.name})`,
        `configure terminal`,
        `username ${mgmtUser} privilege 15 secret ${mgmtPass}`,
        `ip local pool POOL-${safeShort} ${poolRange.replace('-', ' ')}`,
        `bba-group pppoe ${svcName}`,
        ` virtual-template 1`,
        `exit`,
        `interface Virtual-Template 1`,
        ` ip address ${gateway} 255.255.252.0`,
        ` peer default ip address pool POOL-${safeShort}`,
        ` ppp authentication pap chap`,
        `exit`,
        `interface ${iface}`,
        ` pppoe enable group ${svcName}`,
        `exit`,
        `radius server ${safeShort}`,
        ` address ipv4 ${server.primaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort}`,
        ` key ${secret}`,
        `end`,
        `write memory`,
      ];
      ipoeServerCli = [
        `! Cisco IOS-XE / ASR — IPoE DHCP Server (${ipoeAuthMode}) (${nas.name})`,
        `configure terminal`,
        `ip dhcp use subscriber-id client-id`,
        `ip dhcp pool IPOE-${safeShort}`,
        ` network ${ipoePoolCidr.split('/')[0] || '100.64.16.0'} 255.255.252.0`,
        ` default-router ${ipoeGateway}`,
        ` dns-server ${ipoeDns.replace(/,/g, ' ')}`,
        ` lease 0 1 0`,
        `exit`,
        `interface ${ipoeIface}`,
        ` ip address ${ipoeGateway} 255.255.252.0`,
        ...(ipoeRelay ? [` ip helper-address ${ipoeRelay}`] : []),
        ` ip subscriber l2-connected`,
        `  initiator dhcp`,
        `exit`,
        `end`,
        `write memory`,
      ];
      break;
    default:
      vendorCli = [
        `# Link ${nas.vendor.toUpperCase()} NAS (${nas.ipAddress}) to RADIUS ${server.primaryIp}`,
        `radius-server host ${server.primaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort} key ${secret}`,
        ...(server.secondaryIp
          ? [`radius-server host ${server.secondaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort} key ${secret}`]
          : []),
        `# Interim Update: ${server.interimIntervalSec}s | CoA Port: ${nas.coaPort} | Simultaneous-Use: ${server.simultaneousUseDefault}`,
      ];
      pppoeServerCli = [
        `# ${nas.vendor.toUpperCase()} PPPoE Server & NAS Credentials (${nas.name})`,
        `# NAS IP: ${nas.ipAddress} | Mgmt User: ${mgmtUser} | Password: ${mgmtPass} | Port: ${apiPort}`,
        `# PPPoE Service: ${svcName} | Interface: ${iface}`,
        `# Pool: ${poolCidr} (${poolRange}) | Gateway: ${gateway} | DNS: ${dns}`,
        `radius-server host ${server.primaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort} key ${secret}`,
      ];
      ipoeServerCli = [
        `# ${nas.vendor.toUpperCase()} IPoE Server (${ipoeAuthMode}) — ${nas.name}`,
        `# Interface/VLAN: ${ipoeIface} | Lease: ${ipoeLease}`,
        `# IP Pool: ${ipoePoolCidr} (${ipoePoolRange}) | GW: ${ipoeGateway} | DNS: ${ipoeDns}`,
        ...(ipoeRelay ? [`# DHCP Relay IP: ${ipoeRelay}`] : []),
        `radius-server host ${server.primaryIp} auth-port ${nas.authPort} acct-port ${nas.acctPort} key ${secret}`,
      ];
      break;
  }

  return { vendorCli, pppoeServerCli, ipoeServerCli, freeradiusSql, clientsConf };
}
