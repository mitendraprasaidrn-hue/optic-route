import { ServicePlan, SubscriberRecord } from '../types/isp';

export interface ParsedCidr {
  cidr: string;
  ip: string;
  prefix: number;
  networkInt: number;
  broadcastInt: number;
  network: string;
  broadcast: string;
  netmask: string;
  wildcard: string;
  firstUsable: string;
  lastUsable: string;
  totalHosts: number;
  usableHosts: number;
  ipClass: string;
  rfcType: string;
}

export function ipToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = ((value << 8) | num) >>> 0;
  }
  return value >>> 0;
}

export function intToIp(num: number): string {
  const u = num >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function classifyIpv4(networkInt: number): { ipClass: string; rfcType: string } {
  const a = (networkInt >>> 24) & 255;
  const b = (networkInt >>> 16) & 255;
  const c = (networkInt >>> 8) & 255;

  let ipClass = 'Class A';
  if (a >= 128 && a <= 191) ipClass = 'Class B';
  else if (a >= 192 && a <= 223) ipClass = 'Class C';
  else if (a >= 224 && a <= 239) ipClass = 'Class D (Multicast)';
  else if (a >= 240) ipClass = 'Class E (Reserved)';

  if (a === 10) return { ipClass, rfcType: 'Private (RFC 1918)' };
  if (a === 172 && b >= 16 && b <= 31) return { ipClass, rfcType: 'Private (RFC 1918)' };
  if (a === 192 && b === 168) return { ipClass, rfcType: 'Private (RFC 1918)' };
  if (a === 100 && b >= 64 && b <= 127) return { ipClass, rfcType: 'CGNAT Shared (RFC 6598)' };
  if (a === 127) return { ipClass, rfcType: 'Loopback (RFC 1122)' };
  if (a === 169 && b === 254) return { ipClass, rfcType: 'Link-Local (RFC 3927)' };
  if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) {
    return { ipClass, rfcType: 'Documentation (RFC 5737)' };
  }
  if (a >= 224 && a <= 239) return { ipClass, rfcType: 'Multicast' };
  if (a === 0 || a >= 240) return { ipClass, rfcType: 'Reserved / Bogon' };
  return { ipClass, rfcType: 'Public Routable IPv4' };
}

export function parseCidr(raw: string): ParsedCidr | null {
  const cleaned = raw.trim();
  const [ipPart, prefixPart] = cleaned.split('/');
  if (!ipPart) return null;
  const ipInt = ipToInt(ipPart);
  if (ipInt === null) return null;
  const prefix = prefixPart === undefined ? 32 : Number(prefixPart);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null;

  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const totalHosts = prefix === 32 ? 1 : Math.pow(2, 32 - prefix);

  let usableHosts = totalHosts;
  let firstUsableInt = networkInt;
  let lastUsableInt = broadcastInt;

  if (prefix === 32) {
    usableHosts = 1;
  } else if (prefix === 31) {
    usableHosts = 2;
  } else {
    usableHosts = Math.max(0, totalHosts - 2);
    firstUsableInt = (networkInt + 1) >>> 0;
    lastUsableInt = (broadcastInt - 1) >>> 0;
  }

  const { ipClass, rfcType } = classifyIpv4(networkInt);

  return {
    cidr: `${intToIp(networkInt)}/${prefix}`,
    ip: ipPart,
    prefix,
    networkInt,
    broadcastInt,
    network: intToIp(networkInt),
    broadcast: intToIp(broadcastInt),
    netmask: intToIp(maskInt),
    wildcard: intToIp(wildcardInt),
    firstUsable: intToIp(firstUsableInt),
    lastUsable: intToIp(lastUsableInt),
    totalHosts,
    usableHosts,
    ipClass,
    rfcType,
  };
}

export function splitSubnet(cidr: string, targetPrefix: number, maxSubnets = 64): ParsedCidr[] {
  const base = parseCidr(cidr);
  if (!base || targetPrefix <= base.prefix || targetPrefix > 32) return [];
  const step = Math.pow(2, 32 - targetPrefix);
  const count = Math.min(Math.pow(2, targetPrefix - base.prefix), maxSubnets);
  const results: ParsedCidr[] = [];
  for (let i = 0; i < count; i++) {
    const netInt = (base.networkInt + i * step) >>> 0;
    const parsed = parseCidr(`${intToIp(netInt)}/${targetPrefix}`);
    if (parsed) results.push(parsed);
  }
  return results;
}

export interface CgnatPlanResult {
  valid: boolean;
  error?: string;
  publicPool: ParsedCidr | null;
  privatePool: ParsedCidr | null;
  usablePortRangeStart: number;
  usablePortRangeEnd: number;
  portsPerSubscriber: number;
  subsPerPublicIp: number;
  totalPublicCapacity: number;
  totalPrivateAddresses: number;
  requiredPublicIpsForPrivate: number;
  utilizationRatio: number;
  sampleMappings: {
    privateIp: string;
    publicIp: string;
    portStart: number;
    portEnd: number;
  }[];
  mikrotikSnippet: string;
}

export function calculateCgnatPlan(
  publicCidr: string,
  privateCidr: string,
  portsPerSubscriber: number,
  portStart = 1024,
  portEnd = 65535
): CgnatPlanResult {
  const pub = parseCidr(publicCidr);
  const priv = parseCidr(privateCidr);
  if (!pub || !priv) {
    return {
      valid: false,
      error: 'Enter valid IPv4 CIDR blocks for both public and private pools.',
      publicPool: pub,
      privatePool: priv,
      usablePortRangeStart: portStart,
      usablePortRangeEnd: portEnd,
      portsPerSubscriber,
      subsPerPublicIp: 0,
      totalPublicCapacity: 0,
      totalPrivateAddresses: 0,
      requiredPublicIpsForPrivate: 0,
      utilizationRatio: 0,
      sampleMappings: [],
      mikrotikSnippet: '',
    };
  }

  const totalPorts = Math.max(0, portEnd - portStart + 1);
  const subsPerPublicIp = Math.max(1, Math.floor(totalPorts / portsPerSubscriber));
  const totalPublicCapacity = pub.totalHosts * subsPerPublicIp;
  const totalPrivateAddresses = priv.usableHosts;
  const requiredPublicIpsForPrivate = Math.ceil(totalPrivateAddresses / subsPerPublicIp);
  const utilizationRatio = totalPrivateAddresses / Math.max(1, pub.totalHosts);

  const sampleCount = Math.min(12, totalPrivateAddresses);
  const sampleMappings: CgnatPlanResult['sampleMappings'] = [];
  const privBase = priv.prefix <= 30 ? priv.networkInt + 1 : priv.networkInt;

  for (let i = 0; i < sampleCount; i++) {
    const pubOffset = Math.floor(i / subsPerPublicIp);
    if (pubOffset >= pub.totalHosts) break;
    const slot = i % subsPerPublicIp;
    const pStart = portStart + slot * portsPerSubscriber;
    const pEnd = pStart + portsPerSubscriber - 1;
    sampleMappings.push({
      privateIp: intToIp((privBase + i) >>> 0),
      publicIp: intToIp((pub.networkInt + pubOffset) >>> 0),
      portStart: pStart,
      portEnd: pEnd,
    });
  }

  const mikrotikSnippet = [
    `# Deterministic CGNAT Plan: ${priv.cidr} -> ${pub.cidr} (${portsPerSubscriber} ports/sub, ratio ~1:${subsPerPublicIp})`,
    `/ip firewall address-list add list=CGNAT_PRIVATE address=${priv.cidr} comment="RFC6598 Subscriber Pool"`,
    `/ip firewall nat add chain=srcnat src-address=${priv.cidr} action=netmap to-addresses=${pub.network}-${pub.broadcast} comment="Deterministic CGNAT Mapping"`,
    `/ip firewall nat add chain=srcnat protocol=tcp src-address=${priv.network} action=src-nat to-addresses=${pub.network} to-ports=${portStart}-${portStart + portsPerSubscriber - 1} comment="Sample Slot 1 TCP"`,
    `/ip firewall nat add chain=srcnat protocol=udp src-address=${priv.network} action=src-nat to-addresses=${pub.network} to-ports=${portStart}-${portStart + portsPerSubscriber - 1} comment="Sample Slot 1 UDP"`,
  ].join('\n');

  return {
    valid: true,
    publicPool: pub,
    privatePool: priv,
    usablePortRangeStart: portStart,
    usablePortRangeEnd: portEnd,
    portsPerSubscriber,
    subsPerPublicIp,
    totalPublicCapacity,
    totalPrivateAddresses,
    requiredPublicIpsForPrivate,
    utilizationRatio,
    sampleMappings,
    mikrotikSnippet,
  };
}

export function reverseLookupCgnat(
  publicIpStr: string,
  port: number,
  publicCidr: string,
  privateCidr: string,
  portsPerSubscriber: number,
  portStart = 1024,
  portEnd = 65535
): { found: boolean; message: string; privateIp?: string; portRange?: string; slot?: number } {
  const pub = parseCidr(publicCidr);
  const priv = parseCidr(privateCidr);
  const ipInt = ipToInt(publicIpStr);
  if (!pub || !priv || ipInt === null) {
    return { found: false, message: 'Provide valid CIDR pools and a valid IPv4 address.' };
  }
  if (ipInt < pub.networkInt || ipInt > pub.broadcastInt) {
    return { found: false, message: `${publicIpStr} is outside public pool ${pub.cidr}.` };
  }
  if (!Number.isInteger(port) || port < portStart || port > portEnd) {
    return { found: false, message: `Port ${port} is outside usable range ${portStart}-${portEnd}.` };
  }

  const totalPorts = portEnd - portStart + 1;
  const subsPerPublicIp = Math.floor(totalPorts / portsPerSubscriber);
  const pubIndex = ipInt - pub.networkInt;
  const slot = Math.floor((port - portStart) / portsPerSubscriber);
  if (slot >= subsPerPublicIp) {
    return { found: false, message: `Port ${port} falls in unallocated remainder range.` };
  }

  const subIndex = pubIndex * subsPerPublicIp + slot;
  const privStart = priv.prefix <= 30 ? priv.networkInt + 1 : priv.networkInt;
  const privateIpInt = (privStart + subIndex) >>> 0;
  if (privateIpInt > priv.broadcastInt) {
    return { found: false, message: `Mapped subscriber index ${subIndex} exceeds private pool ${priv.cidr}.` };
  }
  const rangeStart = portStart + slot * portsPerSubscriber;
  const rangeEnd = rangeStart + portsPerSubscriber - 1;
  return {
    found: true,
    privateIp: intToIp(privateIpInt),
    portRange: `${rangeStart}-${rangeEnd}`,
    slot: slot + 1,
    message: `Matched subscriber index #${subIndex + 1}`,
  };
}

export interface OpticalSpec {
  id: string;
  label: string;
  minTxDbm: number;
  typicalTxDbm: number;
  maxLossDb: number;
  rxSensitivityDbm: number;
  rxOverloadDbm: number;
}

export const OPTICAL_SPECS: OpticalSpec[] = [
  { id: 'gpon-bplus', label: 'GPON Class B+ (28 dB budget)', minTxDbm: 1.5, typicalTxDbm: 3.0, maxLossDb: 28, rxSensitivityDbm: -27, rxOverloadDbm: -8 },
  { id: 'gpon-cplus', label: 'GPON Class C+ (32 dB budget)', minTxDbm: 3.0, typicalTxDbm: 5.0, maxLossDb: 32, rxSensitivityDbm: -29, rxOverloadDbm: -8 },
  { id: 'gpon-cplus2', label: 'GPON Class C++ (35 dB budget)', minTxDbm: 6.0, typicalTxDbm: 7.5, maxLossDb: 35, rxSensitivityDbm: -30, rxOverloadDbm: -8 },
  { id: 'xgs-n1', label: 'XGS-PON Class N1 (29 dB budget)', minTxDbm: 2.0, typicalTxDbm: 4.0, maxLossDb: 29, rxSensitivityDbm: -28, rxOverloadDbm: -9 },
  { id: 'xgs-n2', label: 'XGS-PON Class N2 (31 dB budget)', minTxDbm: 4.0, typicalTxDbm: 5.5, maxLossDb: 31, rxSensitivityDbm: -28, rxOverloadDbm: -9 },
];

export const SPLITTER_LOSS_DB: Record<string, number> = {
  'None': 0,
  '1:2': 3.5,
  '1:4': 7.2,
  '1:8': 10.5,
  '1:16': 13.8,
  '1:32': 17.2,
  '1:64': 20.5,
};

export const WAVELENGTH_LOSS_PER_KM: Record<string, number> = {
  '1490nm (GPON Down)': 0.25,
  '1310nm (GPON Up)': 0.35,
  '1550nm (CATV Overlay)': 0.22,
  '1577nm (XGS-PON Down)': 0.22,
  '1270nm (XGS-PON Up)': 0.40,
};

export type ExportScriptTarget = 'mikrotik' | 'freeradius' | 'huawei' | 'cisco' | 'juniper';

export function buildSubscriberScript(
  subscribers: SubscriberRecord[],
  plans: ServicePlan[],
  target: ExportScriptTarget
): string {
  const planMap = new Map(plans.map((p) => [p.id, p]));
  const lines: string[] = [];

  if (target === 'mikrotik') {
    lines.push('# OptiRoute ISP - MikroTik RouterOS v7 PPPoE Secret & Profile Sync');
    for (const p of plans) {
      lines.push(
        `/ppp profile add name="${p.name}" local-address=100.64.0.1 rate-limit="${p.upMbps}M/${p.downMbps}M" comment="${p.poolName} VLAN ${p.vlanId}"`
      );
    }
    lines.push('');
    for (const s of subscribers) {
      const plan = planMap.get(s.planId);
      const disabled = s.status === 'Suspended' || s.status === 'Expired' ? 'yes' : 'no';
      lines.push(
        `/ppp secret add name="${s.username}" password="${s.password}" service=pppoe profile="${plan?.name ?? 'default'}" remote-address=${s.ipAssignment} disabled=${disabled} comment="${s.accountCode} - ${s.fullName} (${s.status})"`
      );
    }
  } else if (target === 'freeradius') {
    lines.push('-- OptiRoute ISP - FreeRADIUS SQL Provisioning Script');
    lines.push('-- Safe to run against MySQL/MariaDB radius database');
    for (const p of plans) {
      const downBps = p.downMbps * 1000 * 1000;
      const upBps = p.upMbps * 1000 * 1000;
      lines.push(
        `INSERT INTO radgroupreply (groupname, attribute, op, value) VALUES ('${p.name}', 'Mikrotik-Rate-Limit', ':=', '${p.upMbps}M/${p.downMbps}M');`
      );
      lines.push(
        `INSERT INTO radgroupreply (groupname, attribute, op, value) VALUES ('${p.name}', 'ERX-Ingress-Policy-Name', ':=', 'POL_UP_${upBps}');`
      );
      lines.push(
        `INSERT INTO radgroupreply (groupname, attribute, op, value) VALUES ('${p.name}', 'ERX-Egress-Policy-Name', ':=', 'POL_DN_${downBps}');`
      );
    }
    lines.push('');
    for (const s of subscribers) {
      const plan = planMap.get(s.planId);
      const group = s.status === 'Suspended' || s.status === 'Expired' ? 'ISP_SUSPENDED_WALLED_GARDEN' : (plan?.name ?? 'default');
      lines.push(
        `INSERT INTO radcheck (username, attribute, op, value) VALUES ('${s.username}', 'Cleartext-Password', ':=', '${s.password}');`
      );
      lines.push(
        `INSERT INTO radusergroup (username, groupname, priority) VALUES ('${s.username}', '${group}', 1);`
      );
      if (s.connectionType === 'Static IP') {
        lines.push(
          `INSERT INTO radreply (username, attribute, op, value) VALUES ('${s.username}', 'Framed-IP-Address', ':=', '${s.ipAssignment}');`
        );
      }
    }
  } else if (target === 'huawei') {
    lines.push('# OptiRoute ISP - Huawei VRP/ME60 Local AAA User Sync');
    lines.push('aaa');
    for (const s of subscribers) {
      const state = s.status === 'Suspended' || s.status === 'Expired' ? 'block' : 'active';
      lines.push(` local-user ${s.username}@isp password irreversible-cipher ${s.password}`);
      lines.push(` local-user ${s.username}@isp service-type ppp`);
      lines.push(` local-user ${s.username}@isp state ${state}`);
      lines.push(` local-user ${s.username}@isp user-group ${planMap.get(s.planId)?.name.replace(/\s+/g, '_') ?? 'default'}`);
    }
    lines.push('quit');
  } else if (target === 'cisco') {
    lines.push('! OptiRoute ISP - Cisco IOS-XE Local Subscriber Credentials');
    for (const s of subscribers) {
      const plan = planMap.get(s.planId);
      if (s.status === 'Suspended' || s.status === 'Expired') {
        lines.push(`! SUSPENDED: ${s.accountCode} ${s.username} (${s.fullName})`);
      } else {
        lines.push(`username ${s.username} secret ${s.password}`);
        if (s.connectionType === 'Static IP') {
          lines.push(`! Static IP for ${s.username}: ${s.ipAssignment} (${plan?.name ?? ''})`);
        }
      }
    }
  } else {
    lines.push('# OptiRoute ISP - Juniper Junos BNG Access Profile Subscribers');
    for (const s of subscribers) {
      const plan = planMap.get(s.planId);
      if (s.status === 'Suspended' || s.status === 'Expired') {
        lines.push(`deactivate access profile ISP-PPP client ${s.username}`);
      } else {
        lines.push(`set access profile ISP-PPP client ${s.username} chap-secret "${s.password}"`);
        if (s.connectionType === 'Static IP') {
          lines.push(`set access profile ISP-PPP client ${s.username} ip-address ${s.ipAssignment}`);
        }
        lines.push(`# Plan: ${plan?.name ?? 'Default'} (${plan?.downMbps ?? 0}M/${plan?.upMbps ?? 0}M)`);
      }
    }
  }

  return lines.join('\n');
}

function escapeCliDoubleQuote(value: string): string {
  return value.replace(/"/g, '\\"');
}

export function buildPppoeKickScript(
  sub: SubscriberRecord,
  target: ExportScriptTarget,
  nasIp = '<NAS_IP>'
): string {
  const user = escapeCliDoubleQuote(sub.username);
  const lines: string[] = [];

  if (target === 'mikrotik') {
    lines.push(`# Kick Active PPPoE Session — ${sub.fullName} (${sub.accountCode})`);
    lines.push(`/ppp active remove [find name="${user}"]`);
    if (sub.macAddress) {
      lines.push(`# Optional fallback by caller-id MAC:`);
      lines.push(`# /ppp active remove [find caller-id="${escapeCliDoubleQuote(sub.macAddress)}"]`);
    }
  } else if (target === 'freeradius') {
    lines.push(`-- FreeRADIUS CoA / PoD Disconnect (run on RADIUS server shell)`);
    lines.push(`# Standard UDP 3799 Packet-of-Disconnect for ${sub.fullName}`);
    lines.push(
      `echo "User-Name = '${sub.username}'" | radclient -x ${nasIp}:3799 disconnect <RADIUS_SECRET_ENV>`
    );
    if (sub.ipAssignment) {
      lines.push(
        `# Optional match by Framed-IP-Address:`
      );
      lines.push(
        `# printf "User-Name = '${sub.username}'\\nFramed-IP-Address = ${sub.ipAssignment}\\n" | radclient -x ${nasIp}:3799 disconnect <RADIUS_SECRET_ENV>`
      );
    }
  } else if (target === 'huawei') {
    lines.push(`# Huawei VRP / ME60 — Disconnect active PPPoE session (${sub.fullName})`);
    lines.push(`cut access-user username ${sub.username}@isp`);
  } else if (target === 'cisco') {
    lines.push(`! Cisco IOS-XE — Clear active PPPoE / subscriber session (${sub.fullName})`);
    lines.push(`clear pppoe session username ${sub.username}`);
    lines.push(`clear subscriber session username ${sub.username}`);
  } else {
    lines.push(`# Juniper Junos BNG — Clear active PPPoE subscriber (${sub.fullName})`);
    lines.push(`clear network-access aaa subscriber username ${sub.username}`);
  }

  return lines.join('\n');
}

export function buildPppoeBypassScript(
  sub: SubscriberRecord,
  plan: ServicePlan | undefined,
  enableBypass: boolean,
  target: ExportScriptTarget,
  reason = '',
  nasIp = '<NAS_IP>'
): string {
  const user = escapeCliDoubleQuote(sub.username);
  const planName = escapeCliDoubleQuote(plan?.name ?? 'default');
  const note = escapeCliDoubleQuote(
    reason.trim() || sub.pppoeBypassReason || 'Temporary PPPoE auth bypass'
  );
  const lines: string[] = [];

  if (target === 'mikrotik') {
    if (enableBypass) {
      lines.push(`# ENABLE PPPoE Username/Password Bypass — ${sub.fullName} (${sub.accountCode})`);
      lines.push(`# Reason: ${note}`);
      lines.push(
        `/ppp profile add name="BYPASS_TEMP" local-address=100.64.0.1 rate-limit="${plan?.upMbps ?? 50}M/${plan?.downMbps ?? 50}M" only-one=no comment="Temporary Bypass Profile"`
      );
      lines.push(
        `# Allow local PPPoE login bypassing strict RADIUS password check (bind MAC if available)`
      );
      lines.push(
        `/ppp secret remove [find name="${user}"]`
      );
      lines.push(
        `/ppp secret add name="${user}" password="${escapeCliDoubleQuote(sub.password)}" service=pppoe profile="BYPASS_TEMP"${sub.macAddress ? ` caller-id="${escapeCliDoubleQuote(sub.macAddress)}"` : ''} disabled=no comment="BYPASS: ${note}"`
      );
      lines.push(`# Force reconnect so bypass takes effect immediately`);
      lines.push(`/ppp active remove [find name="${user}"]`);
      lines.push(`# Tip: To accept ANY username/password on emergency interface, temporarily set:`);
      lines.push(`# /ppp aaa set use-radius=no`);
    } else {
      lines.push(`# DISABLE PPPoE Bypass & Restore Normal Auth — ${sub.fullName}`);
      lines.push(
        `/ppp secret set [find name="${user}"] profile="${planName}" disabled=${sub.status === 'Suspended' || sub.status === 'Expired' ? 'yes' : 'no'} comment="${escapeCliDoubleQuote(sub.accountCode)} - ${escapeCliDoubleQuote(sub.fullName)} (${sub.status})"`
      );
      lines.push(`/ppp active remove [find name="${user}"]`);
    }
  } else if (target === 'freeradius') {
    if (enableBypass) {
      lines.push(`-- ENABLE FreeRADIUS Auth Bypass (Auth-Type := Accept) — ${sub.fullName}`);
      lines.push(`-- Reason: ${note}`);
      lines.push(
        `DELETE FROM radcheck WHERE username='${sub.username}' AND attribute IN ('Auth-Type', 'Cleartext-Password');`
      );
      lines.push(
        `INSERT INTO radcheck (username, attribute, op, value) VALUES ('${sub.username}', 'Auth-Type', ':=', 'Accept');`
      );
      if (sub.macAddress) {
        lines.push(
          `-- Optional MAC lock while bypassing password:`
        );
        lines.push(
          `-- INSERT INTO radcheck (username, attribute, op, value) VALUES ('${sub.username}', 'Calling-Station-Id', '==', '${sub.macAddress}');`
        );
      }
      lines.push(
        `-- Kick existing session via CoA so client re-logs in under bypass:`
      );
      lines.push(
        `-- echo "User-Name = '${sub.username}'" | radclient -x ${nasIp}:3799 disconnect <RADIUS_SECRET_ENV>`
      );
    } else {
      lines.push(`-- DISABLE FreeRADIUS Auth Bypass & Restore Password Check — ${sub.fullName}`);
      lines.push(
        `DELETE FROM radcheck WHERE username='${sub.username}' AND attribute='Auth-Type';`
      );
      lines.push(
        `INSERT INTO radcheck (username, attribute, op, value) VALUES ('${sub.username}', 'Cleartext-Password', ':=', '${sub.password}');`
      );
      lines.push(
        `-- echo "User-Name = '${sub.username}'" | radclient -x ${nasIp}:3799 disconnect <RADIUS_SECRET_ENV>`
      );
    }
  } else if (target === 'huawei') {
    lines.push('system-view');
    if (enableBypass) {
      lines.push(`# ENABLE PPPoE Bypass — ${sub.fullName} (${note})`);
      lines.push('aaa');
      lines.push(' authentication-scheme BYPASS_NONE');
      lines.push('  authentication-mode none');
      lines.push(' quit');
      lines.push(' domain bypass-temp');
      lines.push('  authentication-scheme BYPASS_NONE');
      lines.push(' quit');
      lines.push(` local-user ${sub.username}@bypass-temp service-type ppp`);
      lines.push(` local-user ${sub.username}@bypass-temp state active`);
      lines.push('quit');
      lines.push(`cut access-user username ${sub.username}@isp`);
    } else {
      lines.push(`# DISABLE PPPoE Bypass & Restore Normal AAA — ${sub.fullName}`);
      lines.push('aaa');
      lines.push(` undo local-user ${sub.username}@bypass-temp`);
      lines.push(` local-user ${sub.username}@isp state ${sub.status === 'Suspended' || sub.status === 'Expired' ? 'block' : 'active'}`);
      lines.push('quit');
      lines.push(`cut access-user username ${sub.username}@bypass-temp`);
    }
  } else if (target === 'cisco') {
    if (enableBypass) {
      lines.push(`! ENABLE PPPoE Bypass (Local Fallback) — ${sub.fullName} (${note})`);
      lines.push(`username ${sub.username} privilege 1 secret ${sub.password}`);
      lines.push(`! Ensure aaa authentication ppp default uses local fallback:`);
      lines.push(`! aaa authentication ppp default group radius local`);
      lines.push(`clear pppoe session username ${sub.username}`);
    } else {
      lines.push(`! DISABLE PPPoE Bypass & Restore RADIUS Auth — ${sub.fullName}`);
      lines.push(`no username ${sub.username}`);
      lines.push(`clear pppoe session username ${sub.username}`);
    }
  } else {
    if (enableBypass) {
      lines.push(`# ENABLE PPPoE Bypass — ${sub.fullName} (${note})`);
      lines.push(`set access profile ISP-BYPASS client ${sub.username} chap-secret "${escapeCliDoubleQuote(sub.password)}"`);
      if (sub.ipAssignment) {
        lines.push(`set access profile ISP-BYPASS client ${sub.username} ip-address ${sub.ipAssignment}`);
      }
      lines.push(`commit`);
      lines.push(`clear network-access aaa subscriber username ${sub.username}`);
    } else {
      lines.push(`# DISABLE PPPoE Bypass & Restore Normal Auth — ${sub.fullName}`);
      lines.push(`delete access profile ISP-BYPASS client ${sub.username}`);
      lines.push(`commit`);
      lines.push(`clear network-access aaa subscriber username ${sub.username}`);
    }
  }

  return lines.join('\n');
}

export function buildAllBypassUsersScript(
  subscribers: SubscriberRecord[],
  plans: ServicePlan[],
  target: ExportScriptTarget,
  nasIp = '<NAS_IP>'
): string {
  const planMap = new Map(plans.map((p) => [p.id, p]));
  const bypassed = subscribers.filter((s) => Boolean(s.pppoeBypass));
  const comment = target === 'freeradius' ? '--' : target === 'cisco' ? '!' : '#';

  if (bypassed.length === 0) {
    return [
      `${comment} OptiRoute ISP — All PPPoE Bypass Users (${target.toUpperCase()})`,
      `${comment} No subscribers currently have PPPoE bypass enabled.`,
      `${comment} Click "Bypass" on any subscriber row or enable bypass in the PPPoE Bypass tab.`,
    ].join('\n');
  }

  const sections: string[] = [
    `${comment} OptiRoute ISP — All Active PPPoE Bypass Users (${bypassed.length}) [${target.toUpperCase()}]`,
    `${comment} Generated for emergency login bypass + immediate session reconnect`,
    '',
  ];

  for (const s of bypassed) {
    sections.push(
      buildPppoeBypassScript(s, planMap.get(s.planId), true, target, s.pppoeBypassReason || '', nasIp)
    );
    sections.push('');
  }

  return sections.join('\n').trimEnd();
}

export function buildAllKickUsersScript(
  subscribers: SubscriberRecord[],
  target: ExportScriptTarget,
  nasIp = '<NAS_IP>'
): string {
  const comment = target === 'freeradius' ? '--' : target === 'cisco' ? '!' : '#';
  if (subscribers.length === 0) {
    return `${comment} No subscribers selected to kick.`;
  }
  const lines: string[] = [
    `${comment} OptiRoute ISP — Kick / Disconnect PPPoE Sessions (${subscribers.length}) [${target.toUpperCase()}]`,
    '',
  ];
  for (const s of subscribers) {
    lines.push(buildPppoeKickScript(s, target, nasIp));
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
