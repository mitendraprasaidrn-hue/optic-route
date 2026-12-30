export type SubscriberAccessType = 'PPPoE' | 'DHCP' | 'Static';

export type SubscriberLogEventType =
  | 'SESSION_START'
  | 'SESSION_STOP'
  | 'DHCP_LEASE'
  | 'STATIC_BIND'
  | 'NAT_TRANSLATE'
  | 'DNS_QUERY'
  | 'APP_USAGE'
  | 'AUTH_FAIL'
  | 'QUOTA_ALERT';

export type SubscriberLogSeverity = 'INFO' | 'NOTICE' | 'WARN' | 'ALERT';

export interface SubscriberLogEntry {
  id: string;
  timestamp: string; // ISO string
  accessType: SubscriberAccessType;
  eventType: SubscriberLogEventType;
  severity: SubscriberLogSeverity;
  username: string;
  mac: string;
  ontSerial: string;
  nasRouter: string;
  vlan: number;
  interfaceName: string;
  privateIp: string;
  publicIp: string;
  srcPort: number;
  dstIp: string;
  dstPort: number;
  protocol: string;
  domain: string;
  serviceCategory: string;
  bytesUp: number;
  bytesDown: number;
  sessionId: string;
  message: string;
  source: 'live' | 'sample';
}

export interface ParsedGraylogQuery {
  terms: string[];
  filters: Record<string, string[]>;
}

export function parseGraylogQuery(raw: string): ParsedGraylogQuery {
  const filters: Record<string, string[]> = {};
  const terms: string[] = [];
  const regex = /([a-zA-Z_]+):"([^"]+)"|([a-zA-Z_]+):(\S+)|"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const key = (match[1] || match[3] || '').toLowerCase();
    const val = (match[2] || match[4] || '').toLowerCase();
    if (key && val) {
      if (!filters[key]) filters[key] = [];
      filters[key].push(val);
    } else {
      const term = (match[5] || match[6] || '').toLowerCase().trim();
      if (term && term !== 'and') terms.push(term);
    }
  }
  return { terms, filters };
}

export function matchesGraylogQuery(entry: SubscriberLogEntry, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const { terms, filters } = parseGraylogQuery(q);

  for (const [key, values] of Object.entries(filters)) {
    const matchedAny = values.some((v) => {
      switch (key) {
        case 'type':
        case 'access':
        case 'mode':
          return entry.accessType.toLowerCase().includes(v);
        case 'event':
        case 'action':
          return entry.eventType.toLowerCase().includes(v);
        case 'level':
        case 'severity':
          return entry.severity.toLowerCase().includes(v);
        case 'user':
        case 'username':
          return entry.username.toLowerCase().includes(v);
        case 'mac':
          return entry.mac.toLowerCase().includes(v);
        case 'ont':
        case 'sn':
          return entry.ontSerial.toLowerCase().includes(v);
        case 'nas':
        case 'router':
          return entry.nasRouter.toLowerCase().includes(v);
        case 'vlan':
          return String(entry.vlan) === v;
        case 'ip':
        case 'src':
        case 'private_ip':
          return entry.privateIp.toLowerCase().includes(v) || entry.publicIp.toLowerCase().includes(v);
        case 'pub':
        case 'public_ip':
        case 'nat':
          return entry.publicIp.toLowerCase().includes(v);
        case 'dst':
        case 'dst_ip':
          return entry.dstIp.toLowerCase().includes(v);
        case 'port':
        case 'dst_port':
          return String(entry.dstPort) === v || String(entry.srcPort) === v;
        case 'src_port':
          return String(entry.srcPort) === v;
        case 'proto':
        case 'protocol':
          return entry.protocol.toLowerCase().includes(v);
        case 'domain':
        case 'host':
        case 'site':
          return entry.domain.toLowerCase().includes(v);
        case 'service':
        case 'app':
        case 'category':
          return entry.serviceCategory.toLowerCase().includes(v);
        case 'source':
          return entry.source.toLowerCase() === v;
        case 'session':
          return entry.sessionId.toLowerCase().includes(v);
        default:
          return `${entry.username} ${entry.message} ${entry.domain}`.toLowerCase().includes(v);
      }
    });
    if (!matchedAny) return false;
  }

  if (terms.length > 0) {
    const haystack = [
      entry.accessType,
      entry.eventType,
      entry.severity,
      entry.username,
      entry.mac,
      entry.ontSerial,
      entry.nasRouter,
      `vlan${entry.vlan}`,
      entry.interfaceName,
      entry.privateIp,
      entry.publicIp,
      String(entry.srcPort),
      entry.dstIp,
      String(entry.dstPort),
      entry.protocol,
      entry.domain,
      entry.serviceCategory,
      entry.sessionId,
      entry.message,
    ]
      .join(' ')
      .toLowerCase();
    for (const t of terms) {
      if (!haystack.includes(t)) return false;
    }
  }
  return true;
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRawSyslogLine(entry: SubscriberLogEntry): string {
  return [
    entry.timestamp,
    entry.nasRouter,
    `optiroute-aaa[${entry.vlan}]`,
    entry.severity,
    `type=${entry.accessType}`,
    `event=${entry.eventType}`,
    `user=${entry.username}`,
    `mac=${entry.mac}`,
    `src=${entry.privateIp}:${entry.srcPort}`,
    `nat=${entry.publicIp}:${entry.srcPort}`,
    `dst=${entry.dstIp}:${entry.dstPort}`,
    `proto=${entry.protocol}`,
    entry.domain ? `domain=${entry.domain}` : '',
    `app="${entry.serviceCategory}"`,
    `up=${entry.bytesUp}`,
    `down=${entry.bytesDown}`,
    `sid=${entry.sessionId}`,
  ]
    .filter(Boolean)
    .join(' ');
}
