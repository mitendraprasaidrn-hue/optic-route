import {
  BRANCH_ROLE_DEFAULT_PERMISSIONS,
  buildDefaultModuleCrudByBranchRole,
  IspHubState,
  NotificationTemplate,
  ResellerBranchRecord,
  UserPrivilegeProfile,
} from '../types/ispHub';
import { nowTimestampString } from './initialIspData';

export const ISP_HUB_STORAGE_KEY = 'optiroute_isp_hub_v1';

const DEFAULT_TEMPLATES: NotificationTemplate[] = [
  {
    id: 'tpl-fiber-cut',
    name: 'Fiber Cut / LOS Alert',
    category: 'Fiber Cut / LOS',
    channel: 'sms',
    subject: 'Fiber Outage Alert — {{device}}',
    body: 'Alert from {{isp}}: Possible fiber cut (LOS) detected on {{device}} ({{zone}}). Field splicing team dispatched. Ticket: {{ticket}}.',
  },
  {
    id: 'tpl-pay-due',
    name: 'Payment Due Reminder',
    category: 'Payment Reminder',
    channel: 'whatsapp',
    subject: 'Monthly Fiber Bill Due — {{subscriber}}',
    body: 'Hello {{subscriber}}, your {{isp}} plan ({{plan}}) of {{amount}} is due on {{date}}. Renew on time to keep your connection active.',
  },
  {
    id: 'tpl-suspended',
    name: 'Account Suspended Notice',
    category: 'Account Suspended',
    channel: 'sms',
    subject: 'Service Suspended — {{subscriber}}',
    body: '{{isp}}: Account {{username}} has been temporarily suspended due to overdue balance. Contact your branch office or pay to auto-restore.',
  },
  {
    id: 'tpl-reactivated',
    name: 'Account Reactivated',
    category: 'Account Reactivated',
    channel: 'whatsapp',
    subject: 'Connection Restored — {{subscriber}}',
    body: 'Thank you {{subscriber}}! Your {{isp}} internet ({{username}}) is now active. Restart your router if browsing has not resumed.',
  },
  {
    id: 'tpl-optical-warn',
    name: 'Low Optical Rx Warning',
    category: 'Optical Warning',
    channel: 'email',
    subject: '[NOC Warning] Low Optical Rx Power on {{device}}',
    body: 'Optical Power Warning\n\nDevice: {{device}}\nZone/Customer: {{subscriber}}\nObserved Rx: {{rx}}\n\nRecommended Action: Inspect patch cord, APC connector, and run OTDR trace from the Optical & Calculators module.',
  },
  {
    id: 'tpl-maintenance',
    name: 'Planned Maintenance Window',
    category: 'Maintenance Window',
    channel: 'email',
    subject: 'Scheduled Maintenance Notice — {{device}}',
    body: 'Dear Partner/Subscriber,\n\n{{isp}} will perform scheduled maintenance on {{device}} ({{zone}}) during the next maintenance window (approx. 15–30 minutes). PPPoE/IPoE sessions will reconnect automatically once completed.\n\nThank you,\n{{isp}} NOC',
  },
  {
    id: 'tpl-welcome-pppoe',
    name: 'Welcome & PPPoE Credentials',
    category: 'Welcome / PPPoE',
    channel: 'whatsapp',
    subject: 'Welcome to {{isp}} Fiber',
    body: 'Welcome to {{isp}}, {{subscriber}}! Plan: {{plan}}. PPPoE Username: {{username}}. Support Hotline: {{phone}}. Save this message for reference.',
  },
  {
    id: 'tpl-reseller-credit',
    name: 'Reseller Low Wallet Balance',
    category: 'Reseller Balance',
    channel: 'sms',
    subject: 'Low Prepaid Balance — {{branch}}',
    body: '{{isp}} Partner Alert: Branch/Reseller {{branch}} wallet balance is low ({{amount}}). Top up before renewals pause.',
  },
  {
    id: 'tpl-ddos-firewall',
    name: 'Firewall / DDoS Incident',
    category: 'Firewall / DDoS',
    channel: 'email',
    subject: '[CRITICAL] Firewall / DDoS Event on {{device}}',
    body: 'Security Incident Summary\n\nRouter/Firewall: {{device}}\nDetails: High packet rate or suspicious scan detected.\n\nAction: Review ISP Firewall policy scripts and confirm upstream RTBH/scrubbing rules.',
  },
];

const DEFAULT_BRANCHES: ResellerBranchRecord[] = [
  {
    id: 'br-hq-core',
    code: 'HQ-CORE',
    name: 'Head Office Core POP',
    kind: 'Branch',
    cityZone: 'Central Metro',
    contactName: 'NOC Operations Lead',
    contactPhone: '+15550100101',
    contactEmail: 'noc@optiroute.local',
    status: 'Active',
    walletBalance: 450000,
    creditLimit: 150000,
    commissionPercent: 0,
    currency: 'NPR',
    maxSubscribers: 5000,
    activeSubscribers: 1840,
    vlanRange: '100-199',
    pppoePoolCidr: '100.64.0.0/20',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    nasIdentifier: 'HQ-CORE-BNG01',
    rateLimitProfile: 'HQ-FIBER-ALL',
    allowedDeviceIds: [
      'huawei-ma5800-olt01',
      'juniper-mx204-bng01',
      'mikrotik-ccr2116-nas01',
      'mikrotik-ccr2216-nat01',
      'zte-c320-olt02',
    ],
    allowedPlanIds: ['plan-home-50', 'plan-home-100', 'plan-pro-300', 'plan-biz-1000'],
    createdAt: '2026-01-10',
    notes: 'Primary POP with Juniper BNG, Huawei OLT, and MikroTik Split NAS/NAT.',
  },
  {
    id: 'br-north-zone',
    code: 'BR-NORTH',
    name: 'North City Branch',
    kind: 'Branch',
    cityZone: 'North Sector',
    contactName: 'North Branch Manager',
    contactPhone: '+15550100202',
    contactEmail: 'north@optiroute.local',
    status: 'Active',
    walletBalance: 125000,
    creditLimit: 50000,
    commissionPercent: 12,
    currency: 'NPR',
    maxSubscribers: 1200,
    activeSubscribers: 620,
    vlanRange: '200-249',
    pppoePoolCidr: '100.64.16.0/21',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    nasIdentifier: 'NORTH-NAS-01',
    rateLimitProfile: 'NORTH-BRANCH-TIER',
    allowedDeviceIds: ['zte-c320-olt02', 'mikrotik-ccr2116-nas01'],
    allowedPlanIds: ['plan-home-50', 'plan-home-100', 'plan-pro-300'],
    createdAt: '2026-03-18',
    notes: 'Isolated QinQ VLAN range 200-249 with CoA disconnect enabled.',
  },
  {
    id: 'rs-skyline',
    code: 'RS-SKYLINE',
    name: 'Skyline Cable Reseller',
    kind: 'Reseller',
    cityZone: 'East Suburb',
    contactName: 'Reseller Partner Admin',
    contactPhone: '+15550100303',
    contactEmail: 'skyline@partner.local',
    status: 'Active',
    walletBalance: 32000,
    creditLimit: 10000,
    commissionPercent: 20,
    currency: 'NPR',
    maxSubscribers: 400,
    activeSubscribers: 194,
    vlanRange: '300-319',
    pppoePoolCidr: '100.64.24.0/22',
    radiusServerIp: '10.10.0.50',
    radiusAuthPort: 1812,
    radiusAcctPort: 1813,
    coaPort: 3799,
    nasIdentifier: 'RS-SKYLINE-NAS',
    rateLimitProfile: 'RESELLER-STD-POOL',
    allowedDeviceIds: ['mikrotik-ccr2116-nas01'],
    allowedPlanIds: ['plan-home-50', 'plan-home-100'],
    createdAt: '2026-06-02',
    notes: 'Prepaid reseller wallet with automated renewal alert under $300.',
  },
];

const DEFAULT_USER_PRIVILEGES: UserPrivilegeProfile[] = [
  {
    id: 'priv-super-admin',
    displayName: 'Primary Super Admin',
    handle: 'admin',
    email: 'mitendraprasaidrn@gmail.com',
    phone: '+15550100101',
    branchId: 'all',
    baseRole: 'super_admin',
    branchRole: 'hq_super_admin',
    status: 'Active',
    allowedDeviceIds: ['*'],
    permissions: { ...BRANCH_ROLE_DEFAULT_PERMISSIONS.hq_super_admin },
    moduleCrud: buildDefaultModuleCrudByBranchRole('hq_super_admin'),
    updatedAt: nowTimestampString(),
  },
  {
    id: 'priv-north-mgr',
    displayName: 'North Branch Manager',
    handle: 'north.mgr',
    email: 'north@optiroute.local',
    phone: '+15550100202',
    branchId: 'br-north-zone',
    baseRole: 'network_engineer',
    branchRole: 'branch_manager',
    status: 'Active',
    allowedDeviceIds: ['zte-c320-olt02', 'mikrotik-ccr2116-nas01'],
    permissions: { ...BRANCH_ROLE_DEFAULT_PERMISSIONS.branch_manager },
    moduleCrud: buildDefaultModuleCrudByBranchRole('branch_manager'),
    updatedAt: nowTimestampString(),
  },
  {
    id: 'priv-skyline-reseller',
    displayName: 'Skyline Reseller Admin',
    handle: 'skyline.rs',
    email: 'skyline@partner.local',
    phone: '+15550100303',
    branchId: 'rs-skyline',
    baseRole: 'field_technician',
    branchRole: 'reseller_admin',
    status: 'Active',
    allowedDeviceIds: ['mikrotik-ccr2116-nas01'],
    permissions: { ...BRANCH_ROLE_DEFAULT_PERMISSIONS.reseller_admin },
    moduleCrud: buildDefaultModuleCrudByBranchRole('reseller_admin'),
    updatedAt: nowTimestampString(),
  },
  {
    id: 'priv-billing-desk',
    displayName: 'Billing Support Desk',
    handle: 'billing.desk',
    email: 'billing@optiroute.local',
    phone: '+15550100404',
    branchId: 'br-hq-core',
    baseRole: 'viewer',
    branchRole: 'billing_desk',
    status: 'Active',
    allowedDeviceIds: ['*'],
    permissions: { ...BRANCH_ROLE_DEFAULT_PERMISSIONS.billing_desk },
    moduleCrud: buildDefaultModuleCrudByBranchRole('billing_desk'),
    updatedAt: nowTimestampString(),
  },
];

const DEFAULT_RADIUS_SERVER = {
  name: 'OptiRoute Primary FreeRADIUS Cluster',
  primaryIp: '10.10.0.50',
  secondaryIp: '10.10.0.51',
  authPort: 1812,
  acctPort: 1813,
  coaPort: 3799,
  interimIntervalSec: 300,
  timeoutSec: 3,
  retries: 3,
  simultaneousUseDefault: 1,
  sharedSecretPlaceholder: '<RADIUS_SECRET_ENV>',
  sqlDatabaseName: 'radius_isp_prod',
  enableCoaDisconnect: true,
  updatedAt: '2026-12-18 10:00',
};

const DEFAULT_NAS_ENTRIES = [
  {
    id: 'nas-mt-2116',
    name: 'MikroTik CCR2116 PPPoE NAS',
    shortname: 'CCR2116-NAS',
    ipAddress: '10.10.0.41',
    vendor: 'mikrotik-ros' as const,
    nasType: 'other',
    branchId: 'br-hq-core',
    linkedDeviceId: 'mikrotik-ccr2116-nas01',
    authPort: 1812,
    acctPort: 1813,
    coaPort: 3799,
    apiPort: 8728,
    nasUsername: 'radius_api',
    nasPassword: '',
    pppoeEnabled: true,
    pppoeServiceName: 'pppoe-isp-main',
    pppoeInterface: 'vlan100-pppoe',
    pppoePoolCidr: '100.64.0.0/22',
    pppoeGateway: '100.64.0.1',
    pppoeDns: '1.1.1.1,8.8.8.8',
    serverMode: 'Dual (PPPoE + IPoE)' as const,
    ipoeEnabled: true,
    ipoeInterface: 'vlan200-ipoe',
    ipoePoolCidr: '100.64.16.0/22',
    ipoeGateway: '100.64.16.1',
    ipoeDns: '1.1.1.1,8.8.8.8',
    ipoeLeaseTime: '1h',
    ipoeAuthMode: 'DHCP Option 82' as const,
    ipoeRelayIp: '',
    secretPlaceholder: '<RADIUS_SECRET_ENV>',
    description: 'Primary Dual PPPoE + IPoE terminator linked to HQ Core FreeRADIUS',
    status: 'Active' as const,
    createdAt: '2026-12-01',
  },
  {
    id: 'nas-jn-mx204',
    name: 'Juniper MX204 Core BNG',
    shortname: 'MX204-BNG',
    ipAddress: '10.10.0.1',
    vendor: 'juniper-junos' as const,
    nasType: 'other',
    branchId: 'br-hq-core',
    linkedDeviceId: 'juniper-mx204-bng01',
    authPort: 1812,
    acctPort: 1813,
    coaPort: 3799,
    apiPort: 22,
    nasUsername: 'bng_admin',
    nasPassword: '',
    pppoeEnabled: true,
    pppoeServiceName: 'bng-pppoe-core',
    pppoeInterface: 'ae0.100',
    pppoePoolCidr: '100.64.8.0/21',
    pppoeGateway: '100.64.8.1',
    pppoeDns: '1.1.1.1,8.8.8.8',
    serverMode: 'Dual (PPPoE + IPoE)' as const,
    ipoeEnabled: true,
    ipoeInterface: 'ae0.200',
    ipoePoolCidr: '100.64.24.0/21',
    ipoeGateway: '100.64.24.1',
    ipoeDns: '1.1.1.1,8.8.8.8',
    ipoeLeaseTime: '1h',
    ipoeAuthMode: 'DHCP Option 82' as const,
    ipoeRelayIp: '10.10.0.50',
    secretPlaceholder: '<RADIUS_SECRET_ENV>',
    description: 'Core BNG dual PPPoE + IPoE subscriber access profile with CoA',
    status: 'Active' as const,
    createdAt: '2026-12-02',
  },
  {
    id: 'nas-hw-ma5800',
    name: 'Huawei MA5800 Core OLT (Mgmt AAA)',
    shortname: 'MA5800-OLT',
    ipAddress: '10.10.0.10',
    vendor: 'huawei-vrp' as const,
    nasType: 'other',
    branchId: 'br-north-zone',
    linkedDeviceId: 'huawei-ma5800-x7',
    authPort: 1812,
    acctPort: 1813,
    coaPort: 3799,
    secretPlaceholder: '<RADIUS_SECRET_ENV>',
    description: 'North Zone OLT management RADIUS AAA',
    status: 'Active' as const,
    createdAt: '2026-12-04',
  },
];

export const INITIAL_ISP_HUB_STATE: IspHubState = {
  templates: DEFAULT_TEMPLATES,
  notificationLogs: [],
  branches: DEFAULT_BRANCHES,
  radiusServer: DEFAULT_RADIUS_SERVER,
  nasEntries: DEFAULT_NAS_ENTRIES,
  walletLedger: [
    {
      id: 'wlt-init-1',
      branchId: 'br-north-zone',
      branchName: 'North City Branch',
      type: 'Top-Up',
      amount: 125000,
      balanceAfter: 125000,
      reference: 'OPENING-BAL-2026',
      actor: 'Super Admin',
      timestamp: '2026-12-01 09:00',
    },
    {
      id: 'wlt-init-2',
      branchId: 'rs-skyline',
      branchName: 'Skyline Cable Reseller',
      type: 'Top-Up',
      amount: 32000,
      balanceAfter: 32000,
      reference: 'ESEWA-SKY-441',
      actor: 'Super Admin',
      timestamp: '2026-12-05 14:20',
    },
  ],
  userPrivileges: DEFAULT_USER_PRIVILEGES,
  voiceHistory: [],
  lastDriveBackupAt: null,
  lastDriveBackupFileId: null,
  lastDriveBackupFileName: null,
  autoRemindHours: 24,
};

export function loadIspHubState(): IspHubState {
  try {
    const raw = localStorage.getItem(ISP_HUB_STORAGE_KEY);
    if (!raw) return INITIAL_ISP_HUB_STATE;
    const parsed = JSON.parse(raw) as Partial<IspHubState>;
    return {
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length > 0
          ? parsed.templates
          : DEFAULT_TEMPLATES,
      notificationLogs: Array.isArray(parsed.notificationLogs)
        ? parsed.notificationLogs
        : [],
      branches:
        Array.isArray(parsed.branches) && parsed.branches.length > 0
          ? parsed.branches
          : DEFAULT_BRANCHES,
      radiusServer: parsed.radiusServer
        ? { ...DEFAULT_RADIUS_SERVER, ...parsed.radiusServer }
        : DEFAULT_RADIUS_SERVER,
      nasEntries: Array.isArray(parsed.nasEntries)
        ? parsed.nasEntries.map((nas) => ({
            ...nas,
            nasPassword: '',
            radiusSecret: '',
          }))
        : DEFAULT_NAS_ENTRIES,
      walletLedger: Array.isArray(parsed.walletLedger)
        ? parsed.walletLedger
        : INITIAL_ISP_HUB_STATE.walletLedger,
      userPrivileges:
        Array.isArray(parsed.userPrivileges) && parsed.userPrivileges.length > 0
          ? parsed.userPrivileges
          : DEFAULT_USER_PRIVILEGES,
      voiceHistory: Array.isArray(parsed.voiceHistory) ? parsed.voiceHistory : [],
      lastDriveBackupAt:
        typeof parsed.lastDriveBackupAt === 'string'
          ? parsed.lastDriveBackupAt
          : null,
      lastDriveBackupFileId:
        typeof parsed.lastDriveBackupFileId === 'string'
          ? parsed.lastDriveBackupFileId
          : null,
      lastDriveBackupFileName:
        typeof parsed.lastDriveBackupFileName === 'string'
          ? parsed.lastDriveBackupFileName
          : null,
      autoRemindHours:
        typeof parsed.autoRemindHours === 'number' && parsed.autoRemindHours > 0
          ? parsed.autoRemindHours
          : 24,
    };
  } catch {
    return INITIAL_ISP_HUB_STATE;
  }
}

export function saveIspHubState(state: IspHubState): void {
  try {
    // Keep router passwords and RADIUS shared secrets strictly in session memory
    const sanitizedState: IspHubState = {
      ...state,
      nasEntries: state.nasEntries.map((nas) => ({
        ...nas,
        nasPassword: '',
        radiusSecret: '',
      })),
    };
    localStorage.setItem(ISP_HUB_STORAGE_KEY, JSON.stringify(sanitizedState));
  } catch {
    // Ignore storage quota errors
  }
}
