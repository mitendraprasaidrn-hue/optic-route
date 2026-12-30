import { RoleId } from './rbac';

export type NotificationChannel = 'sms' | 'whatsapp' | 'email';

export type NotificationCategory =
  | 'Fiber Cut / LOS'
  | 'Payment Reminder'
  | 'Account Suspended'
  | 'Account Reactivated'
  | 'Maintenance Window'
  | 'Ticket Update'
  | 'Optical Warning'
  | 'Welcome / PPPoE'
  | 'Reseller Balance'
  | 'Firewall / DDoS';

export interface NotificationTemplate {
  id: string;
  name: string;
  category: NotificationCategory;
  channel: NotificationChannel;
  subject: string;
  body: string;
}

export interface NotificationLogEntry {
  id: string;
  channel: NotificationChannel;
  recipient: string;
  recipientName: string;
  deviceRef: string;
  category: NotificationCategory;
  subject: string;
  body: string;
  status: 'Sent' | 'Opened WhatsApp' | 'Failed';
  provider: string;
  detail: string;
  timestamp: string;
}

export interface GatewayStatus {
  smsConfigured: boolean;
  smsProvider: string;
  whatsappConfigured: boolean;
  whatsappProvider: string;
  geminiConfigured: boolean;
  gmailConnected: boolean;
  driveConnected: boolean;
}

export interface DriveBackupItem {
  id: string;
  name: string;
  modifiedTime: string;
  size: number;
  description?: string;
}

export type IspPrivilegeKey =
  | 'canManageSubscribers'
  | 'canManageIpam'
  | 'canManageTickets'
  | 'canManageFirewall'
  | 'canManageBackups'
  | 'canSendNotifications'
  | 'canUseVoiceAi'
  | 'canManageResellers'
  | 'canViewOpticalOtdr'
  | 'canExportScripts';

export type PrivilegeAction = 'view' | 'add' | 'edit' | 'delete';

export interface ModuleCrudAccess {
  view: boolean;
  add: boolean;
  edit: boolean;
  delete: boolean;
}

export const PRIVILEGE_ACTIONS: { key: PrivilegeAction; short: string; label: string }[] = [
  { key: 'view', short: 'V', label: 'View' },
  { key: 'add', short: 'A', label: 'Add' },
  { key: 'edit', short: 'E', label: 'Edit' },
  { key: 'delete', short: 'D', label: 'Delete' },
];

export type BranchRoleId =
  | 'hq_super_admin'
  | 'noc_engineer'
  | 'branch_manager'
  | 'reseller_admin'
  | 'billing_desk'
  | 'field_technician'
  | 'viewer';

export type RadiusVendorTarget =
  | 'mikrotik-ros'
  | 'freeradius'
  | 'huawei-vrp'
  | 'juniper-junos'
  | 'cisco-ios'
  | 'nokia-sros'
  | 'zte-olt'
  | 'fiberhome-olt'
  | 'bdcom-olt'
  | 'vsol-olt'
  | 'ubiquiti-edgeos';

export interface ResellerBranchRecord {
  id: string;
  code: string;
  name: string;
  kind: 'Branch' | 'Reseller';
  cityZone: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  status: 'Active' | 'Suspended';
  walletBalance: number;
  creditLimit: number;
  commissionPercent: number;
  currency: string;
  maxSubscribers: number;
  activeSubscribers: number;
  vlanRange: string;
  pppoePoolCidr: string;
  radiusServerIp: string;
  radiusAuthPort: number;
  radiusAcctPort: number;
  coaPort: number;
  nasIdentifier: string;
  rateLimitProfile: string;
  allowedDeviceIds: string[];
  allowedPlanIds: string[];
  createdAt: string;
  notes: string;
}

export interface WalletLedgerEntry {
  id: string;
  branchId: string;
  branchName: string;
  type: 'Top-Up' | 'Deduction' | 'Commission';
  amount: number;
  balanceAfter: number;
  reference: string;
  actor: string;
  timestamp: string;
}

export interface UserPrivilegeProfile {
  id: string;
  displayName: string;
  handle: string;
  email: string;
  phone: string;
  branchId: string | 'all';
  baseRole: RoleId;
  branchRole: BranchRoleId;
  status: 'Active' | 'Suspended';
  allowedDeviceIds: string[];
  permissions: Record<IspPrivilegeKey, boolean>;
  moduleCrud?: Partial<Record<IspPrivilegeKey, ModuleCrudAccess>>;
  updatedAt: string;
}

export interface VoiceCommandHistoryItem {
  id: string;
  transcript: string;
  spokenReply: string;
  intent:
    | 'navigate'
    | 'cli_script'
    | 'ticket_draft'
    | 'notification_draft'
    | 'diagnose'
    | 'answer';
  targetTab?: string;
  cliVendor?: string;
  cliCommands?: string[];
  notificationDraft?: {
    channel: NotificationChannel;
    subject: string;
    body: string;
  };
  ticketDraft?: {
    title: string;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: string;
    description: string;
  };
  timestamp: string;
}

export interface RadiusServerConfig {
  name: string;
  primaryIp: string;
  secondaryIp: string;
  authPort: number;
  acctPort: number;
  coaPort: number;
  interimIntervalSec: number;
  timeoutSec: number;
  retries: number;
  simultaneousUseDefault: number;
  sharedSecretPlaceholder: string;
  sqlDatabaseName: string;
  enableCoaDisconnect: boolean;
  updatedAt: string;
}

export interface RadiusNasEntry {
  id: string;
  name: string;
  shortname: string;
  ipAddress: string;
  vendor: RadiusVendorTarget;
  nasType: string;
  branchId: string;
  linkedDeviceId?: string;
  authPort: number;
  acctPort: number;
  coaPort: number;
  apiPort?: number;
  nasUsername?: string;
  nasPassword?: string;
  radiusSecret?: string;
  pppoeEnabled?: boolean;
  pppoeServiceName?: string;
  pppoeInterface?: string;
  pppoePoolCidr?: string;
  pppoeGateway?: string;
  pppoeDns?: string;
  serverMode?: 'PPPoE' | 'IPoE' | 'Dual (PPPoE + IPoE)' | 'Mgmt AAA';
  ipoeEnabled?: boolean;
  ipoeInterface?: string;
  ipoePoolCidr?: string;
  ipoeGateway?: string;
  ipoeDns?: string;
  ipoeLeaseTime?: string;
  ipoeAuthMode?: 'DHCP Option 82' | 'MAC Auth (RADIUS)' | 'Static Binding';
  ipoeRelayIp?: string;
  secretPlaceholder: string;
  description: string;
  status: 'Active' | 'Disabled';
  createdAt: string;
}

export interface IspHubState {
  templates: NotificationTemplate[];
  notificationLogs: NotificationLogEntry[];
  branches: ResellerBranchRecord[];
  radiusServer: RadiusServerConfig;
  nasEntries: RadiusNasEntry[];
  walletLedger: WalletLedgerEntry[];
  userPrivileges: UserPrivilegeProfile[];
  voiceHistory: VoiceCommandHistoryItem[];
  lastDriveBackupAt: string | null;
  lastDriveBackupFileId: string | null;
  lastDriveBackupFileName: string | null;
  autoRemindHours: number;
}

export const ISP_PRIVILEGE_META: {
  key: IspPrivilegeKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'canManageSubscribers',
    label: 'Subscribers & Billing',
    description: 'Create, edit, suspend, and renew customer accounts',
  },
  {
    key: 'canManageIpam',
    label: 'IPAM & CGNAT',
    description: 'Allocate IPv4 prefixes, VLAN pools, and CGNAT plans',
  },
  {
    key: 'canManageTickets',
    label: 'Fault Tickets',
    description: 'Open, assign, annotate, and resolve outage tickets',
  },
  {
    key: 'canManageFirewall',
    label: 'ISP Firewall',
    description: 'Generate and push core/edge firewall security scripts',
  },
  {
    key: 'canManageBackups',
    label: 'Drive Backup & Sync',
    description: 'Upload, restore, and delete Google Drive config snapshots',
  },
  {
    key: 'canSendNotifications',
    label: 'SMS / WhatsApp / Email',
    description: 'Dispatch customer and NOC alerts across all channels',
  },
  {
    key: 'canUseVoiceAi',
    label: 'Voice AI Assistant',
    description: 'Use voice/text AI commands and script drafting',
  },
  {
    key: 'canManageResellers',
    label: 'Branch RADIUS & Wallet',
    description: 'Manage branches, resellers, credit limits, and RADIUS exports',
  },
  {
    key: 'canViewOpticalOtdr',
    label: 'Optical Meter & OTDR',
    description: 'Run SFP Rx/Tx power tests and fiber break distance lookups',
  },
  {
    key: 'canExportScripts',
    label: 'Multi-Brand CLI Export',
    description: 'Download vendor provisioning scripts for all fleet brands',
  },
];

export const BRANCH_ROLE_LABELS: Record<BranchRoleId, string> = {
  hq_super_admin: 'HQ Super Admin',
  noc_engineer: 'NOC Engineer',
  branch_manager: 'Branch Manager',
  reseller_admin: 'Reseller Admin',
  billing_desk: 'Billing Desk',
  field_technician: 'Field Technician',
  viewer: 'Read-Only Viewer',
};

export const DEFAULT_ISP_PERMISSIONS_BY_ROLE: Record<
  RoleId,
  Record<IspPrivilegeKey, boolean>
> = {
  super_admin: {
    canManageSubscribers: true,
    canManageIpam: true,
    canManageTickets: true,
    canManageFirewall: true,
    canManageBackups: true,
    canSendNotifications: true,
    canUseVoiceAi: true,
    canManageResellers: true,
    canViewOpticalOtdr: true,
    canExportScripts: true,
  },
  network_engineer: {
    canManageSubscribers: true,
    canManageIpam: true,
    canManageTickets: true,
    canManageFirewall: true,
    canManageBackups: true,
    canSendNotifications: true,
    canUseVoiceAi: true,
    canManageResellers: true,
    canViewOpticalOtdr: true,
    canExportScripts: true,
  },
  field_technician: {
    canManageSubscribers: false,
    canManageIpam: false,
    canManageTickets: true,
    canManageFirewall: false,
    canManageBackups: false,
    canSendNotifications: true,
    canUseVoiceAi: true,
    canManageResellers: false,
    canViewOpticalOtdr: true,
    canExportScripts: true,
  },
  viewer: {
    canManageSubscribers: false,
    canManageIpam: false,
    canManageTickets: false,
    canManageFirewall: false,
    canManageBackups: false,
    canSendNotifications: false,
    canUseVoiceAi: false,
    canManageResellers: false,
    canViewOpticalOtdr: true,
    canExportScripts: false,
  },
};

export const BRANCH_ROLE_DEFAULT_PERMISSIONS: Record<
  BranchRoleId,
  Record<IspPrivilegeKey, boolean>
> = {
  hq_super_admin: { ...DEFAULT_ISP_PERMISSIONS_BY_ROLE.super_admin },
  noc_engineer: { ...DEFAULT_ISP_PERMISSIONS_BY_ROLE.network_engineer },
  branch_manager: {
    canManageSubscribers: true,
    canManageIpam: true,
    canManageTickets: true,
    canManageFirewall: false,
    canManageBackups: true,
    canSendNotifications: true,
    canUseVoiceAi: true,
    canManageResellers: true,
    canViewOpticalOtdr: true,
    canExportScripts: true,
  },
  reseller_admin: {
    canManageSubscribers: true,
    canManageIpam: false,
    canManageTickets: true,
    canManageFirewall: false,
    canManageBackups: false,
    canSendNotifications: true,
    canUseVoiceAi: true,
    canManageResellers: false,
    canViewOpticalOtdr: true,
    canExportScripts: false,
  },
  billing_desk: {
    canManageSubscribers: true,
    canManageIpam: false,
    canManageTickets: false,
    canManageFirewall: false,
    canManageBackups: false,
    canSendNotifications: true,
    canUseVoiceAi: false,
    canManageResellers: false,
    canViewOpticalOtdr: false,
    canExportScripts: false,
  },
  field_technician: { ...DEFAULT_ISP_PERMISSIONS_BY_ROLE.field_technician },
  viewer: { ...DEFAULT_ISP_PERMISSIONS_BY_ROLE.viewer },
};

const ALL_ISP_PRIVILEGE_KEYS: IspPrivilegeKey[] = ISP_PRIVILEGE_META.map((m) => m.key);

export function makeCrud(view: boolean, add: boolean, edit: boolean, del: boolean): ModuleCrudAccess {
  return { view, add, edit, delete: del };
}

export function buildFullModuleCrud(enabled: boolean): Record<IspPrivilegeKey, ModuleCrudAccess> {
  const result = {} as Record<IspPrivilegeKey, ModuleCrudAccess>;
  for (const key of ALL_ISP_PRIVILEGE_KEYS) {
    result[key] = makeCrud(enabled, enabled, enabled, enabled);
  }
  return result;
}

export function buildDefaultModuleCrudByBranchRole(
  role: BranchRoleId
): Record<IspPrivilegeKey, ModuleCrudAccess> {
  const base = BRANCH_ROLE_DEFAULT_PERMISSIONS[role];
  const result = {} as Record<IspPrivilegeKey, ModuleCrudAccess>;

  for (const key of ALL_ISP_PRIVILEGE_KEYS) {
    const allowed = Boolean(base[key]);
    if (role === 'hq_super_admin' || role === 'noc_engineer') {
      result[key] = allowed ? makeCrud(true, true, true, true) : makeCrud(false, false, false, false);
    } else if (role === 'branch_manager') {
      // Branch managers can view/add/edit most modules, delete only non-critical items
      result[key] = allowed
        ? makeCrud(true, true, true, key === 'canManageSubscribers' || key === 'canManageTickets')
        : makeCrud(false, false, false, false);
    } else if (role === 'reseller_admin') {
      result[key] = allowed
        ? makeCrud(true, true, true, false)
        : makeCrud(false, false, false, false);
    } else if (role === 'billing_desk') {
      if (key === 'canManageSubscribers') {
        result[key] = makeCrud(true, true, true, false);
      } else if (key === 'canSendNotifications') {
        result[key] = makeCrud(true, true, false, false);
      } else {
        result[key] = allowed ? makeCrud(true, false, false, false) : makeCrud(false, false, false, false);
      }
    } else if (role === 'field_technician') {
      if (key === 'canManageTickets') {
        result[key] = makeCrud(true, true, true, false);
      } else if (key === 'canSendNotifications' || key === 'canUseVoiceAi') {
        result[key] = makeCrud(true, true, false, false);
      } else {
        result[key] = allowed ? makeCrud(true, false, false, false) : makeCrud(false, false, false, false);
      }
    } else {
      // viewer: read-only
      result[key] = allowed ? makeCrud(true, false, false, false) : makeCrud(false, false, false, false);
    }
  }
  return result;
}

export function getEffectiveModuleCrud(
  profile: Pick<UserPrivilegeProfile, 'permissions' | 'moduleCrud'>,
  key: IspPrivilegeKey
): ModuleCrudAccess {
  const custom = profile.moduleCrud?.[key];
  if (custom) {
    return {
      view: Boolean(custom.view),
      add: Boolean(custom.add),
      edit: Boolean(custom.edit),
      delete: Boolean(custom.delete),
    };
  }
  const allowed = Boolean(profile.permissions[key]);
  return makeCrud(allowed, allowed, allowed, allowed);
}

export function buildModuleCrudMap(
  profile: Pick<UserPrivilegeProfile, 'permissions' | 'moduleCrud'>
): Record<IspPrivilegeKey, ModuleCrudAccess> {
  const result = {} as Record<IspPrivilegeKey, ModuleCrudAccess>;
  for (const key of ALL_ISP_PRIVILEGE_KEYS) {
    result[key] = getEffectiveModuleCrud(profile, key);
  }
  return result;
}

export function toggleModuleCrudAction(
  current: ModuleCrudAccess,
  action: PrivilegeAction
): ModuleCrudAccess {
  if (action === 'view') {
    const nextView = !current.view;
    return nextView ? { ...current, view: true } : makeCrud(false, false, false, false);
  }
  const nextVal = !current[action];
  return {
    ...current,
    [action]: nextVal,
    view: nextVal ? true : current.view,
  };
}

export function syncPermissionsFromCrud(
  crudMap: Record<IspPrivilegeKey, ModuleCrudAccess>
): Record<IspPrivilegeKey, boolean> {
  const result = {} as Record<IspPrivilegeKey, boolean>;
  for (const key of ALL_ISP_PRIVILEGE_KEYS) {
    const c = crudMap[key];
    result[key] = Boolean(c && (c.view || c.add || c.edit || c.delete));
  }
  return result;
}
