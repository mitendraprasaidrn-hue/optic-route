import type { RoleId } from '../types/rbac';

export type CrudAction = 'view' | 'add' | 'edit' | 'delete';

export interface CrudPermissions {
  view: boolean;
  add: boolean;
  edit: boolean;
  delete: boolean;
}

export type AccessModuleId =
  | 'dashboard'
  | 'portals'
  | 'noc'
  | 'isp-launch'
  | 'subscribers'
  | 'client-portal'
  | 'resellers'
  | 'devices'
  | 'vlans'
  | 'onts'
  | 'tr069-acs'
  | 'ipam'
  | 'iptv'
  | 'monitoring'
  | 'user-logs'
  | 'tickets'
  | 'inventory'
  | 'cctv-ftp'
  | 'ip-phone-branch'
  | 'employees'
  | 'employee-chat'
  | 'notifications'
  | 'backup'
  | 'admin';

export interface AccessModuleMeta {
  id: AccessModuleId;
  group: 'Core & Portals' | 'Subscribers & Billing' | 'Network & Access' | 'Field, HR & Comms';
  label: string;
  labelNe: string;
  description: string;
}

export type RoleModuleMatrix = Record<AccessModuleId, CrudPermissions>;
export type AllRolesMatrix = Record<RoleId, RoleModuleMatrix>;

export interface UserAccessOverride {
  userKey: string; // lowercase email or username
  displayName: string;
  role: RoleId;
  modules: Partial<Record<AccessModuleId, Partial<CrudPermissions>>>;
  updatedAt: string;
}

export interface AccessMatrixState {
  roles: AllRolesMatrix;
  userOverrides: Record<string, UserAccessOverride>;
  updatedAt?: string;
}

export const CRUD_ACTIONS: Array<{
  key: CrudAction;
  short: string;
  label: string;
  labelNe: string;
}> = [
  { key: 'view', short: 'V', label: 'View', labelNe: 'हेर्ने' },
  { key: 'add', short: 'A', label: 'Add', labelNe: 'थप्ने' },
  { key: 'edit', short: 'E', label: 'Edit', labelNe: 'सच्याउने' },
  { key: 'delete', short: 'D', label: 'Delete', labelNe: 'मेटाउने' },
];

export const ACCESS_MODULES: AccessModuleMeta[] = [
  // Core & Portals
  {
    id: 'dashboard',
    group: 'Core & Portals',
    label: 'Executive Dashboard',
    labelNe: 'मुख्य ड्यासबोर्ड',
    description: 'KPIs, revenue summaries, and ISP overview charts',
  },
  {
    id: 'portals',
    group: 'Core & Portals',
    label: 'Portals & Login Branding',
    labelNe: 'पोर्टल URL र लगइन डिजाइन',
    description: 'Separate field URLs, custom login colors, logos, and themes',
  },
  {
    id: 'noc',
    group: 'Core & Portals',
    label: 'ISP Command Center',
    labelNe: 'एनओसी कमाण्ड सेन्टर',
    description: 'Live alerts, device health, and fleet operations',
  },
  {
    id: 'isp-launch',
    group: 'Core & Portals',
    label: 'ISP Launch & Capacity',
    labelNe: 'आइएसपी लन्च र क्षमता',
    description: 'Capacity planning, checklists, and launch scripts',
  },

  // Subscribers & Billing
  {
    id: 'subscribers',
    group: 'Subscribers & Billing',
    label: 'Subscribers, Plans & Invoices',
    labelNe: 'ग्राहक, प्याकेज र बिलिङ',
    description: 'Customer records, PPPoE accounts, plans, AD/BS invoices, payments',
  },
  {
    id: 'client-portal',
    group: 'Subscribers & Billing',
    label: 'Client PPPoE / App Portal',
    labelNe: 'ग्राहक एप र पोर्टल',
    description: 'Subscriber self-care view, Wi-Fi preview, and APK kit',
  },
  {
    id: 'resellers',
    group: 'Subscribers & Billing',
    label: 'Branches, Resellers & RADIUS',
    labelNe: 'शाखा, रिसेलर र रेडियस',
    description: 'Sub-branches, wallet ledger, NAS servers, FreeRADIUS users',
  },

  // Network & Access
  {
    id: 'devices',
    group: 'Network & Access',
    label: 'Network Devices & CLI',
    labelNe: 'ओएलटी, स्विच, बीएनजी र सीएलआई',
    description: 'Connect/remove OLTs, switches, BNGs, save flash, raw CLI',
  },
  {
    id: 'vlans',
    group: 'Network & Access',
    label: 'VLANs, BNG, NAT & Firewall',
    labelNe: 'भील्यान, नेट र फायरवाल',
    description: 'VLAN tagging, BNG profiles, CGNAT, MikroTik split, firewall rules',
  },
  {
    id: 'onts',
    group: 'Network & Access',
    label: 'Customer Modems (ONT/ONU)',
    labelNe: 'ग्राहक मोडेम (ओएनटी)',
    description: 'Register ONTs, push Wi-Fi, reboot, and delete ONUs',
  },
  {
    id: 'tr069-acs',
    group: 'Network & Access',
    label: 'TR-069 / ACS Remote Desk',
    labelNe: 'टीआर-०६९ एसीएस',
    description: 'Remote CPE provisioning, optical health, and GenieACS actions',
  },
  {
    id: 'ipam',
    group: 'Network & Access',
    label: 'IPAM & CGNAT Planner',
    labelNe: 'आइपी र सीजीन्याट प्लानर',
    description: 'Public/private prefixes, IP pools, and allocations',
  },
  {
    id: 'iptv',
    group: 'Network & Access',
    label: 'IPTV ISP Platform',
    labelNe: 'आइपीटीभी प्लेटफर्म',
    description: 'Live channels, bouquets, STBs, and multicast VLANs',
  },
  {
    id: 'monitoring',
    group: 'Network & Access',
    label: 'Link, Ping & Optical Monitor',
    labelNe: 'लिङ्क र अप्टिकल मनिटर',
    description: 'Latency probes, optical signal readings, and diagnostics',
  },
  {
    id: 'user-logs',
    group: 'Network & Access',
    label: 'User Logs & NAT (Graylog)',
    labelNe: 'PPPoE/DHCP/Static लग (Graylog)',
    description: 'Graylog-style subscriber sessions, CGNAT ports, DNS, and usage logs',
  },

  // Field, HR & Comms
  {
    id: 'tickets',
    group: 'Field, HR & Comms',
    label: 'Fault Tickets & Logs',
    labelNe: 'फल्ट टिकट र लग',
    description: 'Create, assign, update, and delete fiber fault tickets',
  },
  {
    id: 'inventory',
    group: 'Field, HR & Comms',
    label: 'Hardware & CPE Inventory',
    labelNe: 'हार्डवेयर र राउटर स्टक',
    description: 'Routers, ONTs, SFPs, fiber drums, and stock allocation',
  },
  {
    id: 'cctv-ftp',
    group: 'Field, HR & Comms',
    label: 'CCTV, FTP & Watch Live',
    labelNe: 'सीसीटीभी र एफटीपी',
    description: 'Cameras, live HLS streams, and FTP/SFTP archive config',
  },
  {
    id: 'ip-phone-branch',
    group: 'Field, HR & Comms',
    label: 'IP Phone & Branch PBX',
    labelNe: 'आइपी फोन र पीबीएक्स',
    description: 'SIP extensions, intercom, and branch routing',
  },
  {
    id: 'employees',
    group: 'Field, HR & Comms',
    label: 'Employees & Nepal Payroll',
    labelNe: 'कर्मचारी र तलब',
    description: 'Staff records, SSF/CIT/TDS slips, and attendance',
  },
  {
    id: 'employee-chat',
    group: 'Field, HR & Comms',
    label: 'Employee & Branch Chat',
    labelNe: 'कर्मचारी र शाखा च्याट',
    description: 'Real-time team messaging across branches',
  },
  {
    id: 'notifications',
    group: 'Field, HR & Comms',
    label: 'SMS, WhatsApp & Email',
    labelNe: 'एसएमएस, ह्वाट्सएप र इमेल',
    description: 'Templates, bulk alerts, and delivery logs',
  },
  {
    id: 'backup',
    group: 'Field, HR & Comms',
    label: 'Drive Backup & Sync',
    labelNe: 'ब्याकअप र सिंक',
    description: 'Export, upload, restore, and remove system backups',
  },
  {
    id: 'admin',
    group: 'Field, HR & Comms',
    label: 'Admin Panel & Privileges',
    labelNe: 'एडमिन र अधिकार व्यवस्थापन',
    description: 'Operators, role matrices, 2FA, and audit log',
  },
];

export const ACCESS_MODULE_IDS: AccessModuleId[] = ACCESS_MODULES.map((m) => m.id);

export const ACCESS_MODULE_GROUPS: Array<AccessModuleMeta['group']> = [
  'Core & Portals',
  'Subscribers & Billing',
  'Network & Access',
  'Field, HR & Comms',
];

export const TAB_TO_ACCESS_MODULE: Record<string, AccessModuleId> = {
  dashboard: 'dashboard',
  portals: 'portals',
  noc: 'noc',
  'isp-launch': 'isp-launch',
  subscribers: 'subscribers',
  'client-portal': 'client-portal',
  resellers: 'resellers',
  'pppoe-nas': 'resellers',
  'tr069-acs': 'tr069-acs',
  'network-pipeline': 'noc',
  iptv: 'iptv',
  'ip-phone-branch': 'ip-phone-branch',
  ipam: 'ipam',
  monitoring: 'monitoring',
  'user-logs': 'user-logs',
  'cctv-ftp': 'cctv-ftp',
  tools: 'monitoring',
  tickets: 'tickets',
  inventory: 'inventory',
  employees: 'employees',
  'employee-chat': 'employee-chat',
  notifications: 'notifications',
  'voice-ai': 'noc',
  'api-reference': 'devices',
  'docker-deploy': 'devices',
  'help-center': 'dashboard',
  'blueprint-pdf': 'dashboard',
  'install-video': 'dashboard',
  backup: 'backup',
  simple: 'devices',
  overview: 'devices',
  bng: 'vlans',
  nat: 'vlans',
  'mikrotik-split': 'vlans',
  firewall: 'vlans',
  vlans: 'vlans',
  onts: 'onts',
  profiles: 'vlans',
  ports: 'devices',
  admin: 'admin',
  manual: 'dashboard',
  cli: 'devices',
};

export function crud(view: boolean, add: boolean, edit: boolean, del: boolean): CrudPermissions {
  return { view, add, edit, delete: del };
}

export function buildUniformMatrix(p: CrudPermissions): RoleModuleMatrix {
  const out = {} as RoleModuleMatrix;
  for (const id of ACCESS_MODULE_IDS) {
    out[id] = { ...p };
  }
  return out;
}

export function getDefaultRoleMatrix(): AllRolesMatrix {
  const superAdmin = buildUniformMatrix(crud(true, true, true, true));

  const networkEngineer = buildUniformMatrix(crud(true, true, true, false));
  networkEngineer.portals = crud(true, false, false, false);
  networkEngineer.admin = crud(false, false, false, false);
  networkEngineer.employees = crud(false, false, false, false);
  networkEngineer.subscribers = crud(true, false, true, false);
  networkEngineer.vlans = crud(true, true, true, true);
  networkEngineer.onts = crud(true, true, true, true);
  networkEngineer.devices = crud(true, true, true, false);
  networkEngineer.ipam = crud(true, true, true, true);
  networkEngineer.tickets = crud(true, true, true, false);
  networkEngineer.backup = crud(true, true, false, false);

  const fieldTechnician = buildUniformMatrix(crud(false, false, false, false));
  fieldTechnician.dashboard = crud(true, false, false, false);
  fieldTechnician.noc = crud(true, false, false, false);
  fieldTechnician.onts = crud(true, true, true, false);
  fieldTechnician['tr069-acs'] = crud(true, false, true, false);
  fieldTechnician.monitoring = crud(true, false, false, false);
  fieldTechnician['user-logs'] = crud(false, false, false, false);
  fieldTechnician.tickets = crud(true, true, true, false);
  fieldTechnician.inventory = crud(true, false, true, false);
  fieldTechnician['employee-chat'] = crud(true, true, false, false);
  fieldTechnician['client-portal'] = crud(true, false, false, false);

  const viewer = buildUniformMatrix(crud(true, false, false, false));
  viewer.admin = crud(false, false, false, false);
  viewer.portals = crud(false, false, false, false);
  viewer.employees = crud(false, false, false, false);
  viewer.backup = crud(false, false, false, false);

  return {
    super_admin: superAdmin,
    network_engineer: networkEngineer,
    field_technician: fieldTechnician,
    viewer,
  };
}

export const ROLE_MATRIX_PRESETS: Array<{
  id: string;
  label: string;
  build: () => RoleModuleMatrix;
}> = [
  {
    id: 'full',
    label: 'Full Access (V/A/E/D)',
    build: () => buildUniformMatrix(crud(true, true, true, true)),
  },
  {
    id: 'no-delete',
    label: 'Operator (No Delete)',
    build: () => buildUniformMatrix(crud(true, true, true, false)),
  },
  {
    id: 'view-only',
    label: 'View Only (Read-Only)',
    build: () => buildUniformMatrix(crud(true, false, false, false)),
  },
  {
    id: 'billing',
    label: 'Billing & Accounts Desk',
    build: () => {
      const m = buildUniformMatrix(crud(false, false, false, false));
      m.dashboard = crud(true, false, false, false);
      m.subscribers = crud(true, true, true, false);
      m['client-portal'] = crud(true, false, true, false);
      m.resellers = crud(true, true, true, false);
      m.notifications = crud(true, true, false, false);
      m.tickets = crud(true, true, false, false);
      m['employee-chat'] = crud(true, true, false, false);
      return m;
    },
  },
  {
    id: 'field-tech',
    label: 'Field Technician',
    build: () => getDefaultRoleMatrix().field_technician,
  },
  {
    id: 'none',
    label: 'Lock All (None)',
    build: () => buildUniformMatrix(crud(false, false, false, false)),
  },
];

export function sanitizeCrudPermissions(
  raw: Partial<CrudPermissions> | undefined,
  fallback: CrudPermissions
): CrudPermissions {
  return {
    view: typeof raw?.view === 'boolean' ? raw.view : fallback.view,
    add: typeof raw?.add === 'boolean' ? raw.add : fallback.add,
    edit: typeof raw?.edit === 'boolean' ? raw.edit : fallback.edit,
    delete: typeof raw?.delete === 'boolean' ? raw.delete : fallback.delete,
  };
}

export function sanitizeRoleMatrix(
  raw: Partial<Record<string, Partial<CrudPermissions>>> | undefined,
  roleId: RoleId
): RoleModuleMatrix {
  const defaults = getDefaultRoleMatrix()[roleId];
  const out = {} as RoleModuleMatrix;
  for (const id of ACCESS_MODULE_IDS) {
    out[id] = sanitizeCrudPermissions(raw?.[id], defaults[id]);
  }
  // Never allow super_admin to lock itself completely out of Admin Panel
  if (roleId === 'super_admin') {
    out.admin.view = true;
    out.admin.edit = true;
  }
  return out;
}

export function normalizeUserKey(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '').slice(0, 120);
}

export function resolveEffectiveModuleAccess(
  roleMatrix: AllRolesMatrix,
  userOverrides: Record<string, UserAccessOverride>,
  roleId: RoleId,
  userKeys: Array<string | null | undefined>,
  moduleId: AccessModuleId
): CrudPermissions {
  const base = roleMatrix[roleId]?.[moduleId] ?? getDefaultRoleMatrix()[roleId][moduleId];
  for (const rawKey of userKeys) {
    const key = normalizeUserKey(rawKey);
    if (!key) continue;
    const override = userOverrides[key];
    if (override?.modules?.[moduleId]) {
      return sanitizeCrudPermissions(override.modules[moduleId], base);
    }
  }
  return base;
}

export function countEnabledActions(matrix: RoleModuleMatrix): number {
  let count = 0;
  for (const id of ACCESS_MODULE_IDS) {
    const p = matrix[id];
    if (!p) continue;
    if (p.view) count += 1;
    if (p.add) count += 1;
    if (p.edit) count += 1;
    if (p.delete) count += 1;
  }
  return count;
}

export const TOTAL_POSSIBLE_ACTIONS = ACCESS_MODULE_IDS.length * 4;
