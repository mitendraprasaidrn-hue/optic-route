export type PortalId =
  | 'admin'
  | 'client'
  | 'billing'
  | 'noc'
  | 'field'
  | 'reseller'
  | 'tr069'
  | 'iptv'
  | 'cctv'
  | 'hr';

export type PortalThemeMode = 'light' | 'dark';
export type PortalCardStyle = 'minimal' | 'centered-card' | 'split';

export interface PortalLoginConfig {
  portalId: PortalId;
  enabled: boolean;
  brandName: string;
  tagline: string;
  heading: string;
  subtitle: string;
  buttonLabel: string;
  supportText: string;
  footerNote: string;
  logoUrl: string;
  bgImageUrl: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  themeMode: PortalThemeMode;
  cardStyle: PortalCardStyle;
  showGoogleAuth: boolean;
  showPasswordAuth: boolean;
  showPortalLinks: boolean;
  updatedAt?: string;
  updatedByUid?: string;
}

export interface PortalDefinition {
  id: PortalId;
  slug: PortalId;
  name: string;
  nameNe: string;
  shortLabel: string;
  description: string;
  audience: 'staff' | 'client';
  suggestedRole: string;
  iconKey:
    | 'shield'
    | 'wifi'
    | 'users'
    | 'activity'
    | 'wrench'
    | 'building'
    | 'sliders'
    | 'tv'
    | 'video'
    | 'usercheck';
  defaultTab: string;
  allowedTabs: string[];
  aliases: string[];
  defaultLoginConfig: PortalLoginConfig;
}

export const PORTAL_VALIDATION_LIMITS = {
  brandNameMax: 60,
  taglineMax: 60,
  headingMax: 80,
  subtitleMax: 220,
  buttonLabelMax: 50,
  supportTextMax: 120,
  footerNoteMax: 220,
  urlMax: 400,
  hexPattern: '^#[0-9a-fA-F]{6}$',
  httpsUrlPattern: '^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?(/.*)?$',
} as const;

export const HEX_COLOR_RE = new RegExp(PORTAL_VALIDATION_LIMITS.hexPattern);

export const PORTAL_IDS: PortalId[] = [
  'admin',
  'client',
  'billing',
  'noc',
  'field',
  'reseller',
  'tr069',
  'iptv',
  'cctv',
  'hr',
];

export const PORTAL_THEME_PRESETS: Array<{
  id: string;
  label: string;
  themeMode: PortalThemeMode;
  surfaceColor: string;
  primaryColor: string;
  accentColor: string;
}> = [
  {
    id: 'editorial-amber',
    label: 'Warm Amber',
    themeMode: 'light',
    surfaceColor: '#f3f5f1',
    primaryColor: '#e5ab4b',
    accentColor: '#2a6254',
  },
  {
    id: 'emerald-desk',
    label: 'Emerald Desk',
    themeMode: 'light',
    surfaceColor: '#f0f7f4',
    primaryColor: '#0f766e',
    accentColor: '#0d9488',
  },
  {
    id: 'cobalt-tech',
    label: 'Field Blue',
    themeMode: 'light',
    surfaceColor: '#f1f5f9',
    primaryColor: '#2563eb',
    accentColor: '#0284c7',
  },
  {
    id: 'royal-indigo',
    label: 'Royal Indigo',
    themeMode: 'light',
    surfaceColor: '#f5f3ff',
    primaryColor: '#4f46e5',
    accentColor: '#6366f1',
  },
  {
    id: 'midnight-noc',
    label: 'Midnight NOC',
    themeMode: 'dark',
    surfaceColor: '#0b1220',
    primaryColor: '#dc2626',
    accentColor: '#38bdf8',
  },
  {
    id: 'broadcast-gold',
    label: 'Broadcast Gold',
    themeMode: 'dark',
    surfaceColor: '#111827',
    primaryColor: '#f59e0b',
    accentColor: '#fbbf24',
  },
];

export const PORTAL_DEFINITIONS: PortalDefinition[] = [
  {
    id: 'admin',
    slug: 'admin',
    name: 'Main Admin Console',
    nameNe: 'मुख्य एडमिन कन्सोल',
    shortLabel: 'Admin',
    description: 'Full executive dashboard, RBAC security, all modules, and portal branding control.',
    audience: 'staff',
    suggestedRole: 'Super Admin',
    iconKey: 'shield',
    defaultTab: 'dashboard',
    allowedTabs: [],
    aliases: ['admin', 'main', 'console'],
    defaultLoginConfig: {
      portalId: 'admin',
      enabled: true,
      brandName: 'OptiRoute Console',
      tagline: 'Welcome back · Main Admin',
      heading: 'Sign in to OptiRoute',
      subtitle: 'Manage every ISP field, portal URL, user role, and network device from one connected console.',
      buttonLabel: 'Sign in',
      supportText: 'Owner: Mitendra Prasai · 24/7 Core NOC',
      footerNote: '',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#e5ab4b',
      accentColor: '#2a6254',
      surfaceColor: '#f3f5f1',
      themeMode: 'light',
      cardStyle: 'minimal',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'client',
    slug: 'client',
    name: 'Client PPPoE & Mobile App',
    nameNe: 'ग्राहक पोर्टल र मोबाइल एप',
    shortLabel: 'Client App',
    description: 'Subscriber self-care app for live usage, ONU optical power, TR-069, NPR invoices, and Wi-Fi.',
    audience: 'client',
    suggestedRole: 'Subscribers (PPPoE)',
    iconKey: 'wifi',
    defaultTab: 'client-portal',
    allowedTabs: ['client-portal'],
    aliases: ['client', 'customer', 'subscriber', 'selfcare', 'app'],
    defaultLoginConfig: {
      portalId: 'client',
      enabled: true,
      brandName: 'OptiRoute Fiber',
      tagline: 'Customer Self-Care Portal',
      heading: 'Sign in with PPPoE',
      subtitle: 'Check your live data usage, ONU fiber signal, TR-069 router status, NPR invoices, and Wi-Fi settings.',
      buttonLabel: 'Sign in to Client Portal',
      supportText: 'Customer Care: 24/7 Fiber Helpdesk',
      footerNote: 'Android र iPhone मा सिधै एप जस्तै इन्स्टल गर्न तलको Install बटन थिच्नुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#e5ab4b',
      accentColor: '#b46d1f',
      surfaceColor: '#f3f5f1',
      themeMode: 'light',
      cardStyle: 'centered-card',
      showGoogleAuth: false,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'billing',
    slug: 'billing',
    name: 'Billing & Subscribers Desk',
    nameNe: 'बिलिङ र ग्राहक सेवा डेस्क',
    shortLabel: 'Billing',
    description: 'Subscribers directory, AD/BS invoices, eSewa/Khalti/Fonepay payments, plans, and notifications.',
    audience: 'staff',
    suggestedRole: 'Accounts / Billing',
    iconKey: 'users',
    defaultTab: 'subscribers',
    allowedTabs: [
      'subscribers',
      'client-portal',
      'notifications',
      'tickets',
      'resellers',
      'dashboard',
      'help-center',
    ],
    aliases: ['billing', 'accounts', 'invoices', 'payments', 'subscribers'],
    defaultLoginConfig: {
      portalId: 'billing',
      enabled: true,
      brandName: 'OptiRoute Billing',
      tagline: 'Accounts & Revenue Desk',
      heading: 'Billing & Subscriber Sign In',
      subtitle: 'Manage customer renewals, AD/BS VAT invoices, online payments, packages, and payment alerts.',
      buttonLabel: 'Open Billing Desk',
      supportText: 'Billing Dept · Nepal FY Ready',
      footerNote: 'eSewa, Khalti, Fonepay र TSC/VAT बिलिङ एकै ठाउँबाट व्यवस्थापन गर्नुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#0f766e',
      accentColor: '#0d9488',
      surfaceColor: '#f0f7f4',
      themeMode: 'light',
      cardStyle: 'split',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'noc',
    slug: 'noc',
    name: 'NOC & Core Network',
    nameNe: 'एनओसी र कोर नेटवर्क',
    shortLabel: 'NOC',
    description: 'Command center, OLT/ONT, switches, BNG, NAT/CGNAT, MikroTik split, firewall, IPAM, and CLI.',
    audience: 'staff',
    suggestedRole: 'Network Engineer',
    iconKey: 'activity',
    defaultTab: 'noc',
    allowedTabs: [
      'noc',
      'monitoring',
      'network-pipeline',
      'ipam',
      'pppoe-nas',
      'simple',
      'overview',
      'bng',
      'nat',
      'mikrotik-split',
      'firewall',
      'vlans',
      'onts',
      'profiles',
      'ports',
      'cli',
      'tr069-acs',
      'tools',
      'docker-deploy',
      'api-reference',
    ],
    aliases: ['noc', 'network', 'core', 'olt', 'bng', 'mikrotik'],
    defaultLoginConfig: {
      portalId: 'noc',
      enabled: true,
      brandName: 'OptiRoute NOC',
      tagline: 'Core Operations · 24/7',
      heading: 'Network Operations Sign In',
      subtitle: 'Monitor uplinks, configure OLT/ONT, BNG, MikroTik NAS/NAT, firewall policies, and optical health.',
      buttonLabel: 'Enter NOC Console',
      supportText: 'Core Engineering · SSH & SNMP Ready',
      footerNote: 'Huawei, ZTE, BDCOM, Nokia, Juniper, Cisco र MikroTik सबै ब्राण्ड सपोर्ट।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#dc2626',
      accentColor: '#38bdf8',
      surfaceColor: '#0b1220',
      themeMode: 'dark',
      cardStyle: 'split',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'field',
    slug: 'field',
    name: 'Field Tech & Fault Tickets',
    nameNe: 'फिल्ड टेक्निसियन र टिकट',
    shortLabel: 'Field Tech',
    description: 'Fault tickets, optical power calculators, fiber link checks, CPE inventory, and team chat.',
    audience: 'staff',
    suggestedRole: 'Field Technician',
    iconKey: 'wrench',
    defaultTab: 'tickets',
    allowedTabs: [
      'tickets',
      'monitoring',
      'tools',
      'inventory',
      'onts',
      'tr069-acs',
      'employee-chat',
      'help-center',
    ],
    aliases: ['field', 'tech', 'technician', 'tickets', 'support'],
    defaultLoginConfig: {
      portalId: 'field',
      enabled: true,
      brandName: 'OptiRoute Field',
      tagline: 'FTTH Dispatch & Support',
      heading: 'Field Technician Portal',
      subtitle: 'Resolve fiber cuts, verify ONU signal levels, update CPE hardware inventory, and close fault tickets.',
      buttonLabel: 'Start Field Shift',
      supportText: 'FTTH Dispatch · Mobile Friendly',
      footerNote: 'फिल्डबाट सिधै टिकट अपडेट, अप्टिकल पावर चेक र राउटर रीबुट गर्नुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#2563eb',
      accentColor: '#0284c7',
      surfaceColor: '#f1f5f9',
      themeMode: 'light',
      cardStyle: 'centered-card',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'reseller',
    slug: 'reseller',
    name: 'Branch & Reseller RADIUS',
    nameNe: 'शाखा र रिसेलर पोर्टल',
    shortLabel: 'Reseller',
    description: 'Sub-branch accounts, wallet ledger, FreeRADIUS users, NAS settings, and local subscribers.',
    audience: 'staff',
    suggestedRole: 'Branch / Reseller',
    iconKey: 'building',
    defaultTab: 'resellers',
    allowedTabs: [
      'resellers',
      'pppoe-nas',
      'subscribers',
      'tickets',
      'notifications',
      'employee-chat',
      'inventory',
    ],
    aliases: ['reseller', 'branch', 'partner', 'radius', 'nas'],
    defaultLoginConfig: {
      portalId: 'reseller',
      enabled: true,
      brandName: 'OptiRoute Partner',
      tagline: 'Branch & Reseller Hub',
      heading: 'Branch & Reseller Sign In',
      subtitle: 'Manage sub-branch wallets, PPPoE NAS entries, FreeRADIUS accounts, and local customer renewals.',
      buttonLabel: 'Access Partner Portal',
      supportText: 'Partner Desk · Multi-Brand RADIUS',
      footerNote: 'तपाईंको शाखाको ब्यालेन्स, ग्राहक र RADIUS प्रयोगकर्ता सुरक्षित रूपमा हेर्नुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#4f46e5',
      accentColor: '#6366f1',
      surfaceColor: '#f5f3ff',
      themeMode: 'light',
      cardStyle: 'split',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'tr069',
    slug: 'tr069',
    name: 'TR-069 / ACS Remote Desk',
    nameNe: 'टीआर-०६९ र राउटर एसीएस',
    shortLabel: 'TR-069 ACS',
    description: 'Remote ONT/CPE provisioning, Wi-Fi pushes, optical telemetry, and GenieACS actions.',
    audience: 'staff',
    suggestedRole: 'Support / ACS Desk',
    iconKey: 'sliders',
    defaultTab: 'tr069-acs',
    allowedTabs: [
      'tr069-acs',
      'onts',
      'monitoring',
      'tools',
      'tickets',
      'client-portal',
    ],
    aliases: ['tr069', 'acs', 'genieacs', 'cpe', 'onu'],
    defaultLoginConfig: {
      portalId: 'tr069',
      enabled: true,
      brandName: 'OptiRoute ACS',
      tagline: 'TR-069 Remote Device Cloud',
      heading: 'TR-069 / ACS Sign In',
      subtitle: 'Inspect customer routers, check optical Rx/Tx levels, push Wi-Fi presets, and reboot ONTs remotely.',
      buttonLabel: 'Open ACS Desk',
      supportText: 'CWMP / GenieACS Connected',
      footerNote: 'ग्राहकको घरमा नगई रिमोटबाट Wi-Fi र ONT कन्फिगरेसन व्यवस्थापन।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#0e7490',
      accentColor: '#0891b2',
      surfaceColor: '#ecfeff',
      themeMode: 'light',
      cardStyle: 'centered-card',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'iptv',
    slug: 'iptv',
    name: 'IPTV & Media Platform',
    nameNe: 'आइपीटीभी र मिडिया प्लेटफर्म',
    shortLabel: 'IPTV',
    description: 'Live channels, bouquet packages, set-top boxes, multicast VLANs, and data pipeline.',
    audience: 'staff',
    suggestedRole: 'Media Operator',
    iconKey: 'tv',
    defaultTab: 'iptv',
    allowedTabs: [
      'iptv',
      'network-pipeline',
      'vlans',
      'monitoring',
      'subscribers',
      'tickets',
    ],
    aliases: ['iptv', 'tv', 'media', 'ott'],
    defaultLoginConfig: {
      portalId: 'iptv',
      enabled: true,
      brandName: 'OptiRoute IPTV',
      tagline: 'Broadcast & OTT Control',
      heading: 'IPTV Operations Sign In',
      subtitle: 'Configure channel bouquets, multicast streams, MediaMTX gateways, and subscriber TV packages.',
      buttonLabel: 'Open IPTV Studio',
      supportText: 'Headend & Multicast Monitoring',
      footerNote: 'लाइभ च्यानल, प्याकेज र सेट-टप बक्स एकै ड्यासबोर्डबाट चलाउनुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#f59e0b',
      accentColor: '#fbbf24',
      surfaceColor: '#111827',
      themeMode: 'dark',
      cardStyle: 'split',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'cctv',
    slug: 'cctv',
    name: 'CCTV, FTP & PBX Security',
    nameNe: 'सीसीटीभी, एफटीपी र फोन',
    shortLabel: 'CCTV & PBX',
    description: 'All-brand CCTV watch live, FTP/SFTP recording storage, IP Phone branch PBX, and live alerts.',
    audience: 'staff',
    suggestedRole: 'Security / Branch Ops',
    iconKey: 'video',
    defaultTab: 'cctv-ftp',
    allowedTabs: [
      'cctv-ftp',
      'ip-phone-branch',
      'employee-chat',
      'monitoring',
      'tickets',
    ],
    aliases: ['cctv', 'ftp', 'security', 'pbx', 'camera', 'cameras'],
    defaultLoginConfig: {
      portalId: 'cctv',
      enabled: true,
      brandName: 'OptiRoute Guard',
      tagline: 'CCTV · FTP · Branch PBX',
      heading: 'Security & Surveillance Login',
      subtitle: 'Monitor branch cameras live, manage FTP/SFTP recording archives, and oversee IP Phone extensions.',
      buttonLabel: 'Open Security Hub',
      supportText: 'Hikvision, Dahua, Uniview, Axis & ONVIF',
      footerNote: 'सबै शाखाको सीसीटीभी लाइभ दृश्य र रेकर्डिङ सुरक्षित रूपमा हेर्नुहोस्।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#dc2626',
      accentColor: '#f87171',
      surfaceColor: '#0f172a',
      themeMode: 'dark',
      cardStyle: 'centered-card',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
  {
    id: 'hr',
    slug: 'hr',
    name: 'HR, Payroll & Team Chat',
    nameNe: 'कर्मचारी, तलब र च्याट',
    shortLabel: 'HR & Chat',
    description: 'Staff records, Nepal SSF/CIT/TDS payroll, branch chat, IP Phone directory, and announcements.',
    audience: 'staff',
    suggestedRole: 'HR / Branch Manager',
    iconKey: 'usercheck',
    defaultTab: 'employees',
    allowedTabs: [
      'employees',
      'employee-chat',
      'ip-phone-branch',
      'notifications',
      'help-center',
    ],
    aliases: ['hr', 'payroll', 'staff', 'employees', 'chat'],
    defaultLoginConfig: {
      portalId: 'hr',
      enabled: true,
      brandName: 'OptiRoute People',
      tagline: 'HR · Payroll · Team Comms',
      heading: 'Staff & HR Portal Sign In',
      subtitle: 'Manage employee profiles, Nepal payroll slips, branch announcements, and real-time team chat.',
      buttonLabel: 'Enter HR Portal',
      supportText: 'HR & Administration Desk',
      footerNote: 'कर्मचारी हाजिरी, तलब र शाखा च्याट एकै सुरक्षित पोर्टलमा उपलब्ध छ।',
      logoUrl: '',
      bgImageUrl: '',
      primaryColor: '#1f2937',
      accentColor: '#b45309',
      surfaceColor: '#fafaf9',
      themeMode: 'light',
      cardStyle: 'minimal',
      showGoogleAuth: true,
      showPasswordAuth: true,
      showPortalLinks: true,
    },
  },
];

export const PORTAL_MAP: Record<PortalId, PortalDefinition> = PORTAL_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<PortalId, PortalDefinition>
);

export function getDefaultPortalConfigs(): Record<PortalId, PortalLoginConfig> {
  return PORTAL_DEFINITIONS.reduce(
    (acc, def) => {
      acc[def.id] = { ...def.defaultLoginConfig };
      return acc;
    },
    {} as Record<PortalId, PortalLoginConfig>
  );
}

export function isPortalId(value: string): value is PortalId {
  return PORTAL_IDS.includes(value as PortalId);
}

export function findPortalBySlug(slug: string | null | undefined): PortalId | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!normalized) return null;
  for (const def of PORTAL_DEFINITIONS) {
    if (def.slug === normalized || def.aliases.includes(normalized)) {
      return def.id;
    }
  }
  return null;
}

export type ResolvedRoute =
  | { mode: 'hub' }
  | { mode: 'portal'; portalId: PortalId }
  | { mode: 'default' };

export function resolvePortalFromLocation(): ResolvedRoute {
  try {
    const params = new URLSearchParams(window.location.search);
    const qPortal = params.get('portal')?.trim().toLowerCase();
    if (qPortal) {
      if (qPortal === 'hub' || qPortal === 'portals' || qPortal === 'directory') {
        return { mode: 'hub' };
      }
      const matched = findPortalBySlug(qPortal);
      if (matched) return { mode: 'portal', portalId: matched };
    }

    const cleanPath = window.location.pathname
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    if (cleanPath && cleanPath !== 'index.html') {
      if (cleanPath === 'hub' || cleanPath === 'portals' || cleanPath === 'directory') {
        return { mode: 'hub' };
      }
      const firstSegment = cleanPath.split('/')[0];
      const matched = findPortalBySlug(firstSegment);
      if (matched) return { mode: 'portal', portalId: matched };
    }
  } catch {
    // Ignore malformed location URLs
  }
  return { mode: 'default' };
}

export function buildPortalUrl(target: PortalId | 'hub'): string {
  try {
    const base = `${window.location.origin}/`;
    if (target === 'admin') {
      return `${base}?portal=admin`;
    }
    return `${base}?portal=${encodeURIComponent(target)}`;
  } catch {
    return `?portal=${encodeURIComponent(target)}`;
  }
}

export function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  }
  return fallback;
}

export function isSafeImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (trimmed.length > PORTAL_VALIDATION_LIMITS.urlMax) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return /^[a-zA-Z0-9.-]+$/.test(parsed.hostname);
  } catch {
    return false;
  }
}

function clampStr(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

export function sanitizePortalConfig(
  input: Partial<PortalLoginConfig> | null | undefined,
  portalId: PortalId
): PortalLoginConfig {
  const fallback = PORTAL_MAP[portalId].defaultLoginConfig;
  if (!input || typeof input !== 'object') return { ...fallback };

  const rawLogo = typeof input.logoUrl === 'string' ? input.logoUrl.trim() : '';
  const rawBg = typeof input.bgImageUrl === 'string' ? input.bgImageUrl.trim() : '';

  const themeMode: PortalThemeMode =
    input.themeMode === 'dark' || input.themeMode === 'light'
      ? input.themeMode
      : fallback.themeMode;

  const cardStyle: PortalCardStyle =
    input.cardStyle === 'minimal' ||
    input.cardStyle === 'centered-card' ||
    input.cardStyle === 'split'
      ? input.cardStyle
      : fallback.cardStyle;

  return {
    portalId,
    enabled: typeof input.enabled === 'boolean' ? input.enabled : fallback.enabled,
    brandName:
      clampStr(input.brandName, PORTAL_VALIDATION_LIMITS.brandNameMax, fallback.brandName) ||
      fallback.brandName,
    tagline: clampStr(input.tagline, PORTAL_VALIDATION_LIMITS.taglineMax, fallback.tagline),
    heading:
      clampStr(input.heading, PORTAL_VALIDATION_LIMITS.headingMax, fallback.heading) ||
      fallback.heading,
    subtitle: clampStr(input.subtitle, PORTAL_VALIDATION_LIMITS.subtitleMax, fallback.subtitle),
    buttonLabel:
      clampStr(
        input.buttonLabel,
        PORTAL_VALIDATION_LIMITS.buttonLabelMax,
        fallback.buttonLabel
      ) || fallback.buttonLabel,
    supportText: clampStr(
      input.supportText,
      PORTAL_VALIDATION_LIMITS.supportTextMax,
      fallback.supportText
    ),
    footerNote: clampStr(
      input.footerNote,
      PORTAL_VALIDATION_LIMITS.footerNoteMax,
      fallback.footerNote
    ),
    logoUrl: isSafeImageUrl(rawLogo) ? rawLogo : '',
    bgImageUrl: isSafeImageUrl(rawBg) ? rawBg : '',
    primaryColor: sanitizeHexColor(input.primaryColor, fallback.primaryColor),
    accentColor: sanitizeHexColor(input.accentColor, fallback.accentColor),
    surfaceColor: sanitizeHexColor(input.surfaceColor, fallback.surfaceColor),
    themeMode,
    cardStyle,
    showGoogleAuth:
      typeof input.showGoogleAuth === 'boolean'
        ? input.showGoogleAuth
        : fallback.showGoogleAuth,
    showPasswordAuth:
      typeof input.showPasswordAuth === 'boolean'
        ? input.showPasswordAuth
        : fallback.showPasswordAuth,
    showPortalLinks:
      typeof input.showPortalLinks === 'boolean'
        ? input.showPortalLinks
        : fallback.showPortalLinks,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
    updatedByUid: typeof input.updatedByUid === 'string' ? input.updatedByUid : undefined,
  };
}

/** Picks readable dark or light text color for a given 6-digit hex background color. */
export function getReadableTextColor(hex: string): string {
  const clean = HEX_COLOR_RE.test(hex) ? hex.slice(1) : 'e5ab4b';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#1a201c' : '#ffffff';
}
