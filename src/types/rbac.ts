export type RoleId =
  | 'super_admin'
  | 'network_engineer'
  | 'field_technician'
  | 'viewer';

export type PermissionKey =
  | 'canConnectDevices'
  | 'canConfigureVlans'
  | 'canManageOnts'
  | 'canEditSwitchPorts'
  | 'canEditProfiles'
  | 'canRunRawCli'
  | 'canSaveFlash'
  | 'canManageRoles';

export interface RolePolicy {
  roleId: RoleId;
  label: string;
  description: string;
  canConnectDevices: boolean;
  canConfigureVlans: boolean;
  canManageOnts: boolean;
  canEditSwitchPorts: boolean;
  canEditProfiles: boolean;
  canRunRawCli: boolean;
  canSaveFlash: boolean;
  canManageRoles: boolean;
  updatedByUid?: string;
}

export interface OperatorAccount {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  role: RoleId;
  status: 'active' | 'suspended';
  department?: string;
  createdAtText?: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: RoleId;
  deviceId: string;
  deviceName: string;
  action: string;
  summary: string;
  timestampText: string;
}

export const PERMISSION_META: {
  key: PermissionKey;
  label: string;
  plainDescription: string;
}[] = [
  {
    key: 'canConnectDevices',
    label: 'Connect & Add Devices',
    plainDescription: 'Start new OLT or Switch login sessions',
  },
  {
    key: 'canConfigureVlans',
    label: 'Create & Edit Networks (VLANs)',
    plainDescription: 'Add, delete, or tag/untag VLAN networks',
  },
  {
    key: 'canManageOnts',
    label: 'Register & Reboot Customer Modems (ONTs)',
    plainDescription: 'Authorize new fiber ONTs, reset, or remove them',
  },
  {
    key: 'canEditSwitchPorts',
    label: 'Configure Switch Ports & PoE',
    plainDescription: 'Change Access/Trunk modes, speed, or PoE power',
  },
  {
    key: 'canEditProfiles',
    label: 'Edit Speed & Bandwidth Profiles',
    plainDescription: 'Create or modify GPON DBA bandwidth limits',
  },
  {
    key: 'canRunRawCli',
    label: 'Run Raw CLI Terminal Commands',
    plainDescription: 'Execute typed vendor CLI commands directly',
  },
  {
    key: 'canSaveFlash',
    label: 'Save Settings to Permanent Memory',
    plainDescription: 'Commit configuration changes to device flash',
  },
  {
    key: 'canManageRoles',
    label: 'Admin Panel & Role Privileges',
    plainDescription: 'Add operators, assign roles, and edit permissions',
  },
];

export const DEFAULT_ROLE_POLICIES: Record<RoleId, RolePolicy> = {
  super_admin: {
    roleId: 'super_admin',
    label: 'Super Admin',
    description: 'Full unrestricted access to all OLT/Switch settings, CLI console, and Admin Panel role management.',
    canConnectDevices: true,
    canConfigureVlans: true,
    canManageOnts: true,
    canEditSwitchPorts: true,
    canEditProfiles: true,
    canRunRawCli: true,
    canSaveFlash: true,
    canManageRoles: true,
  },
  network_engineer: {
    roleId: 'network_engineer',
    label: 'Network Engineer',
    description: 'Full technical configuration across VLANs, switch ports, ONTs, bandwidth profiles, and CLI.',
    canConnectDevices: true,
    canConfigureVlans: true,
    canManageOnts: true,
    canEditSwitchPorts: true,
    canEditProfiles: true,
    canRunRawCli: true,
    canSaveFlash: true,
    canManageRoles: false,
  },
  field_technician: {
    roleId: 'field_technician',
    label: 'Field Technician',
    description: 'Focused on customer turn-up: can register and reboot fiber ONTs and save settings, without altering core VLAN trunks or raw CLI.',
    canConnectDevices: false,
    canConfigureVlans: false,
    canManageOnts: true,
    canEditSwitchPorts: false,
    canEditProfiles: false,
    canRunRawCli: false,
    canSaveFlash: true,
    canManageRoles: false,
  },
  viewer: {
    roleId: 'viewer',
    label: 'Read-Only Viewer',
    description: 'Safe monitoring and audit access: can view hardware status, optical signal health, VLANs, and export backups, with all edits locked.',
    canConnectDevices: false,
    canConfigureVlans: false,
    canManageOnts: false,
    canEditSwitchPorts: false,
    canEditProfiles: false,
    canRunRawCli: false,
    canSaveFlash: false,
    canManageRoles: false,
  },
};

export const ROLE_ORDER: RoleId[] = [
  'super_admin',
  'network_engineer',
  'field_technician',
  'viewer',
];
