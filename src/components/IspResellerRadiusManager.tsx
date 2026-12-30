import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  Router,
  Save,
  Shield,
  Terminal,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { formatMoney } from '../types/isp';
import { RoleId } from '../types/rbac';
import {
  BRANCH_ROLE_LABELS,
  BranchRoleId,
  buildDefaultModuleCrudByBranchRole,
  buildFullModuleCrud,
  buildModuleCrudMap,
  getEffectiveModuleCrud,
  ISP_PRIVILEGE_META,
  IspPrivilegeKey,
  ModuleCrudAccess,
  PRIVILEGE_ACTIONS,
  PrivilegeAction,
  RadiusNasEntry,
  RadiusServerConfig,
  RadiusVendorTarget,
  ResellerBranchRecord,
  syncPermissionsFromCrud,
  toggleModuleCrudAction,
  UserPrivilegeProfile,
  WalletLedgerEntry,
} from '../types/ispHub';
import {
  buildBranchRadiusScript,
  buildNasRadiusLinkScript,
  RADIUS_VENDOR_OPTIONS,
} from '../utils/resellerRadiusEngine';
import { downloadTextFile, nowTimestampString } from '../data/initialIspData';

interface IspResellerRadiusManagerProps {
  devices: NetworkDevice[];
  activeDevice: NetworkDevice;
  currency: string;
  branches: ResellerBranchRecord[];
  radiusServer: RadiusServerConfig;
  nasEntries: RadiusNasEntry[];
  walletLedger: WalletLedgerEntry[];
  userPrivileges: UserPrivilegeProfile[];
  actorName: string;
  canManageResellers: boolean;
  initialSubView?: 'branches' | 'nas' | 'export' | 'privileges';
  onSaveBranch: (branch: ResellerBranchRecord, isNew: boolean) => void;
  onDeleteBranch: (id: string) => void;
  onSaveRadiusServer: (cfg: RadiusServerConfig) => void;
  onSaveNasEntry: (nas: RadiusNasEntry, isNew: boolean) => void;
  onDeleteNasEntry: (id: string) => void;
  onWalletTransaction: (input: {
    branchId: string;
    type: 'Top-Up' | 'Deduction' | 'Commission';
    amount: number;
    reference: string;
  }) => void;
  onTransferBranchBalance: (input: {
    fromBranchId: string;
    toBranchId: string;
    amount: number;
    reference: string;
  }) => void;
  onSaveUserPrivilege: (profile: UserPrivilegeProfile, isNew: boolean) => void;
  onDeleteUserPrivilege: (id: string) => void;
  onAddOperator?: (input: {
    displayName: string;
    email: string;
    role: RoleId;
    department: string;
  }) => void;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

function mapBranchRoleToBaseRole(role: BranchRoleId): RoleId {
  switch (role) {
    case 'hq_super_admin':
      return 'super_admin';
    case 'noc_engineer':
    case 'branch_manager':
      return 'network_engineer';
    case 'reseller_admin':
    case 'field_technician':
      return 'field_technician';
    case 'billing_desk':
    case 'viewer':
    default:
      return 'viewer';
  }
}

export function IspResellerRadiusManager({
  devices,
  activeDevice,
  currency,
  branches,
  radiusServer,
  nasEntries,
  walletLedger,
  userPrivileges,
  canManageResellers,
  initialSubView,
  onSaveBranch,
  onDeleteBranch,
  onSaveRadiusServer,
  onSaveNasEntry,
  onDeleteNasEntry,
  onWalletTransaction,
  onTransferBranchBalance,
  onSaveUserPrivilege,
  onDeleteUserPrivilege,
  onAddOperator,
  onPushScriptToDevice,
}: IspResellerRadiusManagerProps) {
  const [subView, setSubView] = useState<'branches' | 'nas' | 'export' | 'privileges'>(
    initialSubView ?? 'branches'
  );
  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
    }
  }, [initialSubView]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastNote, setToastNote] = useState<string | null>(null);

  // Branch create/edit modal
  const [branchModal, setBranchModal] = useState<ResellerBranchRecord | null>(null);
  const [isNewBranch, setIsNewBranch] = useState(false);

  // Wallet recharge / transfer modals
  const [walletBranch, setWalletBranch] = useState<ResellerBranchRecord | null>(null);
  const [walletType, setWalletType] = useState<'Top-Up' | 'Deduction' | 'Commission'>('Top-Up');
  const [walletAmount, setWalletAmount] = useState('5000');
  const [walletRef, setWalletRef] = useState('ESEWA-WALLET');

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferFromId, setTransferFromId] = useState(branches[0]?.id ?? '');
  const [transferToId, setTransferToId] = useState(branches[1]?.id ?? branches[0]?.id ?? '');
  const [transferAmount, setTransferAmount] = useState('2500');
  const [transferRef, setTransferRef] = useState('PARTNER-XFER');

  // RADIUS Server editable state
  const [srvForm, setSrvForm] = useState<RadiusServerConfig>(radiusServer);

  // NAS add/edit modal & preview
  const [nasModal, setNasModal] = useState<RadiusNasEntry | null>(null);
  const [isNewNas, setIsNewNas] = useState(false);
  const [showNasPwd, setShowNasPwd] = useState(false);
  const [showNasSecret, setShowNasSecret] = useState(false);
  const [revealedNasRowIds, setRevealedNasRowIds] = useState<Record<string, boolean>>({});
  const [selectedNasId, setSelectedNasId] = useState<string>(nasEntries[0]?.id ?? '');
  const [nasScriptTab, setNasScriptTab] = useState<
    'pppoeServerCli' | 'ipoeServerCli' | 'vendorCli' | 'clientsConf' | 'freeradiusSql'
  >('pppoeServerCli');

  // Branch RADIUS exporter
  const [exportBranchId, setExportBranchId] = useState(branches[0]?.id ?? '');
  const [exportVendor, setExportVendor] = useState<RadiusVendorTarget>('mikrotik-ros');
  const [secretPlaceholder, setSecretPlaceholder] = useState(
    radiusServer.sharedSecretPlaceholder || '<RADIUS_SECRET_ENV>'
  );

  // User privileges add/edit modal & active selected user for live V/A/E/D matrix
  const [privModal, setPrivModal] = useState<UserPrivilegeProfile | null>(null);
  const [isNewPriv, setIsNewPriv] = useState(false);
  const [staffDepartment, setStaffDepartment] = useState('ISP Operations');
  const [syncToAdminOperators, setSyncToAdminOperators] = useState(true);
  const [selectedPrivId, setSelectedPrivId] = useState<string>(
    () => userPrivileges[1]?.id ?? userPrivileges[0]?.id ?? ''
  );

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'branch' | 'nas' | 'priv';
    id: string;
    label: string;
  } | null>(null);

  const exportBranch = useMemo(
    () => branches.find((b) => b.id === exportBranchId) ?? branches[0],
    [branches, exportBranchId]
  );

  const exportScriptLines = useMemo(
    () =>
      exportBranch
        ? buildBranchRadiusScript(exportBranch, exportVendor, secretPlaceholder)
        : [],
    [exportBranch, exportVendor, secretPlaceholder]
  );

  const selectedNas = useMemo(
    () => nasEntries.find((n) => n.id === selectedNasId) ?? nasEntries[0] ?? null,
    [nasEntries, selectedNasId]
  );

  const nasLinkScripts = useMemo(
    () => (selectedNas ? buildNasRadiusLinkScript(selectedNas, srvForm) : null),
    [selectedNas, srvForm]
  );

  function flash(msg: string) {
    setToastNote(msg);
    window.setTimeout(() => setToastNote((prev) => (prev === msg ? null : prev)), 3000);
  }

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  function openNewBranch() {
    setIsNewBranch(true);
    setBranchModal({
      id: `br-${Date.now()}`,
      code: `BR-${Math.floor(100 + Math.random() * 899)}`,
      name: '',
      kind: 'Reseller',
      cityZone: 'Kathmandu Valley',
      contactName: '',
      contactPhone: '+977-98',
      contactEmail: '',
      status: 'Active',
      walletBalance: 0,
      creditLimit: 10000,
      commissionPercent: 15,
      currency,
      maxSubscribers: 250,
      activeSubscribers: 0,
      vlanRange: '320-349',
      pppoePoolCidr: '100.64.32.0/22',
      radiusServerIp: srvForm.primaryIp,
      radiusAuthPort: srvForm.authPort,
      radiusAcctPort: srvForm.acctPort,
      coaPort: srvForm.coaPort,
      nasIdentifier: 'NEW-BRANCH-NAS',
      rateLimitProfile: 'RESELLER-POOL',
      allowedDeviceIds: [activeDevice.id],
      allowedPlanIds: [],
      createdAt: new Date().toISOString().slice(0, 10),
      notes: '',
    });
  }

  function generateStrongNasPassword(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint8Array(14);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, (b) => chars[b % chars.length]).join('');
  }

  function openNewNas() {
    const vendorGuess = (activeDevice.cliDialect === 'mikrotik-ros'
      ? 'mikrotik-ros'
      : activeDevice.cliDialect === 'juniper-junos'
        ? 'juniper-junos'
        : activeDevice.cliDialect === 'huawei-vrp' || activeDevice.cliDialect === 'huawei-olt'
          ? 'huawei-vrp'
          : activeDevice.cliDialect === 'cisco-ios'
            ? 'cisco-ios'
            : activeDevice.cliDialect === 'zte-olt'
              ? 'zte-olt'
              : 'mikrotik-ros') as RadiusVendorTarget;
    setIsNewNas(true);
    setShowNasPwd(false);
    setShowNasSecret(false);
    setNasModal({
      id: `nas-${Date.now()}`,
      name: '',
      shortname: `NAS-${nasEntries.length + 1}`,
      ipAddress: activeDevice.ipAddress,
      vendor: vendorGuess,
      nasType: 'other',
      branchId: branches[0]?.id ?? '',
      linkedDeviceId: activeDevice.id,
      authPort: srvForm.authPort,
      acctPort: srvForm.acctPort,
      coaPort: srvForm.coaPort,
      apiPort: vendorGuess === 'mikrotik-ros' ? 8728 : 22,
      nasUsername: 'pppoe_admin',
      nasPassword: '',
      radiusSecret: '',
      pppoeEnabled: true,
      pppoeServiceName: `pppoe-nas-${nasEntries.length + 1}`,
      pppoeInterface: vendorGuess === 'mikrotik-ros' ? 'vlan100-pppoe' : 'eth0.100',
      pppoePoolCidr: '100.64.0.0/22',
      pppoeGateway: '100.64.0.1',
      pppoeDns: '1.1.1.1,8.8.8.8',
      serverMode: 'Dual (PPPoE + IPoE)',
      ipoeEnabled: true,
      ipoeInterface: vendorGuess === 'mikrotik-ros' ? 'vlan200-ipoe' : 'eth0.200',
      ipoePoolCidr: '100.64.16.0/22',
      ipoeGateway: '100.64.16.1',
      ipoeDns: '1.1.1.1,8.8.8.8',
      ipoeLeaseTime: '1h',
      ipoeAuthMode: 'DHCP Option 82',
      ipoeRelayIp: '',
      secretPlaceholder: srvForm.sharedSecretPlaceholder || '<RADIUS_SECRET_ENV>',
      description: `Dual PPPoE + IPoE Server NAS linked to ${srvForm.name}`,
      status: 'Active',
      createdAt: new Date().toISOString().slice(0, 10),
    });
  }

  function openNewPrivilege(defaultRole: BranchRoleId = 'noc_engineer') {
    const defaultCrud = buildDefaultModuleCrudByBranchRole(defaultRole);
    setIsNewPriv(true);
    setStaffDepartment('ISP Operations');
    setSyncToAdminOperators(true);
    setPrivModal({
      id: `priv-${Date.now()}`,
      displayName: '',
      handle: '',
      email: '',
      phone: '+977-98',
      branchId: branches[0]?.id ?? 'all',
      baseRole: mapBranchRoleToBaseRole(defaultRole),
      branchRole: defaultRole,
      status: 'Active',
      allowedDeviceIds: [activeDevice.id],
      permissions: syncPermissionsFromCrud(defaultCrud),
      moduleCrud: defaultCrud,
      updatedAt: nowTimestampString(),
    });
  }

  function handleAddStaffClick() {
    setSubView('privileges');
    openNewPrivilege('noc_engineer');
  }

  function applyCrudMapToUser(
    userProfile: UserPrivilegeProfile,
    nextCrud: Record<IspPrivilegeKey, ModuleCrudAccess>
  ) {
    onSaveUserPrivilege(
      {
        ...userProfile,
        permissions: syncPermissionsFromCrud(nextCrud),
        moduleCrud: nextCrud,
        updatedAt: nowTimestampString(),
      },
      false
    );
  }

  function handleBulkCrudForUser(
    userProfile: UserPrivilegeProfile,
    preset: 'all' | 'view-only' | 'no-delete' | 'none' | 'role-default'
  ) {
    let nextCrud: Record<IspPrivilegeKey, ModuleCrudAccess>;
    if (preset === 'all') {
      nextCrud = buildFullModuleCrud(true);
    } else if (preset === 'none') {
      nextCrud = buildFullModuleCrud(false);
    } else if (preset === 'role-default') {
      nextCrud = buildDefaultModuleCrudByBranchRole(userProfile.branchRole);
    } else {
      const current = buildModuleCrudMap(userProfile);
      nextCrud = {} as Record<IspPrivilegeKey, ModuleCrudAccess>;
      for (const m of ISP_PRIVILEGE_META) {
        if (preset === 'view-only') {
          nextCrud[m.key] = { view: true, add: false, edit: false, delete: false };
        } else {
          nextCrud[m.key] = { ...current[m.key], delete: false };
        }
      }
    }
    applyCrudMapToUser(userProfile, nextCrud);
    flash(`Updated ${preset.replace('-', ' ')} privileges for ${userProfile.displayName}.`);
  }

  function handleBulkCrudInModal(preset: 'all' | 'view-only' | 'no-delete' | 'none' | 'role-default') {
    if (!privModal) return;
    let nextCrud: Record<IspPrivilegeKey, ModuleCrudAccess>;
    if (preset === 'all') {
      nextCrud = buildFullModuleCrud(true);
    } else if (preset === 'none') {
      nextCrud = buildFullModuleCrud(false);
    } else if (preset === 'role-default') {
      nextCrud = buildDefaultModuleCrudByBranchRole(privModal.branchRole);
    } else {
      const current = buildModuleCrudMap(privModal);
      nextCrud = {} as Record<IspPrivilegeKey, ModuleCrudAccess>;
      for (const m of ISP_PRIVILEGE_META) {
        if (preset === 'view-only') {
          nextCrud[m.key] = { view: true, add: false, edit: false, delete: false };
        } else {
          nextCrud[m.key] = { ...current[m.key], delete: false };
        }
      }
    }
    setPrivModal({
      ...privModal,
      permissions: syncPermissionsFromCrud(nextCrud),
      moduleCrud: nextCrud,
    });
  }

  function handleSaveServer(e: React.FormEvent) {
    e.preventDefault();
    const updated = { ...srvForm, updatedAt: nowTimestampString() };
    setSrvForm(updated);
    onSaveRadiusServer(updated);
    flash('Saved global RADIUS Server settings.');
  }

  function handleSubmitWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!walletBranch) return;
    const amt = Math.max(1, Number(walletAmount) || 0);
    onWalletTransaction({
      branchId: walletBranch.id,
      type: walletType,
      amount: amt,
      reference: walletRef.trim() || `${walletType}-${Date.now()}`,
    });
    setWalletBranch(null);
    flash(`${walletType} of ${formatMoney(amt, currency)} applied to ${walletBranch.name}.`);
  }

  function handleSubmitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferFromId || !transferToId || transferFromId === transferToId) {
      flash('Select two different branches/resellers for balance transfer.');
      return;
    }
    const amt = Math.max(1, Number(transferAmount) || 0);
    onTransferBranchBalance({
      fromBranchId: transferFromId,
      toBranchId: transferToId,
      amount: amt,
      reference: transferRef.trim() || `XFER-${Date.now()}`,
    });
    setShowTransferModal(false);
    flash(`Transferred ${formatMoney(amt, currency)} between accounts.`);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'branch') onDeleteBranch(deleteTarget.id);
    if (deleteTarget.kind === 'nas') onDeleteNasEntry(deleteTarget.id);
    if (deleteTarget.kind === 'priv') onDeleteUserPrivilege(deleteTarget.id);
    setDeleteTarget(null);
  }

  const totalWallet = branches.reduce((s, b) => s + b.walletBalance, 0);

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Branch / Reseller RADIUS, NAS &amp; User Privileges
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Link NAS routers across all brands to your RADIUS server, manage branch/reseller prepaid wallets &amp; transfers, and control user privileges across every ISP module.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canManageResellers}
            onClick={() => {
              setSubView('nas');
              openNewNas();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add PPPoE / IPoE Server
          </button>
          <button
            type="button"
            disabled={!canManageResellers}
            onClick={handleAddStaffClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Staff User
          </button>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['branches', `Branches & Wallets (${branches.length})`],
                ['nas', `NAS & RADIUS Server (${nasEntries.length})`],
                ['export', 'Multi-Brand RADIUS Export'],
                ['privileges', `User Privileges (${userPrivileges.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubView(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                  subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Branches &amp; Resellers</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {branches.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Linked NAS Devices</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {nasEntries.filter((n) => n.status === 'Active').length} / {nasEntries.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Combined Prepaid Wallet</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatMoney(totalWallet, currency)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Primary RADIUS</div>
          <div className="mt-1 text-sm font-semibold font-mono text-slate-900 tabular-nums">
            {srvForm.primaryIp}:{srvForm.authPort}
          </div>
        </div>
      </div>

      {toastNote && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span>{toastNote}</span>
          <button type="button" onClick={() => setToastNote(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!canManageResellers && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Read-only view: Your role does not include &ldquo;Branch RADIUS &amp; Wallet&rdquo; management permissions.
        </div>
      )}

      {/* TAB 1: BRANCHES & RESELLERS + WALLETS */}
      {subView === 'branches' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Branch &amp; Reseller Accounts</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canManageResellers || branches.length < 2}
                onClick={() => {
                  setTransferFromId(branches[0]?.id ?? '');
                  setTransferToId(branches[1]?.id ?? '');
                  setShowTransferModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transfer Balance
              </button>
              <button
                type="button"
                disabled={!canManageResellers}
                onClick={openNewBranch}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Branch / Reseller
              </button>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Branch / Reseller</th>
                    <th className="px-4 py-2.5 font-medium">Zone &amp; VLAN</th>
                    <th className="px-4 py-2.5 font-medium">PPPoE Pool</th>
                    <th className="px-4 py-2.5 font-medium text-right">Wallet</th>
                    <th className="px-4 py-2.5 font-medium text-right">Subs</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {branches.map((br) => (
                    <tr key={br.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{br.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {br.code} · {br.kind} · {br.commissionPercent}% comm
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        <div>{br.cityZone}</div>
                        <div className="text-[11px] font-mono text-slate-500">VLAN {br.vlanRange}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">
                        {br.pppoePoolCidr}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatMoney(br.walletBalance, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 whitespace-nowrap tabular-nums">
                        {br.activeSubscribers} / {br.maxSubscribers}
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold whitespace-nowrap ${
                          br.status === 'Active' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {br.status}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canManageResellers}
                            onClick={() => {
                              setWalletBranch(br);
                              setWalletType('Top-Up');
                              setWalletAmount('5000');
                              setWalletRef('ESEWA-TOPUP');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded disabled:opacity-40 cursor-pointer"
                          >
                            <Wallet className="w-3 h-3" />
                            Recharge
                          </button>
                          <button
                            type="button"
                            disabled={!canManageResellers}
                            onClick={() => {
                              setIsNewBranch(false);
                              setBranchModal({ ...br });
                            }}
                            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
                            aria-label={`Edit ${br.name}`}
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={!canManageResellers || branches.length <= 1}
                            onClick={() =>
                              setDeleteTarget({ kind: 'branch', id: br.id, label: br.name })
                            }
                            className="p-1.5 text-red-700 hover:bg-red-50 border border-red-200 rounded disabled:opacity-40 cursor-pointer"
                            aria-label={`Delete ${br.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Wallet Ledger */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
              Branch &amp; Reseller Wallet Recharge / Transfer Ledger
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2 font-medium">Timestamp</th>
                    <th className="px-4 py-2 font-medium">Account</th>
                    <th className="px-4 py-2 font-medium">Type</th>
                    <th className="px-4 py-2 font-medium">Reference</th>
                    <th className="px-4 py-2 font-medium text-right">Amount</th>
                    <th className="px-4 py-2 font-medium text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {walletLedger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        No wallet transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    walletLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                          {entry.timestamp}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {entry.branchName}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-semibold whitespace-nowrap ${
                            entry.type === 'Deduction' ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {entry.type}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-slate-600 whitespace-nowrap">
                          {entry.reference}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {entry.type === 'Deduction' ? '-' : '+'}
                          {formatMoney(entry.amount, currency)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMoney(entry.balanceAfter, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ADD NAS TO LINK RADIUS SERVER */}
      {subView === 'nas' && (
        <div className="space-y-6">
          {/* Global RADIUS Server Config */}
          <form
            onSubmit={handleSaveServer}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Global RADIUS Server Settings
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure your FreeRADIUS / AAA server IP, ports, and CoA settings. Every NAS entry links directly to these values.
                </p>
              </div>
              <button
                type="submit"
                disabled={!canManageResellers}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save RADIUS Settings
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Server Name</span>
                <input
                  value={srvForm.name}
                  onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Primary RADIUS IP</span>
                <input
                  value={srvForm.primaryIp}
                  onChange={(e) => setSrvForm({ ...srvForm, primaryIp: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Secondary / Backup IP</span>
                <input
                  value={srvForm.secondaryIp}
                  onChange={(e) => setSrvForm({ ...srvForm, secondaryIp: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">SQL Database Name</span>
                <input
                  value={srvForm.sqlDatabaseName}
                  onChange={(e) => setSrvForm({ ...srvForm, sqlDatabaseName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Auth Port</span>
                <input
                  type="number"
                  value={srvForm.authPort}
                  onChange={(e) => setSrvForm({ ...srvForm, authPort: Number(e.target.value) || 1812 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Accounting Port</span>
                <input
                  type="number"
                  value={srvForm.acctPort}
                  onChange={(e) => setSrvForm({ ...srvForm, acctPort: Number(e.target.value) || 1813 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">CoA / Disconnect Port</span>
                <input
                  type="number"
                  value={srvForm.coaPort}
                  onChange={(e) => setSrvForm({ ...srvForm, coaPort: Number(e.target.value) || 3799 })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Interim Update (sec)</span>
                <input
                  type="number"
                  value={srvForm.interimIntervalSec}
                  onChange={(e) =>
                    setSrvForm({ ...srvForm, interimIntervalSec: Number(e.target.value) || 300 })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={srvForm.enableCoaDisconnect}
                  onChange={(e) => setSrvForm({ ...srvForm, enableCoaDisconnect: e.target.checked })}
                />
                Enable CoA / DM instant suspend &amp; speed change
              </label>
              <label className="inline-flex items-center gap-2">
                <span>Secret Placeholder (keep real secret on server/router):</span>
                <input
                  value={srvForm.sharedSecretPlaceholder}
                  onChange={(e) =>
                    setSrvForm({ ...srvForm, sharedSecretPlaceholder: e.target.value })
                  }
                  className="px-2.5 py-1 border border-slate-300 rounded font-mono text-xs"
                />
              </label>
            </div>
          </form>

          {/* Linked NAS Registry */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Router className="w-4 h-4 text-slate-500" />
                NAS Devices Linked to RADIUS Server
              </div>
              <button
                type="button"
                disabled={!canManageResellers}
                onClick={openNewNas}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add PPPoE / IPoE Server
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">NAS Name</th>
                    <th className="px-4 py-2.5 font-medium">IP / Vendor</th>
                    <th className="px-4 py-2.5 font-medium">PPPoE / IPoE Server</th>
                    <th className="px-4 py-2.5 font-medium">NAS User &amp; Password</th>
                    <th className="px-4 py-2.5 font-medium">Branch</th>
                    <th className="px-4 py-2.5 font-medium">Ports (A/Acct/CoA)</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {nasEntries.map((nas) => {
                    const br = branches.find((b) => b.id === nas.branchId);
                    const isPicked = selectedNas?.id === nas.id;
                    const showPwd = Boolean(revealedNasRowIds[nas.id]);
                    return (
                      <tr
                        key={nas.id}
                        className={isPicked ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{nas.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{nas.shortname}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono text-slate-800">{nas.ipAddress}</div>
                          <div className="text-[11px] font-mono text-slate-500">{nas.vendor}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1">
                              {nas.pppoeEnabled && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  PPPoE
                                </span>
                              )}
                              {nas.ipoeEnabled && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                                  IPoE
                                </span>
                              )}
                              {!nas.pppoeEnabled && !nas.ipoeEnabled && (
                                <span className="text-slate-400">Mgmt / AAA Only</span>
                              )}
                            </div>
                            {nas.pppoeEnabled && (
                              <div className="text-[11px] font-mono text-slate-600">
                                PPPoE: {nas.pppoeInterface || '—'} · {nas.pppoePoolCidr || '—'}
                              </div>
                            )}
                            {nas.ipoeEnabled && (
                              <div className="text-[11px] font-mono text-blue-700">
                                IPoE: {nas.ipoeInterface || '—'} · {nas.ipoeAuthMode || 'DHCP Opt 82'}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono text-slate-800">
                            {nas.nasUsername || '—'}{' '}
                            {nas.apiPort ? <span className="text-[10px] text-slate-400">:{nas.apiPort}</span> : null}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600 mt-0.5">
                            <span>
                              {nas.nasPassword
                                ? showPwd
                                  ? nas.nasPassword
                                  : '••••••••'
                                : 'No password set'}
                            </span>
                            {nas.nasPassword && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedNasRowIds((prev) => ({
                                    ...prev,
                                    [nas.id]: !prev[nas.id],
                                  }))
                                }
                                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                aria-label="Toggle NAS password visibility"
                              >
                                {showPwd ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {br?.name || 'All Branches'}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {nas.authPort}/{nas.acctPort}/{nas.coaPort}
                        </td>
                        <td
                          className={`px-4 py-3 font-semibold whitespace-nowrap ${
                            nas.status === 'Active' ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {nas.status}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedNasId(nas.id);
                                setNasScriptTab(nas.pppoeEnabled ? 'pppoeServerCli' : nas.ipoeEnabled ? 'ipoeServerCli' : 'vendorCli');
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-800 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              CLI Scripts
                            </button>
                            <button
                              type="button"
                              disabled={!canManageResellers}
                              onClick={() => {
                                setIsNewNas(false);
                                setShowNasPwd(false);
                                setShowNasSecret(false);
                                setNasModal({ ...nas });
                              }}
                              className="p-1.5 text-slate-600 border border-slate-200 hover:text-slate-900 rounded disabled:opacity-40 cursor-pointer"
                              aria-label={`Edit ${nas.name}`}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={!canManageResellers}
                              onClick={() =>
                                setDeleteTarget({ kind: 'nas', id: nas.id, label: nas.name })
                              }
                              className="p-1.5 text-red-700 border border-red-200 hover:bg-red-50 rounded disabled:opacity-40 cursor-pointer"
                              aria-label={`Delete ${nas.name}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Generated NAS & PPPoE Server Link Script Viewer */}
          {selectedNas && nasLinkScripts && (
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">
                    Config for {selectedNas.name}:
                  </span>
                  {(
                    [
                      ['pppoeServerCli', 'PPPoE Server CLI'],
                      ['ipoeServerCli', 'IPoE Server (DHCP / Opt 82) CLI'],
                      ['vendorCli', `${selectedNas.vendor} RADIUS CLI`],
                      ['clientsConf', 'clients.conf'],
                      ['freeradiusSql', 'FreeRADIUS SQL'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setNasScriptTab(id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                        nasScriptTab === id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText('nas-script', nasLinkScripts[nasScriptTab].join('\n'))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    {copiedId === 'nas-script' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === 'nas-script' ? 'Copied' : 'Copy'}
                  </button>
                  {(nasScriptTab === 'vendorCli' || nasScriptTab === 'pppoeServerCli' || nasScriptTab === 'ipoeServerCli') && (
                    <button
                      type="button"
                      disabled={!canManageResellers}
                      onClick={() =>
                        onPushScriptToDevice(
                          nasScriptTab === 'pppoeServerCli'
                            ? `PPPoE Server Setup (${selectedNas.shortname})`
                            : nasScriptTab === 'ipoeServerCli'
                              ? `IPoE Server Setup (${selectedNas.shortname})`
                              : `Link NAS ${selectedNas.shortname} to RADIUS`,
                          nasLinkScripts[nasScriptTab]
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded cursor-pointer"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      Push to {activeDevice.hostname}
                    </button>
                  )}
                </div>
              </div>
              <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                {nasLinkScripts[nasScriptTab].join('\n')}
              </pre>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: MULTI-BRAND RADIUS EXPORT */}
      {subView === 'export' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Branch / Reseller</span>
              <select
                value={exportBranchId}
                onChange={(e) => setExportBranchId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Vendor / Platform</span>
              <select
                value={exportVendor}
                onChange={(e) => setExportVendor(e.target.value as RadiusVendorTarget)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {RADIUS_VENDOR_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">RADIUS Secret Placeholder</span>
              <input
                value={secretPlaceholder}
                onChange={(e) => setSecretPlaceholder(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>
          </div>
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void copyText('radius-export', exportScriptLines.join('\n'))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
            >
              {copiedId === 'radius-export' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'radius-export' ? 'Copied' : 'Copy Script'}
            </button>
            <button
              type="button"
              onClick={() => {
                const ext = RADIUS_VENDOR_OPTIONS.find((v) => v.id === exportVendor)?.extension ?? 'txt';
                downloadTextFile(
                  `radius-${exportBranch?.code || 'branch'}-${exportVendor}.${ext}`,
                  exportScriptLines.join('\n')
                );
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              disabled={!canManageResellers}
              onClick={() =>
                onPushScriptToDevice(
                  `Branch RADIUS: ${exportBranch?.code || ''} (${exportVendor})`,
                  exportScriptLines
                )
              }
              className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
              Push to {activeDevice.hostname}
            </button>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {exportScriptLines.join('\n')}
          </pre>
        </section>
      )}

      {/* TAB 4: USER PRIVILEGES ACROSS ALL ISP SECTIONS (VIEW / ADD / EDIT / DELETE) */}
      {subView === 'privileges' && (() => {
        const selectedUser =
          userPrivileges.find((u) => u.id === selectedPrivId) ?? userPrivileges[0] ?? null;
        const selectedCrudMap = selectedUser ? buildModuleCrudMap(selectedUser) : null;
        const isSuperLocked = selectedUser?.branchRole === 'hq_super_admin';

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  User Privileges Across All ISP Modules (View / Add / Edit / Delete)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any user below to toggle exact <strong>View</strong>, <strong>Add</strong>, <strong>Edit</strong>, and <strong>Delete</strong> access for every ISP module.
                </p>
              </div>
              <button
                type="button"
                disabled={!canManageResellers}
                onClick={() => openNewPrivilege('noc_engineer')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add Staff User
              </button>
            </div>

            {/* Compact Overview Matrix */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-medium whitespace-nowrap">User / Role</th>
                      <th className="px-3 py-2.5 font-medium whitespace-nowrap">Branch</th>
                      <th className="px-3 py-2.5 font-medium whitespace-nowrap">Status</th>
                      {ISP_PRIVILEGE_META.map((m) => (
                        <th key={m.key} className="px-2 py-2.5 font-medium text-center" title={`${m.label} — ${m.description}`}>
                          {m.label.split(' ')[0]}
                        </th>
                      ))}
                      <th className="px-3 py-2.5 font-medium text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {userPrivileges.map((u) => {
                      const br =
                        u.branchId === 'all'
                          ? 'All'
                          : branches.find((b) => b.id === u.branchId)?.code ?? u.branchId;
                      const isSelected = selectedUser?.id === u.id;
                      return (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedPrivId(u.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-red-50/60' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-900 text-xs">{u.displayName}</div>
                            <div className="text-[10px] font-mono text-slate-500">
                              {u.handle} · {BRANCH_ROLE_LABELS[u.branchRole]}
                            </div>
                          </td>
                          <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {br}
                          </td>
                          <td
                            className="px-3 py-3 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              disabled={!canManageResellers || u.branchRole === 'hq_super_admin'}
                              title={
                                u.branchRole === 'hq_super_admin'
                                  ? 'HQ Super Admin stays active'
                                  : `Click to mark ${u.status === 'Active' ? 'Suspended' : 'Active'}`
                              }
                              onClick={() => {
                                const nextStatus = u.status === 'Active' ? 'Suspended' : 'Active';
                                onSaveUserPrivilege(
                                  {
                                    ...u,
                                    status: nextStatus,
                                    updatedAt: nowTimestampString(),
                                  },
                                  false
                                );
                                flash(`${u.displayName} marked ${nextStatus}.`);
                              }}
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded border cursor-pointer disabled:cursor-default disabled:opacity-80 ${
                                u.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                              }`}
                            >
                              {u.status}
                            </button>
                          </td>
                          {ISP_PRIVILEGE_META.map((m) => {
                            const crud = getEffectiveModuleCrud(u, m.key);
                            return (
                              <td key={m.key} className="px-1.5 py-3 text-center">
                                <div className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold">
                                  {PRIVILEGE_ACTIONS.map((a) => (
                                    <span
                                      key={a.key}
                                      title={`${m.label} — ${a.label}: ${crud[a.key] ? 'Allowed' : 'Denied'}`}
                                      className={`w-3.5 h-4 inline-flex items-center justify-center rounded-xs ${
                                        crud[a.key]
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 text-slate-400'
                                      }`}
                                    >
                                      {a.short}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            );
                          })}
                          <td
                            className="px-3 py-3 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={!canManageResellers}
                                onClick={() => {
                                  const crud = buildModuleCrudMap(u);
                                  setIsNewPriv(false);
                                  setPrivModal({
                                    ...u,
                                    permissions: syncPermissionsFromCrud(crud),
                                    moduleCrud: crud,
                                  });
                                }}
                                title="Edit user profile & V/A/E/D privileges"
                                className="p-1.5 text-slate-600 border border-slate-200 hover:text-slate-900 rounded cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={!canManageResellers || u.branchRole === 'hq_super_admin'}
                                onClick={() =>
                                  setDeleteTarget({ kind: 'priv', id: u.id, label: u.displayName })
                                }
                                title="Delete user privilege profile"
                                className="p-1.5 text-red-700 border border-red-200 hover:bg-red-50 rounded disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                <span>Legend: <strong className="font-mono text-slate-700">V</strong> = View · <strong className="font-mono text-slate-700">A</strong> = Add · <strong className="font-mono text-slate-700">E</strong> = Edit · <strong className="font-mono text-slate-700">D</strong> = Delete</span>
                <span>Click any row to edit live module rights below</span>
              </div>
            </section>

            {/* Live Selected User Granular CRUD Permission Panel */}
            {selectedUser && selectedCrudMap && (
              <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Access Matrix: {selectedUser.displayName}{' '}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        ({selectedUser.handle} · {BRANCH_ROLE_LABELS[selectedUser.branchRole]})
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isSuperLocked
                        ? 'HQ Super Admin always keeps full View, Add, Edit, and Delete access.'
                        : 'Turning off View clears Add/Edit/Delete. Enabling Add, Edit, or Delete turns on View automatically.'}
                    </p>
                  </div>

                  {!isSuperLocked && canManageResellers && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleBulkCrudForUser(selectedUser, 'all')}
                        className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 font-medium cursor-pointer"
                      >
                        Allow All
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkCrudForUser(selectedUser, 'view-only')}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                      >
                        View Only
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkCrudForUser(selectedUser, 'no-delete')}
                        className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-medium cursor-pointer"
                      >
                        Remove Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkCrudForUser(selectedUser, 'role-default')}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
                      >
                        Role Default
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkCrudForUser(selectedUser, 'none')}
                        className="px-2.5 py-1 rounded border border-red-200 bg-red-50 text-red-800 hover:bg-red-100 font-medium cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-5 py-2.5 font-medium">ISP Module</th>
                        {PRIVILEGE_ACTIONS.map((action) => (
                          <th key={action.key} className="px-4 py-2.5 font-medium text-center w-24">
                            {action.label}
                          </th>
                        ))}
                        <th className="px-4 py-2.5 font-medium text-right w-32">Quick Row</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ISP_PRIVILEGE_META.map((m) => {
                        const crud = selectedCrudMap[m.key];
                        const allOn = crud.view && crud.add && crud.edit && crud.delete;
                        return (
                          <tr key={m.key} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3">
                              <div className="font-semibold text-slate-900">{m.label}</div>
                              <div className="text-[11px] text-slate-500">{m.description}</div>
                            </td>
                            {PRIVILEGE_ACTIONS.map((action) => {
                              const checked = crud[action.key];
                              return (
                                <td key={action.key} className="px-4 py-3 text-center">
                                  <button
                                    type="button"
                                    disabled={!canManageResellers || isSuperLocked}
                                    onClick={() => {
                                      const nextCrud = {
                                        ...selectedCrudMap,
                                        [m.key]: toggleModuleCrudAction(crud, action.key),
                                      };
                                      applyCrudMapToUser(selectedUser, nextCrud);
                                    }}
                                    aria-label={`${action.label} ${m.label} for ${selectedUser.displayName}`}
                                    className={`w-7 h-7 rounded border inline-flex items-center justify-center cursor-pointer disabled:opacity-60 transition-colors ${
                                      checked
                                        ? action.key === 'delete'
                                          ? 'bg-red-700 border-red-800 text-white'
                                          : 'bg-emerald-600 border-emerald-700 text-white'
                                        : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              );
                            })}
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!canManageResellers || isSuperLocked}
                                onClick={() => {
                                  const nextCrud = {
                                    ...selectedCrudMap,
                                    [m.key]: allOn
                                      ? { view: false, add: false, edit: false, delete: false }
                                      : { view: true, add: true, edit: true, delete: true },
                                  };
                                  applyCrudMapToUser(selectedUser, nextCrud);
                                }}
                                className="text-[11px] font-medium text-slate-700 hover:text-slate-950 border border-slate-300 rounded px-2 py-1 bg-white hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                              >
                                {allOn ? 'Deny All' : 'Full Access'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        );
      })()}

      {/* BRANCH ADD/EDIT MODAL */}
      {branchModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setBranchModal(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!branchModal.name.trim()) return;
              onSaveBranch(branchModal, isNewBranch);
              setBranchModal(null);
              flash(`Saved ${branchModal.name}.`);
            }}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewBranch ? 'Add Branch / Reseller' : `Edit ${branchModal.name}`}
              </h3>
              <button type="button" onClick={() => setBranchModal(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Name *</span>
                <input required value={branchModal.name} onChange={(e) => setBranchModal({ ...branchModal, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Code</span>
                <input required value={branchModal.code} onChange={(e) => setBranchModal({ ...branchModal, code: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Account Type</span>
                <select value={branchModal.kind} onChange={(e) => setBranchModal({ ...branchModal, kind: e.target.value as 'Branch' | 'Reseller' })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  <option value="Branch">Branch</option>
                  <option value="Reseller">Reseller</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">City / Zone</span>
                <input value={branchModal.cityZone} onChange={(e) => setBranchModal({ ...branchModal, cityZone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Contact Phone</span>
                <input value={branchModal.contactPhone} onChange={(e) => setBranchModal({ ...branchModal, contactPhone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Contact Email</span>
                <input value={branchModal.contactEmail} onChange={(e) => setBranchModal({ ...branchModal, contactEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">VLAN Range</span>
                <input value={branchModal.vlanRange} onChange={(e) => setBranchModal({ ...branchModal, vlanRange: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">PPPoE Pool CIDR</span>
                <input value={branchModal.pppoePoolCidr} onChange={(e) => setBranchModal({ ...branchModal, pppoePoolCidr: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">NAS Identifier</span>
                <input value={branchModal.nasIdentifier} onChange={(e) => setBranchModal({ ...branchModal, nasIdentifier: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Credit Limit ({currency})</span>
                <input type="number" value={branchModal.creditLimit} onChange={(e) => setBranchModal({ ...branchModal, creditLimit: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Commission (%)</span>
                <input type="number" min={0} max={90} value={branchModal.commissionPercent} onChange={(e) => setBranchModal({ ...branchModal, commissionPercent: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Max Subscribers</span>
                <input type="number" value={branchModal.maxSubscribers} onChange={(e) => setBranchModal({ ...branchModal, maxSubscribers: Number(e.target.value) || 100 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Status</span>
                <select value={branchModal.status} onChange={(e) => setBranchModal({ ...branchModal, status: e.target.value as 'Active' | 'Suspended' })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBranchModal(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Save Account</button>
            </div>
          </form>
        </div>
      )}

      {/* WALLET RECHARGE MODAL */}
      {walletBranch && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setWalletBranch(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitWallet}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Recharge / Adjust Wallet — {walletBranch.name}
            </h3>
            <div className="text-xs text-slate-600">
              Current Balance: <strong className="font-mono text-slate-900">{formatMoney(walletBranch.walletBalance, currency)}</strong>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Transaction Type</span>
                <select value={walletType} onChange={(e) => setWalletType(e.target.value as 'Top-Up' | 'Deduction' | 'Commission')} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  <option value="Top-Up">Top-Up / Recharge</option>
                  <option value="Commission">Commission Credit</option>
                  <option value="Deduction">Deduction</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Amount ({currency})</span>
                <input required type="number" min={1} value={walletAmount} onChange={(e) => setWalletAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Payment Reference (eSewa / Khalti / Bank)</span>
                <input value={walletRef} onChange={(e) => setWalletRef(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setWalletBranch(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer">Apply Transaction</button>
            </div>
          </form>
        </div>
      )}

      {/* BRANCH BALANCE TRANSFER MODAL */}
      {showTransferModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setShowTransferModal(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitTransfer}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Transfer Prepaid Balance Between Branches / Resellers
            </h3>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">From Account</span>
                <select value={transferFromId} onChange={(e) => setTransferFromId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({formatMoney(b.walletBalance, currency)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">To Account</span>
                <select value={transferToId} onChange={(e) => setTransferToId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({formatMoney(b.walletBalance, currency)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Amount ({currency})</span>
                <input required type="number" min={1} value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Reference Note</span>
                <input value={transferRef} onChange={(e) => setTransferRef(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTransferModal(false)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">Confirm Transfer</button>
            </div>
          </form>
        </div>
      )}

      {/* NAS & PPPoE SERVER ADD/EDIT MODAL */}
      {nasModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setNasModal(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!nasModal.name.trim() || !nasModal.ipAddress.trim()) return;
              onSaveNasEntry(nasModal, isNewNas);
              setSelectedNasId(nasModal.id);
              setNasScriptTab(
                nasModal.pppoeEnabled
                  ? 'pppoeServerCli'
                  : nasModal.ipoeEnabled
                    ? 'ipoeServerCli'
                    : 'vendorCli'
              );
              setNasModal(null);
              flash(`Saved PPPoE / IPoE Server "${nasModal.name}".`);
            }}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewNas ? 'Add PPPoE / IPoE Server (NAS)' : `Edit PPPoE / IPoE Server — ${nasModal.name}`}
              </h3>
              <button type="button" onClick={() => setNasModal(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">NAS Name *</span>
                <input required value={nasModal.name} onChange={(e) => setNasModal({ ...nasModal, name: e.target.value })} placeholder="e.g., Pokhara CCR2116 PPPoE NAS" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Shortname *</span>
                <input required value={nasModal.shortname} onChange={(e) => setNasModal({ ...nasModal, shortname: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">NAS IP / Loopback *</span>
                <input required value={nasModal.ipAddress} onChange={(e) => setNasModal({ ...nasModal, ipAddress: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Brand / CLI Dialect</span>
                <select value={nasModal.vendor} onChange={(e) => setNasModal({ ...nasModal, vendor: e.target.value as RadiusVendorTarget })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {RADIUS_VENDOR_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Assigned Branch / Reseller</span>
                <select value={nasModal.branchId} onChange={(e) => setNasModal({ ...nasModal, branchId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Link Fleet Device</span>
                <select
                  value={nasModal.linkedDeviceId ?? ''}
                  onChange={(e) => {
                    const dev = devices.find((d) => d.id === e.target.value);
                    setNasModal({
                      ...nasModal,
                      linkedDeviceId: e.target.value || undefined,
                      ipAddress: dev?.ipAddress || nasModal.ipAddress,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value="">External / Custom Device</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>{d.vendor} · {d.hostname} ({d.ipAddress})</option>
                  ))}
                </select>
              </label>

              {/* NAS User & Password + RADIUS Secret */}
              <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <KeyRound className="w-3.5 h-3.5 text-red-700" />
                    NAS Login Credentials (User, Password &amp; Secret)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNasModal({ ...nasModal, nasPassword: generateStrongNasPassword() });
                      setShowNasPwd(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Generate Password
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="font-medium text-slate-700">NAS Username *</span>
                    <input
                      value={nasModal.nasUsername ?? ''}
                      onChange={(e) => setNasModal({ ...nasModal, nasUsername: e.target.value })}
                      placeholder="e.g., pppoe_admin"
                      autoComplete="off"
                      className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-slate-700">NAS Password</span>
                    <div className="relative">
                      <input
                        type={showNasPwd ? 'text' : 'password'}
                        value={nasModal.nasPassword ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, nasPassword: e.target.value })}
                        placeholder="Enter router password"
                        autoComplete="new-password"
                        className="w-full pl-3 pr-9 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNasPwd((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="Toggle NAS password"
                      >
                        {showNasPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-slate-700">API / SSH Port</span>
                    <input
                      type="number"
                      value={nasModal.apiPort ?? (nasModal.vendor === 'mikrotik-ros' ? 8728 : 22)}
                      onChange={(e) => setNasModal({ ...nasModal, apiPort: Number(e.target.value) || 8728 })}
                      className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">RADIUS Shared Secret (optional override)</span>
                  <div className="relative">
                    <input
                      type={showNasSecret ? 'text' : 'password'}
                      value={nasModal.radiusSecret ?? ''}
                      onChange={(e) => setNasModal({ ...nasModal, radiusSecret: e.target.value })}
                      placeholder={nasModal.secretPlaceholder || '<RADIUS_SECRET_ENV>'}
                      autoComplete="new-password"
                      className="w-full pl-3 pr-9 py-2 border border-slate-300 bg-white rounded-md font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNasSecret((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label="Toggle RADIUS secret"
                    >
                      {showNasSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </label>
                <p className="text-[11px] text-slate-500">
                  Stored locally in your browser for CLI script generation until connected to a live RADIUS/router API server.
                </p>
              </div>

              {/* Server Mode Selector */}
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Subscriber Access Server Mode</span>
                <select
                  value={
                    nasModal.serverMode ??
                    (nasModal.pppoeEnabled && nasModal.ipoeEnabled
                      ? 'Dual (PPPoE + IPoE)'
                      : nasModal.ipoeEnabled
                        ? 'IPoE'
                        : nasModal.pppoeEnabled
                          ? 'PPPoE'
                          : 'Mgmt AAA')
                  }
                  onChange={(e) => {
                    const mode = e.target.value as 'PPPoE' | 'IPoE' | 'Dual (PPPoE + IPoE)' | 'Mgmt AAA';
                    setNasModal({
                      ...nasModal,
                      serverMode: mode,
                      pppoeEnabled: mode === 'PPPoE' || mode === 'Dual (PPPoE + IPoE)',
                      ipoeEnabled: mode === 'IPoE' || mode === 'Dual (PPPoE + IPoE)',
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-medium"
                >
                  <option value="Dual (PPPoE + IPoE)">Dual Stack Access (PPPoE + IPoE Server)</option>
                  <option value="PPPoE">PPPoE Server Only</option>
                  <option value="IPoE">IPoE Server Only (DHCP Option 82 / MAC Auth)</option>
                  <option value="Mgmt AAA">Management / AAA Only</option>
                </select>
              </label>

              {/* PPPoE Server Parameters */}
              <div className="sm:col-span-2 rounded-lg border border-slate-200 p-3.5 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(nasModal.pppoeEnabled)}
                    onChange={(e) => setNasModal({ ...nasModal, pppoeEnabled: e.target.checked })}
                  />
                  Enable PPPoE Server Configuration on this NAS
                </label>
                {nasModal.pppoeEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">PPPoE Service Name</span>
                      <input
                        value={nasModal.pppoeServiceName ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, pppoeServiceName: e.target.value })}
                        placeholder="pppoe-isp-main"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Interface / VLAN</span>
                      <input
                        value={nasModal.pppoeInterface ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, pppoeInterface: e.target.value })}
                        placeholder="vlan100-pppoe"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">IP Pool CIDR</span>
                      <input
                        value={nasModal.pppoePoolCidr ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, pppoePoolCidr: e.target.value })}
                        placeholder="100.64.0.0/22"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Gateway / Local Address</span>
                      <input
                        value={nasModal.pppoeGateway ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, pppoeGateway: e.target.value })}
                        placeholder="100.64.0.1"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-medium text-slate-700">DNS Servers</span>
                      <input
                        value={nasModal.pppoeDns ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, pppoeDns: e.target.value })}
                        placeholder="1.1.1.1,8.8.8.8"
                        className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* IPoE Server Parameters */}
              <div className="sm:col-span-2 rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-blue-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(nasModal.ipoeEnabled)}
                    onChange={(e) => setNasModal({ ...nasModal, ipoeEnabled: e.target.checked })}
                  />
                  Enable IPoE Server (DHCP / Option 82 / MAC Auth) on this NAS
                </label>
                {nasModal.ipoeEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">IPoE Auth Mode</span>
                      <select
                        value={nasModal.ipoeAuthMode ?? 'DHCP Option 82'}
                        onChange={(e) =>
                          setNasModal({
                            ...nasModal,
                            ipoeAuthMode: e.target.value as 'DHCP Option 82' | 'MAC Auth (RADIUS)' | 'Static Binding',
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md"
                      >
                        <option value="DHCP Option 82">DHCP Option 82</option>
                        <option value="MAC Auth (RADIUS)">MAC Auth (RADIUS)</option>
                        <option value="Static Binding">Static Binding</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">IPoE Interface / VLAN</span>
                      <input
                        value={nasModal.ipoeInterface ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, ipoeInterface: e.target.value })}
                        placeholder="vlan200-ipoe"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Lease Time</span>
                      <input
                        value={nasModal.ipoeLeaseTime ?? '1h'}
                        onChange={(e) => setNasModal({ ...nasModal, ipoeLeaseTime: e.target.value })}
                        placeholder="1h"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">IPoE Pool CIDR</span>
                      <input
                        value={nasModal.ipoePoolCidr ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, ipoePoolCidr: e.target.value })}
                        placeholder="100.64.16.0/22"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Gateway IP</span>
                      <input
                        value={nasModal.ipoeGateway ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, ipoeGateway: e.target.value })}
                        placeholder="100.64.16.1"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">DHCP Relay IP (optional)</span>
                      <input
                        value={nasModal.ipoeRelayIp ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, ipoeRelayIp: e.target.value })}
                        placeholder="10.254.0.10"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-3">
                      <span className="font-medium text-slate-700">IPoE DNS Servers</span>
                      <input
                        value={nasModal.ipoeDns ?? ''}
                        onChange={(e) => setNasModal({ ...nasModal, ipoeDns: e.target.value })}
                        placeholder="1.1.1.1,8.8.8.8"
                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md font-mono"
                      />
                    </label>
                  </div>
                )}
              </div>

              <label className="space-y-1">
                <span className="font-medium text-slate-700">Auth / Acct / CoA Ports</span>
                <div className="grid grid-cols-3 gap-1.5">
                  <input type="number" value={nasModal.authPort} onChange={(e) => setNasModal({ ...nasModal, authPort: Number(e.target.value) || 1812 })} className="px-2 py-2 border border-slate-300 rounded font-mono" />
                  <input type="number" value={nasModal.acctPort} onChange={(e) => setNasModal({ ...nasModal, acctPort: Number(e.target.value) || 1813 })} className="px-2 py-2 border border-slate-300 rounded font-mono" />
                  <input type="number" value={nasModal.coaPort} onChange={(e) => setNasModal({ ...nasModal, coaPort: Number(e.target.value) || 3799 })} className="px-2 py-2 border border-slate-300 rounded font-mono" />
                </div>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Status</span>
                <select value={nasModal.status} onChange={(e) => setNasModal({ ...nasModal, status: e.target.value as 'Active' | 'Disabled' })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  <option value="Active">Active</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Description</span>
                <input value={nasModal.description} onChange={(e) => setNasModal({ ...nasModal, description: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNasModal(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Save PPPoE / IPoE Server</button>
            </div>
          </form>
        </div>
      )}

      {/* USER PRIVILEGE MODAL (WITH FULL VIEW / ADD / EDIT / DELETE MATRIX) */}
      {privModal && (() => {
        const modalCrudMap = buildModuleCrudMap(privModal);
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setPrivModal(null)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (!privModal.displayName.trim() || !privModal.handle.trim()) return;
                const finalizedCrud = buildModuleCrudMap(privModal);
                const mappedBaseRole = mapBranchRoleToBaseRole(privModal.branchRole);
                const cleanHandle = privModal.handle.trim();
                const cleanEmail =
                  privModal.email.trim() ||
                  `${cleanHandle.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'staff'}@optiroute.local`;
                onSaveUserPrivilege(
                  {
                    ...privModal,
                    displayName: privModal.displayName.trim(),
                    handle: cleanHandle,
                    email: cleanEmail,
                    baseRole: mappedBaseRole,
                    permissions: syncPermissionsFromCrud(finalizedCrud),
                    moduleCrud: finalizedCrud,
                    updatedAt: nowTimestampString(),
                  },
                  isNewPriv
                );
                if (isNewPriv && syncToAdminOperators && onAddOperator) {
                  onAddOperator({
                    displayName: privModal.displayName.trim(),
                    email: cleanEmail,
                    role: mappedBaseRole,
                    department: staffDepartment.trim() || 'ISP Operations',
                  });
                }
                setSelectedPrivId(privModal.id);
                setPrivModal(null);
                flash(
                  isNewPriv
                    ? `Added staff user ${privModal.displayName.trim()} (${BRANCH_ROLE_LABELS[privModal.branchRole]}).`
                    : `Saved privileges for ${privModal.displayName.trim()}.`
                );
              }}
              className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {isNewPriv ? 'Add Staff User & Assign ISP Role' : `Edit Staff User — ${privModal.displayName}`}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose a staff role to auto-fill ISP module access, then fine-tune View, Add, Edit, and Delete rights below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrivModal(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Staff Name *</span>
                  <input required value={privModal.displayName} onChange={(e) => setPrivModal({ ...privModal, displayName: e.target.value })} placeholder="e.g., Sita Gurung" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Username / Handle *</span>
                  <input required value={privModal.handle} onChange={(e) => setPrivModal({ ...privModal, handle: e.target.value })} placeholder="e.g., sita.noc" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Staff Role in ISP Module</span>
                  <select
                    value={privModal.branchRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as BranchRoleId;
                      const nextCrud = buildDefaultModuleCrudByBranchRole(nextRole);
                      setPrivModal({
                        ...privModal,
                        branchRole: nextRole,
                        baseRole: mapBranchRoleToBaseRole(nextRole),
                        permissions: syncPermissionsFromCrud(nextCrud),
                        moduleCrud: nextCrud,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {(Object.keys(BRANCH_ROLE_LABELS) as BranchRoleId[]).map((r) => (
                      <option key={r} value={r}>{BRANCH_ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Branch Scope</span>
                  <select value={privModal.branchId} onChange={(e) => setPrivModal({ ...privModal, branchId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                    <option value="all">All Branches</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Account Status</span>
                  <select
                    value={privModal.status}
                    onChange={(e) =>
                      setPrivModal({
                        ...privModal,
                        status: e.target.value as 'Active' | 'Suspended',
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Department</span>
                  <input
                    value={staffDepartment}
                    onChange={(e) => setStaffDepartment(e.target.value)}
                    placeholder="e.g., NOC Team, Billing Desk"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-medium text-slate-700">Email</span>
                  <input type="email" value={privModal.email} onChange={(e) => setPrivModal({ ...privModal, email: e.target.value })} placeholder="staff@yourisp.com.np" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Phone</span>
                  <input value={privModal.phone} onChange={(e) => setPrivModal({ ...privModal, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
              </div>

              {isNewPriv && onAddOperator && (
                <label className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncToAdminOperators}
                    onChange={(e) => setSyncToAdminOperators(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-red-700 cursor-pointer"
                  />
                  <span>
                    <strong className="text-slate-900">Also add to Admin &amp; Role Privileges list</strong>
                    <span className="block text-[11px] text-slate-500 mt-0.5">
                      Creates an operator entry in the Admin Panel mapped to{' '}
                      <span className="font-mono text-slate-700">
                        {mapBranchRoleToBaseRole(privModal.branchRole).replace('_', ' ')}
                      </span>
                      .
                    </span>
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <span className="text-xs font-semibold text-slate-800">
                  Module Access (View / Add / Edit / Delete)
                </span>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button type="button" onClick={() => handleBulkCrudInModal('all')} className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-900 font-medium cursor-pointer">Allow All</button>
                  <button type="button" onClick={() => handleBulkCrudInModal('view-only')} className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer">View Only</button>
                  <button type="button" onClick={() => handleBulkCrudInModal('no-delete')} className="px-2 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 font-medium cursor-pointer">No Delete</button>
                  <button type="button" onClick={() => handleBulkCrudInModal('role-default')} className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer">Role Default</button>
                  <button type="button" onClick={() => handleBulkCrudInModal('none')} className="px-2 py-1 rounded border border-red-200 bg-red-50 text-red-800 font-medium cursor-pointer">Clear All</button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-md overflow-hidden max-h-[300px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-medium">ISP Module</th>
                      {PRIVILEGE_ACTIONS.map((a) => (
                        <th key={a.key} className="px-3 py-2 font-medium text-center w-16">
                          {a.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ISP_PRIVILEGE_META.map((m) => {
                      const crud = modalCrudMap[m.key];
                      return (
                        <tr key={m.key} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2">
                            <div className="font-medium text-slate-900">{m.label}</div>
                            <div className="text-[10px] text-slate-500">{m.description}</div>
                          </td>
                          {PRIVILEGE_ACTIONS.map((a: { key: PrivilegeAction; short: string; label: string }) => (
                            <td key={a.key} className="px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={crud[a.key]}
                                onChange={() => {
                                  const nextCrud = {
                                    ...modalCrudMap,
                                    [m.key]: toggleModuleCrudAction(crud, a.key),
                                  };
                                  setPrivModal({
                                    ...privModal,
                                    permissions: syncPermissionsFromCrud(nextCrud),
                                    moduleCrud: nextCrud,
                                  });
                                }}
                                aria-label={`${a.label} ${m.label}`}
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPrivModal(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">
                  {isNewPriv ? 'Add Staff User' : 'Save Privileges'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              Delete {deleteTarget.kind === 'branch' ? 'Branch / Reseller' : deleteTarget.kind === 'nas' ? 'NAS Device' : 'User Profile'}?
            </h3>
            <p className="text-xs text-slate-600">
              Are you sure you want to remove <strong>{deleteTarget.label}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="button" onClick={confirmDelete} className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
