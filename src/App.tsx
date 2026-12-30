import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code2,
  Container,
  Copy,
  Cpu,
  FileText,
  GitFork,
  Globe,
  HardDrive,
  HelpCircle,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Network,
  Package,
  PhoneCall,
  Plug,
  Plus,
  Radio,
  Rocket,
  RotateCcw,
  Router,
  Save,
  Search,
  Server,
  Shield,
  ScrollText,
  ShieldAlert,
  Sliders,
  Sparkles,
  Terminal,
  Ticket,
  Trash2,
  Tv,
  UserCheck,
  Users,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import { INITIAL_DEVICES } from './data/initialDevices';
import {
  BngServiceProfile,
  CliLogEntry,
  CliMode,
  DbaProfile,
  NatRuleRecord,
  NetworkDevice,
  OntRecord,
  ServicePortRecord,
  SwitchPort,
  VlanEntry,
} from './types/network';
import { PermissionKey } from './types/rbac';
import {
  buildVlanPortToggleCli,
  executeCliCommand,
  formatTimestamp,
  getCliPrompt,
  getSaveCommand,
} from './utils/cliEngine';
import { useRbacStore } from './hooks/useRbacStore';
import { useServerAdminAuth } from './hooks/useServerAdminAuth';
import { SimpleGuiCenter } from './components/SimpleGuiCenter';
import { AdminPanel } from './components/AdminPanel';
import { ChassisView } from './components/ChassisView';
import { VlanManager } from './components/VlanManager';
import { OntManager } from './components/OntManager';
import { ProfileManager } from './components/ProfileManager';
import { SwitchPortManager } from './components/SwitchPortManager';
import { BngServiceManager } from './components/BngServiceManager';
import { NatConfigManager } from './components/NatConfigManager';
import { MikroTikSplitManager } from './components/MikroTikSplitManager';
import { IspFirewallManager } from './components/IspFirewallManager';
import { IspCommandCenter } from './components/IspCommandCenter';
import { IspSubscriberManager } from './components/IspSubscriberManager';
import { IspIpamPlanner } from './components/IspIpamPlanner';
import { IspCalculators } from './components/IspCalculators';
import { IspTicketManager } from './components/IspTicketManager';
import { IspBackupSyncCenter } from './components/IspBackupSyncCenter';
import { IspNotificationsHub } from './components/IspNotificationsHub';
import { IspVoiceAiAssistant } from './components/IspVoiceAiAssistant';
import { IspResellerRadiusManager } from './components/IspResellerRadiusManager';
import { IspLinkMonitor } from './components/IspLinkMonitor';
import { SubscriberGraylogExplorer } from './components/SubscriberGraylogExplorer';
import { IspInventoryManager } from './components/IspInventoryManager';
import { IspEmployeePayroll } from './components/IspEmployeePayroll';
import { ClientPppoePortal } from './components/ClientPppoePortal';
import { IspExecutiveDashboard } from './components/IspExecutiveDashboard';
import { IspIptvManager } from './components/IspIptvManager';
import { IspLaunchHub } from './components/IspLaunchHub';
import { IspNetworkPipeline } from './components/IspNetworkPipeline';
import { IspApiReference } from './components/IspApiReference';
import { IspDockerDashboard } from './components/IspDockerDashboard';
import { IspHelpCenter } from './components/IspHelpCenter';
import { IspBlueprintPdf } from './components/IspBlueprintPdf';
import { IspInstallVideoGuide } from './components/IspInstallVideoGuide';
import { IspTr069AcsManager } from './components/IspTr069AcsManager';
import { IspIpPhoneBranchHub } from './components/IspIpPhoneBranchHub';
import { IspEmployeeChat } from './components/IspEmployeeChat';
import { IspCctvFtpManager } from './components/IspCctvFtpManager';
import { getTodayAdBs } from './utils/nepaliDate';
import {
  OWNERSHIP_FULL_EN,
  OWNERSHIP_FULL_NE,
  OWNERSHIP_SHORT_EN,
  SOFTWARE_OWNER_NE,
} from './constants/branding';
import {
  DEFAULT_BILLING_SETTINGS,
  INITIAL_ISP_STATE,
  ISP_SUITE_STORAGE_KEY,
  loadIspSuiteState,
  nowTimestampString,
  saveIspSuiteState,
} from './data/initialIspData';
import {
  INITIAL_ISP_HUB_STATE,
  ISP_HUB_STORAGE_KEY,
  loadIspHubState,
  saveIspHubState,
} from './data/initialIspHubData';
import {
  IpamBlock,
  IspBillingSettings,
  IspSuiteState,
  IspTicket,
  PaymentTransaction,
  ServicePlan,
  SubscriberRecord,
  TicketCategory,
} from './types/isp';
import {
  DEFAULT_ISP_PERMISSIONS_BY_ROLE,
  IspHubState,
  NotificationChannel,
  NotificationLogEntry,
  NotificationTemplate,
  RadiusNasEntry,
  RadiusServerConfig,
  ResellerBranchRecord,
  UserPrivilegeProfile,
  VoiceCommandHistoryItem,
  WalletLedgerEntry,
} from './types/ispHub';
import { FullBackupPayload } from './utils/googleWorkspaceClient';
import { CliTerminal } from './components/CliTerminal';
import { LoginModal } from './components/LoginModal';
import {
  AdminPasswordAuthCard,
  AuthCardInitialMode,
} from './components/AdminPasswordAuthCard';
import { MainLoginPage } from './components/MainLoginPage';
import { UserManual } from './components/UserManual';
import { PortalHubPage } from './components/PortalHubPage';
import { PortalDirectoryAndCustomizer } from './components/PortalDirectoryAndCustomizer';
import { PortalIcon } from './components/PortalIcon';
import { usePortalConfigs } from './hooks/usePortalConfigs';
import { useAccessMatrix } from './hooks/useAccessMatrix';
import {
  AccessModuleId,
  CrudAction,
  TAB_TO_ACCESS_MODULE,
} from './constants/privileges';
import { EASY_TAB_HINTS } from './constants/easyGuide';
import {
  buildPortalUrl,
  PORTAL_DEFINITIONS,
  PORTAL_MAP,
  PortalId,
  resolvePortalFromLocation,
} from './constants/portals';

const STORAGE_KEY = 'optiroute_multivendor_devices_v2';
const REMOVED_DEVICES_KEY = 'optiroute_removed_device_ids_v1';

function loadRemovedDeviceIds(): Set<string> {
  try {
    const raw = localStorage.getItem(REMOVED_DEVICES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id): id is string => typeof id === 'string'));
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

function saveRemovedDeviceIds(ids: Set<string>) {
  try {
    localStorage.setItem(REMOVED_DEVICES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

type NavTab =
  | 'dashboard'
  | 'portals'
  | 'noc'
  | 'subscribers'
  | 'ipam'
  | 'tools'
  | 'tickets'
  | 'backup'
  | 'notifications'
  | 'voice-ai'
  | 'resellers'
  | 'pppoe-nas'
  | 'monitoring'
  | 'user-logs'
  | 'inventory'
  | 'employees'
  | 'client-portal'
  | 'iptv'
  | 'isp-launch'
  | 'network-pipeline'
  | 'api-reference'
  | 'docker-deploy'
  | 'help-center'
  | 'blueprint-pdf'
  | 'install-video'
  | 'tr069-acs'
  | 'ip-phone-branch'
  | 'employee-chat'
  | 'cctv-ftp'
  | 'simple'
  | 'overview'
  | 'bng'
  | 'nat'
  | 'mikrotik-split'
  | 'firewall'
  | 'vlans'
  | 'onts'
  | 'profiles'
  | 'ports'
  | 'admin'
  | 'manual'
  | 'cli';

function loadInitialDevices(): NetworkDevice[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_DEVICES;
    const parsed = JSON.parse(raw) as NetworkDevice[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      const removedIds = loadRemovedDeviceIds();
      const hydrated = parsed.map((d) => {
        const defaultDev = INITIAL_DEVICES.find((init) => init.id === d.id);
        const mergedOnts = Array.isArray(d.onts)
          ? d.onts.map((ont) => {
              const defaultOnt = defaultDev?.onts.find((o) => o.id === ont.id);
              return {
                ...ont,
                wifi: ont.wifi ?? defaultOnt?.wifi,
                clientRouter: ont.clientRouter ?? defaultOnt?.clientRouter,
              };
            })
          : [];
        return {
          ...d,
          onts: mergedOnts,
          bngServices: Array.isArray(d.bngServices) ? d.bngServices : [],
          natRules: Array.isArray(d.natRules) ? d.natRules : [],
        };
      });
      const featuredIds = [
        'juniper-mx204-bng01',
        'mikrotik-ccr2116-nas01',
        'mikrotik-ccr2216-nat01',
      ];
      const missingFeatured = INITIAL_DEVICES.filter(
        (d) =>
          featuredIds.includes(d.id) &&
          !removedIds.has(d.id) &&
          !hydrated.some((h) => h.id === d.id)
      );
      if (missingFeatured.length > 0) {
        return [hydrated[0], ...missingFeatured, ...hydrated.slice(1)];
      }
      return hydrated;
    }
  } catch {
    // Fallback to initial defaults
  }
  return INITIAL_DEVICES;
}

export default function App() {
  const rbac = useRbacStore();
  const serverAuth = useServerAdminAuth();
  const [devices, setDevices] = useState<NetworkDevice[]>(loadInitialDevices);
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => {
    const initial = loadInitialDevices();
    return initial[0]?.id ?? INITIAL_DEVICES[0].id;
  });
  const initialRoute = resolvePortalFromLocation();
  const [routeMode, setRouteMode] = useState<'hub' | 'portal' | 'default'>(initialRoute.mode);
  const [activePortalId, setActivePortalId] = useState<PortalId>(
    initialRoute.mode === 'portal' ? initialRoute.portalId : 'admin'
  );
  const [showAllMenusInPortal, setShowAllMenusInPortal] = useState(false);
  const [portalMenuOpen, setPortalMenuOpen] = useState(false);
  const portalMenuRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (initialRoute.mode === 'portal' && initialRoute.portalId !== 'client') {
      return (PORTAL_MAP[initialRoute.portalId].defaultTab as NavTab) || 'dashboard';
    }
    return 'dashboard';
  });
  const isClientPortalMode = routeMode === 'portal' && activePortalId === 'client';
  const portalConfigs = usePortalConfigs({
    serverBearerToken: serverAuth.bearerToken,
    isCloudAdmin: rbac.isCloudAdmin,
  });

  useEffect(() => {
    function handlePopState() {
      const next = resolvePortalFromLocation();
      setRouteMode(next.mode);
      if (next.mode === 'portal') {
        setActivePortalId(next.portalId);
        if (next.portalId !== 'client') {
          setActiveTab((PORTAL_MAP[next.portalId].defaultTab as NavTab) || 'dashboard');
        }
      } else {
        setActivePortalId('admin');
      }
      setShowAllMenusInPortal(false);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    function handleDocClick(e: MouseEvent) {
      if (portalMenuRef.current && !portalMenuRef.current.contains(e.target as Node)) {
        setPortalMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  function navigateToPortal(target: PortalId | 'hub') {
    setPortalMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      const targetUrl = buildPortalUrl(target);
      window.history.pushState({}, '', targetUrl);
    } catch {
      // Ignore history API issues
    }
    if (target === 'hub') {
      setRouteMode('hub');
      return;
    }
    setRouteMode('portal');
    setActivePortalId(target);
    setShowAllMenusInPortal(false);
    if (target !== 'client') {
      setActiveTab((PORTAL_MAP[target].defaultTab as NavTab) || 'dashboard');
    }
  }
  const [ispState, setIspState] = useState<IspSuiteState>(loadIspSuiteState);
  const [ispHubState, setIspHubState] = useState<IspHubState>(loadIspHubState);
  const [pendingNotificationDraft, setPendingNotificationDraft] = useState<{
    channel: NotificationChannel;
    subject: string;
    body: string;
  } | null>(null);
  const [cliModes, setCliModes] = useState<Record<string, CliMode>>({});
  const [cliDockOpen, setCliDockOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [accountAuthModalOpen, setAccountAuthModalOpen] = useState(false);
  const [accountAuthModalMode, setAccountAuthModalMode] =
    useState<AuthCardInitialMode>('login');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [easyHints, setEasyHints] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('optiroute_easy_hints_v1');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('optiroute_easy_hints_v1', String(easyHints));
    } catch {
      // ignore storage errors
    }
  }, [easyHints]);
  const [collapsedSectors, setCollapsedSectors] = useState<Record<string, boolean>>({
    '2. Customers & Billing': true,
    '3. Internet & Routers': true,
    '4. Monitoring & Logs': true,
    '5. Staff & Inventory': true,
    '6. Guides, Backup & System': true,
  });
  const sidebarSearchRef = useRef<HTMLInputElement>(null);
  const [focusedSwitchPort, setFocusedSwitchPort] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedRecoveryKey, setCopiedRecoveryKey] = useState(false);
  const [confirmClearOthers, setConfirmClearOthers] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileMenuOpen(true);
        window.setTimeout(() => sidebarSearchRef.current?.focus(), 0);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  function openAccountAuthModal(mode: AuthCardInitialMode = 'login') {
    setAccountAuthModalMode(mode);
    setAccountAuthModalOpen(true);
    setMobileMenuOpen(false);
  }

  async function handleSignOutAll() {
    setAccountAuthModalOpen(false);
    setMobileMenuOpen(false);
    if (serverAuth.serverUser) {
      await serverAuth.logoutPasswordSession();
    }
    if (rbac.user) {
      await rbac.signOutUser();
    }
  }

  async function handleCopyIssuedRecoveryKey(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedRecoveryKey(true);
      window.setTimeout(() => setCopiedRecoveryKey(false), 2200);
    } catch {
      // Fallback: user can manually select the monospace key
    }
  }

  const isAuthChecking = !rbac.authReady || serverAuth.loading;
  const isAuthenticated = Boolean(serverAuth.serverUser || rbac.user);

  const activeDevice =
    devices.find((d) => d.id === activeDeviceId) ?? devices[0];
  const currentCliMode: CliMode = cliModes[activeDevice.id] ?? 'config';
  const isAuthLocked = !isAuthenticated;
  const resolvedRole = isAuthLocked
    ? 'viewer'
    : rbac.previewRole ?? serverAuth.serverUser?.role ?? rbac.assignedRole;
  const policy = rbac.rolePolicies[resolvedRole] ?? rbac.activePolicy;
  const canManageAdmin = isAuthLocked
    ? false
    : serverAuth.serverUser
      ? serverAuth.serverUser.role === 'super_admin'
      : rbac.canManageAdminPanel;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
    } catch {
      // Ignore storage quota issues
    }
  }, [devices]);

  useEffect(() => {
    saveIspSuiteState(ispState);
  }, [ispState]);

  useEffect(() => {
    saveIspHubState(ispHubState);
  }, [ispHubState]);

  const actorName =
    serverAuth.serverUser?.username ?? rbac.user?.email ?? 'NOC Engineer';

  const activeUserPrivilegeProfile = (() => {
    const email = rbac.user?.email?.toLowerCase();
    const handle = serverAuth.serverUser?.username?.toLowerCase();
    return ispHubState.userPrivileges.find(
      (u) =>
        (email && u.email.toLowerCase() === email) ||
        (handle && u.handle.toLowerCase() === handle)
    );
  })();

  const ispPerms = isAuthLocked
    ? DEFAULT_ISP_PERMISSIONS_BY_ROLE.viewer
    : resolvedRole === 'super_admin'
      ? DEFAULT_ISP_PERMISSIONS_BY_ROLE.super_admin
      : activeUserPrivilegeProfile && activeUserPrivilegeProfile.status === 'Active'
        ? activeUserPrivilegeProfile.permissions
        : DEFAULT_ISP_PERMISSIONS_BY_ROLE[resolvedRole];

  function showToast(message: string) {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3400);
  }

  const accessMatrix = useAccessMatrix({
    serverBearerToken: serverAuth.bearerToken,
    isCloudAdmin: rbac.isCloudAdmin,
    isAuthenticated,
  });

  const activeUserKeys = [
    serverAuth.serverUser?.username,
    rbac.user?.email,
  ];

  function getTabAccess(tabId: string) {
    const modId: AccessModuleId = TAB_TO_ACCESS_MODULE[tabId] ?? 'dashboard';
    return accessMatrix.getEffectiveAccess(resolvedRole, activeUserKeys, modId);
  }

  function canViewTab(tabId: string): boolean {
    if (isAuthLocked) return false;
    // Allow viewing Admin Panel when role is super_admin so owner can never lock out
    if (tabId === 'admin' && resolvedRole === 'super_admin') return true;
    return getTabAccess(tabId).view;
  }

  function requireModuleAction(
    moduleId: AccessModuleId,
    action: CrudAction,
    actionLabel: string
  ): boolean {
    const perm = accessMatrix.getEffectiveAccess(resolvedRole, activeUserKeys, moduleId);
    if (perm[action]) return true;
    showToast(
      `Action blocked: "${policy.label}" does not have ${action.toUpperCase()} privilege to ${actionLabel}.`
    );
    return false;
  }

  const canCustomizePortals =
    canManageAdmin ||
    accessMatrix.getEffectiveAccess(resolvedRole, activeUserKeys, 'portals').edit;

  function requirePermission(key: PermissionKey, actionLabel: string): boolean {
    const moduleMap: Record<PermissionKey, { mod: AccessModuleId; act: CrudAction }> = {
      canConnectDevices: { mod: 'devices', act: 'add' },
      canConfigureVlans: { mod: 'vlans', act: 'edit' },
      canManageOnts: { mod: 'onts', act: 'edit' },
      canEditSwitchPorts: { mod: 'devices', act: 'edit' },
      canEditProfiles: { mod: 'vlans', act: 'edit' },
      canRunRawCli: { mod: 'devices', act: 'edit' },
      canSaveFlash: { mod: 'devices', act: 'edit' },
      canManageRoles: { mod: 'admin', act: 'edit' },
    };
    const mapped = moduleMap[key];
    if (mapped) {
      const mPerm = accessMatrix.getEffectiveAccess(resolvedRole, activeUserKeys, mapped.mod);
      if (!mPerm[mapped.act]) {
        showToast(
          `Action blocked: "${policy.label}" does not have ${mapped.act.toUpperCase()} privilege to ${actionLabel}.`
        );
        return false;
      }
    }
    if (policy[key]) return true;
    showToast(
      `Action blocked: Role "${policy.label}" does not have permission to ${actionLabel}.`
    );
    return false;
  }

  function updateActiveDevice(updater: (prev: NetworkDevice) => NetworkDevice) {
    setDevices((prevList) =>
      prevList.map((d) => (d.id === activeDevice.id ? updater(d) : d))
    );
  }

  function appendGuiCliLog(
    device: NetworkDevice,
    commands: string[],
    summaryOutput: string
  ): CliLogEntry {
    return {
      id: `gui-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatTimestamp(),
      source: 'gui',
      prompt: getCliPrompt(device, 'config'),
      command: commands.join('\n'),
      output: summaryOutput,
    };
  }

  function handleSelectDevice(deviceId: string) {
    const next = devices.find((d) => d.id === deviceId);
    if (!next) return;
    setActiveDeviceId(deviceId);
    setFocusedSwitchPort(null);
    if (next.type === 'olt' && activeTab === 'ports') {
      setActiveTab('simple');
    } else if (
      next.type === 'switch' &&
      (activeTab === 'onts' || activeTab === 'profiles')
    ) {
      setActiveTab('simple');
    } else if (
      next.type === 'bng' &&
      (activeTab === 'onts' || activeTab === 'profiles' || activeTab === 'ports')
    ) {
      setActiveTab('bng');
    }
    setMobileMenuOpen(false);
  }

  function handleOpenConnectModal() {
    if (!requirePermission('canConnectDevices', 'connect new network devices')) return;
    setLoginModalOpen(true);
  }

  function handleConnectNewDevice(newDevice: NetworkDevice) {
    if (!requirePermission('canConnectDevices', 'connect new network devices')) return;
    const removedIds = loadRemovedDeviceIds();
    if (removedIds.delete(newDevice.id)) {
      saveRemovedDeviceIds(removedIds);
    }
    setDevices((prev) => [...prev, newDevice]);
    setActiveDeviceId(newDevice.id);
    setActiveTab('simple');
    void rbac.recordAudit(
      newDevice.id,
      newDevice.hostname,
      'Connect Device',
      `Opened ${newDevice.protocol} session to ${newDevice.vendor} ${newDevice.model} (${newDevice.ipAddress}).`
    );
    showToast(`CLI session established with ${newDevice.hostname} (${newDevice.ipAddress}).`);
  }

  function handleRemoveDevice(deviceId: string) {
    if (!requireModuleAction('devices', 'delete', 'remove network devices')) return;
    if (devices.length <= 1) {
      showToast('Keep at least one active device, or connect a new device before removing the last one.');
      return;
    }
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    const remaining = devices.filter((d) => d.id !== deviceId);
    const removedIds = loadRemovedDeviceIds();
    removedIds.add(deviceId);
    saveRemovedDeviceIds(removedIds);

    setDevices(remaining);
    setConfirmClearOthers(false);
    if (activeDeviceId === deviceId && remaining[0]) {
      setActiveDeviceId(remaining[0].id);
      setFocusedSwitchPort(null);
      if (remaining[0].type === 'olt' && activeTab === 'ports') {
        setActiveTab('simple');
      } else if (
        remaining[0].type === 'switch' &&
        (activeTab === 'onts' || activeTab === 'profiles')
      ) {
        setActiveTab('simple');
      } else if (
        remaining[0].type === 'bng' &&
        (activeTab === 'onts' || activeTab === 'profiles' || activeTab === 'ports')
      ) {
        setActiveTab('bng');
      }
    }

    void rbac.recordAudit(
      target.id,
      target.hostname,
      'Remove Device',
      `Removed ${target.vendor} ${target.model} (${target.ipAddress}) from connected device list.`
    );
    showToast(`Removed ${target.name} (${target.ipAddress}) from Network Devices.`);
  }

  function handleClearUnselectedDevices() {
    if (!requirePermission('canConnectDevices', 'clear unwanted network devices')) return;
    if (devices.length <= 1) {
      setConfirmClearOthers(false);
      return;
    }
    const removedList = devices.filter((d) => d.id !== activeDevice.id);
    const removedIds = loadRemovedDeviceIds();
    removedList.forEach((d) => removedIds.add(d.id));
    saveRemovedDeviceIds(removedIds);

    setDevices([activeDevice]);
    setActiveDeviceId(activeDevice.id);
    setConfirmClearOthers(false);

    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Clear Unwanted Devices',
      `Cleared ${removedList.length} unwanted device(s), keeping ${activeDevice.name}.`
    );
    showToast(`Cleared ${removedList.length} unwanted device(s). Kept ${activeDevice.name}.`);
  }

  function handleSaveConfig() {
    if (!requirePermission('canSaveFlash', 'save configuration to permanent memory')) return;
    updateActiveDevice((prev) => {
      const saved = getSaveCommand(prev);
      return {
        ...prev,
        unsavedChanges: 0,
        cliHistory: [
          ...prev.cliHistory,
          appendGuiCliLog(prev, [saved.command], saved.output),
        ],
      };
    });
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Save Flash',
      `Committed running configuration permanently on ${activeDevice.vendor} ${activeDevice.hostname}.`
    );
    showToast(`Saved settings permanently on ${activeDevice.hostname} (${activeDevice.vendor}).`);
  }

  function handleCreateVlan(vlan: VlanEntry, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'create or edit VLAN networks')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      vlans: [...prev.vlans, vlan].sort((a, b) => a.id - b.id),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `VLAN ${vlan.id} (${vlan.name}) created and bound to ${vlan.taggedPorts.length} uplink port(s).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Create VLAN',
      `Created VLAN ${vlan.id} (${vlan.name}) with ${vlan.taggedPorts.length} tagged uplink(s).`
    );
    showToast(`Created Network VLAN ${vlan.id} (${vlan.name}) on ${activeDevice.hostname}.`);
  }

  function handleDeleteVlan(vlanId: number, cliCommands: string[]) {
    if (!requireModuleAction('vlans', 'delete', 'delete VLAN networks')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      vlans: prev.vlans.filter((v) => v.id !== vlanId),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(prev, cliCommands, `VLAN ${vlanId} removed from configuration.`),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Delete VLAN',
      `Removed VLAN ${vlanId} from ${activeDevice.hostname}.`
    );
    showToast(`Deleted VLAN ${vlanId} on ${activeDevice.hostname}.`);
  }

  function handleTogglePortBinding(
    vlanId: number,
    portName: string,
    mode: 'tagged' | 'untagged'
  ) {
    if (!requirePermission('canConfigureVlans', 'modify VLAN port tagging')) return;
    updateActiveDevice((prev) => {
      let added = false;
      const nextVlans = prev.vlans.map((v) => {
        if (v.id !== vlanId) return v;
        const listKey = mode === 'tagged' ? 'taggedPorts' : 'untaggedPorts';
        const exists = v[listKey].includes(portName);
        added = !exists;
        return {
          ...v,
          [listKey]: exists
            ? v[listKey].filter((p) => p !== portName)
            : [...v[listKey], portName],
        };
      });

      const cliCommands = buildVlanPortToggleCli(prev, vlanId, portName, added);

      return {
        ...prev,
        unsavedChanges: prev.unsavedChanges + 1,
        vlans: nextVlans,
        cliHistory: [
          ...prev.cliHistory,
          appendGuiCliLog(
            prev,
            cliCommands,
            `${added ? 'Added' : 'Removed'} ${mode} port ${portName} on VLAN ${vlanId}.`
          ),
        ],
      };
    });
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Toggle VLAN Port',
      `Updated ${mode} port ${portName} binding on VLAN ${vlanId}.`
    );
  }

  function handleRegisterOnt(
    ont: OntRecord,
    servicePort: ServicePortRecord | null,
    autofindId: string | null,
    cliCommands: string[]
  ) {
    if (!requirePermission('canManageOnts', 'register customer fiber ONTs')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      onts: [ont, ...prev.onts],
      servicePorts: servicePort ? [...prev.servicePorts, servicePort] : prev.servicePorts,
      autofindOnts: autofindId
        ? prev.autofindOnts.filter((a) => a.id !== autofindId)
        : prev.autofindOnts,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `ONT ${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId} (${ont.sn}) authorized successfully.${
            servicePort ? ` Service-Port #${servicePort.index} (VLAN ${servicePort.vlanId}) is Up.` : ''
          }`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Register ONT',
      `Registered ONT ${ont.sn} (${ont.description}) on ${ont.frame}/${ont.slot}/${ont.port}.`
    );
    showToast(`Connected customer modem ${ont.description} (${ont.sn}).`);
  }

  function handleUpdateOntProvisioning(updatedOnt: OntRecord, cliCommands: string[]) {
    if (!requirePermission('canManageOnts', 'push ONT Wi-Fi and client router configuration')) {
      return;
    }
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      onts: prev.onts.map((o) => (o.id === updatedOnt.id ? updatedOnt : o)),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `Pushed Wi-Fi 2.4G/5G (${updatedOnt.wifi?.ssid24g || '--'} / ${updatedOnt.wifi?.ssid5g || '--'}) & Client Router login for ONT ${updatedOnt.sn}.`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Push ONT Wi-Fi & Router',
      `Updated Wi-Fi 2.4G/5G and client router login (${updatedOnt.clientRouter?.cpeBrand || activeDevice.vendor}) for ONT ${updatedOnt.sn}.`
    );
    showToast(`Pushed Wi-Fi 2.4G/5G & client router login to ${updatedOnt.description}.`);
  }

  function handleDeleteOnt(ont: OntRecord, cliCommands: string[]) {
    if (!requireModuleAction('onts', 'delete', 'remove customer fiber ONTs')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      onts: prev.onts.filter((o) => o.id !== ont.id),
      servicePorts: prev.servicePorts.filter(
        (sp) =>
          !(sp.fsp === `${ont.frame}/${ont.slot}/${ont.port}` && sp.ontId === ont.ontId)
      ),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `Deleted ONT ${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId} (${ont.sn}) and associated service-ports.`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Remove ONT',
      `Deleted ONT ${ont.sn} (${ont.description}).`
    );
    showToast(`Removed customer modem ${ont.sn} from ${activeDevice.hostname}.`);
  }

  function handleRebootOnt(ont: OntRecord, cliCommands: string[]) {
    if (!requirePermission('canManageOnts', 'reset customer fiber ONTs')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `Reset signal sent to ONT ${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId} (${ont.sn}).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Reset ONT',
      `Sent remote reboot command to ONT ${ont.sn}.`
    );
    showToast(`Sent reboot signal to customer modem ${ont.sn}.`);
  }

  function handleRefreshAutofind() {
    updateActiveDevice((prev) => {
      const randomHex = Math.random().toString(16).slice(2, 10).toUpperCase();
      const newCandidate =
        prev.autofindOnts.length < 4
          ? {
              id: `af-${Date.now()}`,
              frame: prev.cliDialect === 'zte-olt' ? 1 : 0,
              slot: 1,
              port: Math.floor(Math.random() * 4),
              sn: `${prev.cliDialect === 'zte-olt' ? 'ZTEG' : '48575443'}${randomHex.slice(0, 8)}`,
              vendorId: prev.vendor.slice(0, 4).toUpperCase(),
              equipmentId: prev.cliDialect === 'zte-olt' ? 'F670L' : 'HG8145X6',
              softwareVersion: 'V5R020C10S202',
              discoveredAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
            }
          : null;

      const nextAutofind = newCandidate
        ? [newCandidate, ...prev.autofindOnts]
        : prev.autofindOnts;

      return {
        ...prev,
        autofindOnts: nextAutofind,
        cliHistory: [
          ...prev.cliHistory,
          appendGuiCliLog(
            prev,
            [prev.cliDialect === 'zte-olt' ? 'show gpon onu uncfg' : 'display ont autofind all'],
            `Scan complete: ${nextAutofind.length} new fiber modem(s) waiting for setup.`
          ),
        ],
      };
    });
    showToast('Scanned fiber ports for new customer modems.');
  }

  function handleAddDbaProfile(profile: DbaProfile, cliCommands: string[]) {
    if (!requirePermission('canEditProfiles', 'create or modify bandwidth profiles')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      dbaProfiles: [...prev.dbaProfiles, profile].sort((a, b) => a.id - b.id),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `DBA Profile ${profile.id} ("${profile.name}") added successfully.`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Create Bandwidth Profile',
      `Added DBA profile ${profile.id} (${profile.name}, max ${(profile.maxKbps / 1024).toFixed(0)} Mbps).`
    );
    showToast(`Added bandwidth profile ${profile.name}.`);
  }

  function handleUpdateSwitchPort(updatedPort: SwitchPort, cliCommands: string[]) {
    if (!requirePermission('canEditSwitchPorts', 'configure switch ports')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      switchPorts: prev.switchPorts.map((p) =>
        p.name === updatedPort.name ? updatedPort : p
      ),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `Interface ${updatedPort.shortName} updated (${updatedPort.linkType}, PVID ${updatedPort.pvid}).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Configure Switch Port',
      `Updated ${updatedPort.shortName}: ${updatedPort.linkType} mode, PVID ${updatedPort.pvid}, admin=${updatedPort.adminUp ? 'up' : 'down'}.`
    );
    showToast(`Applied settings to port ${updatedPort.shortName}.`);
  }

  function handleRenameDevice(newHostname: string) {
    if (!requirePermission('canConfigureVlans', 'rename network devices')) return;
    const cleaned = newHostname.replace(/[^A-Za-z0-9_-]/g, '-').toUpperCase().slice(0, 32);
    if (!cleaned) return;
    const cmd =
      activeDevice.cliDialect === 'huawei-olt' || activeDevice.cliDialect === 'huawei-vrp'
        ? `sysname ${cleaned}`
        : activeDevice.cliDialect === 'mikrotik-ros'
          ? `/system identity set name=${cleaned}`
          : `hostname ${cleaned}`;
    updateActiveDevice((prev) => ({
      ...prev,
      hostname: cleaned,
      unsavedChanges: prev.unsavedChanges + 1,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(prev, [cmd], `Device renamed to ${cleaned}.`),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      cleaned,
      'Rename Device',
      `Changed device hostname from ${activeDevice.hostname} to ${cleaned}.`
    );
    showToast(`Device hostname updated to ${cleaned}.`);
  }

  function handleAddBngService(service: BngServiceProfile, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'configure BNG subscriber services')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      bngServices: [...(prev.bngServices ?? []), service],
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `BNG service "${service.name}" (${service.accessType.toUpperCase()}, S-VLAN ${service.sVlan}, pool ${service.ipPoolCidr}) deployed.`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Create BNG Service',
      `Deployed ${service.accessType.toUpperCase()} BNG profile ${service.name} on ${service.accessInterface} (${service.ipPoolCidr}).`
    );
    showToast(`BNG service ${service.name} deployed on ${activeDevice.hostname}.`);
  }

  function handleToggleBngService(serviceId: string, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'enable or disable BNG services')) return;
    const target = (activeDevice.bngServices ?? []).find((s) => s.id === serviceId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      bngServices: (prev.bngServices ?? []).map((s) =>
        s.id === serviceId ? { ...s, enabled: nextEnabled } : s
      ),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `BNG service "${target.name}" ${nextEnabled ? 'enabled' : 'disabled'}.`
        ),
      ],
    }));
    showToast(`BNG service ${target.name} ${nextEnabled ? 'enabled' : 'disabled'}.`);
  }

  function handleDeleteBngService(service: BngServiceProfile, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'delete BNG services')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      bngServices: (prev.bngServices ?? []).filter((s) => s.id !== service.id),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(prev, cliCommands, `Removed BNG service "${service.name}".`),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Delete BNG Service',
      `Removed BNG profile ${service.name} from ${activeDevice.hostname}.`
    );
    showToast(`Removed BNG service ${service.name}.`);
  }

  function handleAddNatRule(rule: NatRuleRecord, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'configure NAT / CGNAT rules')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      natRules: [...(prev.natRules ?? []), rule],
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `NAT rule "${rule.name}" (${rule.natType}: ${rule.sourceCidr} -> ${rule.translatedPool}) applied.`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Create NAT Rule',
      `Applied ${rule.natType} rule ${rule.name} (${rule.sourceCidr} -> ${rule.translatedPool}).`
    );
    showToast(`NAT rule ${rule.name} applied on ${activeDevice.hostname}.`);
  }

  function handleToggleNatRule(ruleId: string, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'enable or disable NAT rules')) return;
    const target = (activeDevice.natRules ?? []).find((n) => n.id === ruleId);
    if (!target) return;
    const nextEnabled = !target.enabled;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      natRules: (prev.natRules ?? []).map((n) =>
        n.id === ruleId ? { ...n, enabled: nextEnabled } : n
      ),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          cliCommands,
          `NAT rule "${target.name}" ${nextEnabled ? 'enabled' : 'disabled'}.`
        ),
      ],
    }));
    showToast(`NAT rule ${target.name} ${nextEnabled ? 'enabled' : 'disabled'}.`);
  }

  function handleDeleteNatRule(rule: NatRuleRecord, cliCommands: string[]) {
    if (!requirePermission('canConfigureVlans', 'delete NAT rules')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      natRules: (prev.natRules ?? []).filter((n) => n.id !== rule.id),
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(prev, cliCommands, `Removed NAT rule "${rule.name}".`),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Delete NAT Rule',
      `Removed NAT rule ${rule.name} from ${activeDevice.hostname}.`
    );
    showToast(`Removed NAT rule ${rule.name}.`);
  }

  function handleRunGuidedDiagnostic(title: string, command: string) {
    const promptBefore = getCliPrompt(activeDevice, currentCliMode);
    const result = executeCliCommand(command, activeDevice, currentCliMode);
    const logEntry: CliLogEntry = {
      id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatTimestamp(),
      source: 'gui',
      prompt: promptBefore,
      command,
      output: result.output,
      isError: result.isError,
    };
    updateActiveDevice((prev) => ({
      ...prev,
      cliHistory: [...prev.cliHistory, logEntry],
    }));
    setCliDockOpen(true);
    showToast(`Ran "${title}" — view results in the live output panel below.`);
  }

  function handleRunCliCommand(rawCmd: string) {
    if (!requirePermission('canRunRawCli', 'execute raw CLI commands')) return;
    const promptBefore = getCliPrompt(activeDevice, currentCliMode);
    const result = executeCliCommand(rawCmd, activeDevice, currentCliMode);

    setCliModes((prev) => ({
      ...prev,
      [activeDevice.id]: result.nextMode,
    }));

    if (result.clearTerminal) {
      updateActiveDevice((prev) => ({ ...prev, cliHistory: [] }));
      return;
    }

    const logEntry: CliLogEntry = {
      id: `cli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatTimestamp(),
      source: 'cli',
      prompt: promptBefore,
      command: rawCmd.trim(),
      output: result.output,
      isError: result.isError,
    };

    updateActiveDevice((prev) => {
      const base = result.updatedDevice ?? prev;
      return {
        ...base,
        cliHistory: [...prev.cliHistory, logEntry],
      };
    });

    if (result.updatedDevice) {
      void rbac.recordAudit(
        activeDevice.id,
        activeDevice.hostname,
        'Raw CLI Mutation',
        `Executed CLI command: ${rawCmd.trim()}`
      );
    }
  }

  function handleClearCliHistory() {
    updateActiveDevice((prev) => ({ ...prev, cliHistory: [] }));
  }

  function handlePushMikroTikSplitScript(title: string, commands: string[]) {
    if (!requirePermission('canConfigureVlans', 'push MikroTik NAS/NAT scripts')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          commands,
          `Applied MikroTik Split NAS/NAT RouterOS script "${title}" (${commands.length} lines).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Push MikroTik Split Script',
      `Pushed RouterOS configuration script "${title}" to ${activeDevice.hostname}.`
    );
    setCliDockOpen(true);
    showToast(`Pushed ${title} script into ${activeDevice.hostname} CLI log.`);
  }

  function handlePushFirewallScript(title: string, commands: string[]) {
    if (!requirePermission('canConfigureVlans', 'push ISP firewall scripts')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          commands,
          `Applied ISP Firewall & Security Policy script "${title}" (${commands.length} lines).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Push ISP Firewall Script',
      `Pushed ISP firewall script "${title}" to ${activeDevice.hostname}.`
    );
    setCliDockOpen(true);
    showToast(`Pushed ${title} firewall script into ${activeDevice.hostname} CLI log.`);
  }

  function handlePushSubscriberScript(title: string, commands: string[]) {
    if (!requirePermission('canConfigureVlans', 'push subscriber sync scripts')) return;
    updateActiveDevice((prev) => ({
      ...prev,
      unsavedChanges: prev.unsavedChanges + 1,
      cliHistory: [
        ...prev.cliHistory,
        appendGuiCliLog(
          prev,
          commands,
          `Applied subscriber / RADIUS provisioning script "${title}" (${commands.length} lines).`
        ),
      ],
    }));
    void rbac.recordAudit(
      activeDevice.id,
      activeDevice.hostname,
      'Push Subscriber Sync Script',
      `Pushed subscriber script "${title}" to ${activeDevice.hostname}.`
    );
    setCliDockOpen(true);
    showToast(`Pushed ${title} into ${activeDevice.hostname} CLI log.`);
  }

  function handleResetLab() {
    if (!requirePermission('canManageRoles', 'reset lab devices')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(REMOVED_DEVICES_KEY);
    localStorage.removeItem(ISP_SUITE_STORAGE_KEY);
    localStorage.removeItem(ISP_HUB_STORAGE_KEY);
    setConfirmClearOthers(false);
    setDevices(INITIAL_DEVICES);
    setIspState(INITIAL_ISP_STATE);
    setIspHubState(INITIAL_ISP_HUB_STATE);
    setPendingNotificationDraft(null);
    setActiveDeviceId(INITIAL_DEVICES[0].id);
    setActiveTab('noc');
    showToast('Restored default ISP suite, billing, RADIUS/NAS, OLT, Switch, Juniper BNG, and MikroTik lab configurations.');
  }

  function handleSaveAllUnsaved() {
    if (!requirePermission('canSaveFlash', 'save device configurations')) return;
    let savedCount = 0;
    setDevices((prev) =>
      prev.map((dev) => {
        if (dev.unsavedChanges <= 0) return dev;
        savedCount += 1;
        const saveCmd = getSaveCommand(dev);
        return {
          ...dev,
          unsavedChanges: 0,
          cliHistory: [
            ...dev.cliHistory,
            appendGuiCliLog(dev, [saveCmd.command], saveCmd.output),
          ],
        };
      })
    );
    showToast(
      savedCount > 0
        ? `Saved configuration on ${savedCount} device${savedCount === 1 ? '' : 's'}.`
        : 'All devices are already saved.'
    );
  }

  function handleSaveSettings(nextSettings: IspBillingSettings) {
    setIspState((prev) => ({
      ...prev,
      ispName: nextSettings.ispName,
      currency: nextSettings.currencyCode,
      settings: nextSettings,
    }));
    showToast(`Saved ISP & Billing settings (${nextSettings.currencyCode} / VAT ${nextSettings.vatEnabled ? `${nextSettings.vatPercent}%` : 'Off'}).`);
  }

  function handleAddSubscriber(sub: SubscriberRecord, initialPayment?: PaymentTransaction) {
    setIspState((prev) => ({
      ...prev,
      subscribers: [sub, ...prev.subscribers],
      payments: initialPayment ? [initialPayment, ...(prev.payments ?? [])] : prev.payments ?? [],
    }));
    showToast(
      initialPayment
        ? `Subscribed ${sub.fullName} and recorded ${initialPayment.invoiceNumber}.`
        : `Added subscriber ${sub.fullName} (${sub.username}).`
    );
  }

  function handleUpdateSubscriber(sub: SubscriberRecord) {
    setIspState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) => (s.id === sub.id ? sub : s)),
    }));
    showToast(`Updated ${sub.fullName} (${sub.status}).`);
  }

  function handleDeleteSubscriber(id: string) {
    setIspState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.filter((s) => s.id !== id),
    }));
    showToast('Removed subscriber record.');
  }

  function handleAddPlan(plan: ServicePlan) {
    setIspState((prev) => ({ ...prev, plans: [...prev.plans, plan] }));
    showToast(`Created plan "${plan.name}".`);
  }

  function handleUpdatePlan(plan: ServicePlan, syncSubscribers: boolean) {
    setIspState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === plan.id ? plan : p)),
      subscribers: syncSubscribers
        ? prev.subscribers.map((s) =>
            s.planId === plan.id
              ? {
                  ...s,
                  monthlyFee: plan.monthlyPrice,
                  vlanId: plan.vlanId,
                  currency: plan.currency,
                }
              : s
          )
        : prev.subscribers,
    }));
    showToast(
      syncSubscribers
        ? `Updated plan "${plan.name}" and synced linked subscribers.`
        : `Updated plan "${plan.name}".`
    );
  }

  function handleDeletePlan(id: string) {
    setIspState((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== id),
    }));
    showToast('Removed service plan.');
  }

  function handleRecordPayment(tx: PaymentTransaction) {
    setIspState((prev) => ({
      ...prev,
      payments: [tx, ...(prev.payments ?? [])],
    }));
    showToast(`Recorded ${tx.type} ${tx.invoiceNumber} via ${tx.method}.`);
  }

  function handleTransferSubscriberCredit(input: {
    fromSubId: string;
    toSubId: string;
    amount: number;
    reference: string;
  }) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || input.fromSubId === input.toSubId) {
      return;
    }
    const ts = nowTimestampString();
    const prefix = ispState.settings?.invoicePrefix || 'INV-NP-';
    setIspState((prev) => {
      const from = prev.subscribers.find((s) => s.id === input.fromSubId);
      const to = prev.subscribers.find((s) => s.id === input.toSubId);
      if (!from || !to) return prev;
      const fromNext = Math.max(0, Number(((from.walletBalance ?? 0) - amount).toFixed(2)));
      const toNext = Number(((to.walletBalance ?? 0) + amount).toFixed(2));
      const baseNum = 1001 + (prev.payments?.length ?? 0);
      const debitTx: PaymentTransaction = {
        id: `pay-${Date.now()}-out`,
        invoiceNumber: `${prefix}TR-${baseNum}`,
        subscriberId: from.id,
        accountCode: from.accountCode,
        subscriberName: from.fullName,
        branchId: from.branchId,
        branchName: from.branchName,
        type: 'Credit Transfer Out',
        planName: `Transfer to ${to.accountCode}`,
        durationMonths: 0,
        subtotal: amount,
        discount: 0,
        vatAmount: 0,
        totalAmount: amount,
        currency: prev.currency,
        method: 'Wallet Balance',
        reference: input.reference || `TRF-${Date.now().toString().slice(-6)}`,
        actor: actorName,
        timestamp: ts,
        notes: `Transferred credit to ${to.fullName} (${to.username})`,
      };
      const creditTx: PaymentTransaction = {
        id: `pay-${Date.now()}-in`,
        invoiceNumber: `${prefix}TR-${baseNum + 1}`,
        subscriberId: to.id,
        accountCode: to.accountCode,
        subscriberName: to.fullName,
        branchId: to.branchId,
        branchName: to.branchName,
        type: 'Credit Transfer In',
        planName: `Transfer from ${from.accountCode}`,
        durationMonths: 0,
        subtotal: amount,
        discount: 0,
        vatAmount: 0,
        totalAmount: amount,
        currency: prev.currency,
        method: 'Wallet Balance',
        reference: debitTx.reference,
        actor: actorName,
        timestamp: ts,
        notes: `Received credit from ${from.fullName} (${from.username})`,
      };
      return {
        ...prev,
        subscribers: prev.subscribers.map((s) => {
          if (s.id === from.id) return { ...s, walletBalance: fromNext };
          if (s.id === to.id) return { ...s, walletBalance: toNext };
          return s;
        }),
        payments: [creditTx, debitTx, ...(prev.payments ?? [])],
      };
    });
    showToast(`Transferred ${ispState.currency} ${amount.toLocaleString()} subscriber credit.`);
  }

  function handleRestoreBackup(payload: FullBackupPayload) {
    if (Array.isArray(payload.devices) && payload.devices.length > 0) {
      const restoredDevices = payload.devices as NetworkDevice[];
      setDevices(restoredDevices);
      setActiveDeviceId(restoredDevices[0].id);
    }
    if (payload.ispState && typeof payload.ispState === 'object') {
      const restoredIsp = payload.ispState as Partial<IspSuiteState>;
      setIspState({
        ...INITIAL_ISP_STATE,
        ...restoredIsp,
        settings: restoredIsp.settings
          ? { ...DEFAULT_BILLING_SETTINGS, ...restoredIsp.settings }
          : DEFAULT_BILLING_SETTINGS,
        payments: Array.isArray(restoredIsp.payments)
          ? restoredIsp.payments
          : [],
      });
    }
    if (payload.ispHubState && typeof payload.ispHubState === 'object') {
      const restoredHub = payload.ispHubState as Partial<IspHubState>;
      setIspHubState({
        ...INITIAL_ISP_HUB_STATE,
        ...restoredHub,
      });
    }
    showToast('Restored full ISP backup snapshot across devices, billing, and RADIUS settings.');
  }

  function handleUpdateDriveMeta(patch: {
    lastDriveBackupAt: string;
    lastDriveBackupFileId: string;
    lastDriveBackupFileName: string;
    autoRemindHours?: number;
  }) {
    setIspHubState((prev) => ({
      ...prev,
      lastDriveBackupAt: patch.lastDriveBackupAt,
      lastDriveBackupFileId: patch.lastDriveBackupFileId,
      lastDriveBackupFileName: patch.lastDriveBackupFileName,
      autoRemindHours: patch.autoRemindHours ?? prev.autoRemindHours,
    }));
  }

  function handleAddNotificationLog(entry: NotificationLogEntry) {
    setIspHubState((prev) => ({
      ...prev,
      notificationLogs: [entry, ...prev.notificationLogs].slice(0, 150),
    }));
  }

  function handleAddNotificationTemplate(tpl: NotificationTemplate) {
    setIspHubState((prev) => ({
      ...prev,
      templates: [tpl, ...prev.templates],
    }));
    showToast(`Saved message template "${tpl.name}".`);
  }

  function handleDeleteNotificationTemplate(id: string) {
    setIspHubState((prev) => ({
      ...prev,
      templates: prev.templates.filter((t) => t.id !== id),
    }));
    showToast('Deleted message template.');
  }

  function handleAddVoiceHistory(item: VoiceCommandHistoryItem) {
    setIspHubState((prev) => ({
      ...prev,
      voiceHistory: [item, ...prev.voiceHistory].slice(0, 50),
    }));
  }

  function handleClearVoiceHistory() {
    setIspHubState((prev) => ({ ...prev, voiceHistory: [] }));
    showToast('Cleared voice assistant history.');
  }

  function handleCreateTicketFromVoiceDraft(draft: {
    title: string;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: string;
    description: string;
  }) {
    const validCategories: TicketCategory[] = [
      'Fiber Cut / LOS',
      'Slow Speed',
      'PPPoE / Auth',
      'Power / UPS',
      'BGP / Upstream',
      'Firewall / DDoS',
      'Billing / Suspend',
      'Hardware / Port',
    ];
    const matchedCat = validCategories.includes(draft.category as TicketCategory)
      ? (draft.category as TicketCategory)
      : 'Fiber Cut / LOS';
    const ts = nowTimestampString();
    const ticket: IspTicket = {
      id: `tkt-${Date.now()}`,
      ticketNumber: `INC-${2404 + ispState.tickets.length}`,
      title: draft.title,
      category: matchedCat,
      severity: draft.severity,
      status: 'Open',
      deviceId: activeDevice.id,
      deviceName: activeDevice.hostname,
      subscriberRef: 'Voice AI Draft',
      location: activeDevice.name,
      assignedTo: 'NOC Team',
      createdAt: ts,
      updatedAt: ts,
      description: draft.description,
      notes: [],
    };
    handleAddTicket(ticket);
    setActiveTab('tickets');
  }

  function handleSaveBranch(branch: ResellerBranchRecord, isNew: boolean) {
    setIspHubState((prev) => ({
      ...prev,
      branches: isNew
        ? [branch, ...prev.branches]
        : prev.branches.map((b) => (b.id === branch.id ? branch : b)),
    }));
    showToast(`${isNew ? 'Added' : 'Updated'} ${branch.kind.toLowerCase()} "${branch.name}".`);
  }

  function handleDeleteBranch(id: string) {
    setIspHubState((prev) => ({
      ...prev,
      branches: prev.branches.filter((b) => b.id !== id),
    }));
    showToast('Removed branch/reseller.');
  }

  function handleSaveRadiusServer(cfg: RadiusServerConfig) {
    setIspHubState((prev) => ({ ...prev, radiusServer: cfg }));
    showToast(`Saved RADIUS server settings (${cfg.primaryIp}:${cfg.authPort}).`);
  }

  function handleSaveNasEntry(nas: RadiusNasEntry, isNew: boolean) {
    setIspHubState((prev) => ({
      ...prev,
      nasEntries: isNew
        ? [nas, ...prev.nasEntries]
        : prev.nasEntries.map((n) => (n.id === nas.id ? nas : n)),
    }));
    showToast(`${isNew ? 'Added' : 'Updated'} NAS "${nas.shortname}" (${nas.ipAddress}).`);
  }

  function handleDeleteNasEntry(id: string) {
    setIspHubState((prev) => ({
      ...prev,
      nasEntries: prev.nasEntries.filter((n) => n.id !== id),
    }));
    showToast('Removed NAS entry from RADIUS server list.');
  }

  function handleWalletTransaction(input: {
    branchId: string;
    type: 'Top-Up' | 'Deduction' | 'Commission';
    amount: number;
    reference: string;
  }) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const ts = nowTimestampString();
    setIspHubState((prev) => {
      const target = prev.branches.find((b) => b.id === input.branchId);
      if (!target) return prev;
      const delta = input.type === 'Deduction' ? -amount : amount;
      const balanceAfter = Number((target.walletBalance + delta).toFixed(2));
      const entry: WalletLedgerEntry = {
        id: `wlt-${Date.now()}`,
        branchId: target.id,
        branchName: target.name,
        type: input.type,
        amount,
        balanceAfter,
        reference: input.reference || `${input.type.toUpperCase()}-${Date.now().toString().slice(-5)}`,
        actor: actorName,
        timestamp: ts,
      };
      return {
        ...prev,
        branches: prev.branches.map((b) =>
          b.id === target.id ? { ...b, walletBalance: balanceAfter } : b
        ),
        walletLedger: [entry, ...prev.walletLedger],
      };
    });
    showToast(`Recorded wallet ${input.type} (${ispState.currency} ${amount.toLocaleString()}).`);
  }

  function handleTransferBranchBalance(input: {
    fromBranchId: string;
    toBranchId: string;
    amount: number;
    reference: string;
  }) {
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || input.fromBranchId === input.toBranchId) {
      return;
    }
    const ts = nowTimestampString();
    setIspHubState((prev) => {
      const from = prev.branches.find((b) => b.id === input.fromBranchId);
      const to = prev.branches.find((b) => b.id === input.toBranchId);
      if (!from || !to) return prev;
      const ref = input.reference || `BR-TRF-${Date.now().toString().slice(-5)}`;
      const fromBal = Number((from.walletBalance - amount).toFixed(2));
      const toBal = Number((to.walletBalance + amount).toFixed(2));
      const outEntry: WalletLedgerEntry = {
        id: `wlt-${Date.now()}-out`,
        branchId: from.id,
        branchName: from.name,
        type: 'Deduction',
        amount,
        balanceAfter: fromBal,
        reference: `${ref} → ${to.code}`,
        actor: actorName,
        timestamp: ts,
      };
      const inEntry: WalletLedgerEntry = {
        id: `wlt-${Date.now()}-in`,
        branchId: to.id,
        branchName: to.name,
        type: 'Top-Up',
        amount,
        balanceAfter: toBal,
        reference: `${ref} ← ${from.code}`,
        actor: actorName,
        timestamp: ts,
      };
      return {
        ...prev,
        branches: prev.branches.map((b) => {
          if (b.id === from.id) return { ...b, walletBalance: fromBal };
          if (b.id === to.id) return { ...b, walletBalance: toBal };
          return b;
        }),
        walletLedger: [inEntry, outEntry, ...prev.walletLedger],
      };
    });
    showToast(`Transferred ${ispState.currency} ${amount.toLocaleString()} between branches/resellers.`);
  }

  function handleSaveUserPrivilege(profile: UserPrivilegeProfile, isNew: boolean) {
    setIspHubState((prev) => ({
      ...prev,
      userPrivileges: isNew
        ? [profile, ...prev.userPrivileges]
        : prev.userPrivileges.map((u) => (u.id === profile.id ? profile : u)),
    }));
    showToast(`${isNew ? 'Added' : 'Updated'} ISP privilege profile for ${profile.displayName}.`);
  }

  function handleDeleteUserPrivilege(id: string) {
    setIspHubState((prev) => ({
      ...prev,
      userPrivileges: prev.userPrivileges.filter((u) => u.id !== id),
    }));
    showToast('Removed user privilege profile.');
  }

  function handleAddIpBlock(block: IpamBlock) {
    if (!requireModuleAction('ipam', 'add', 'add IPAM prefixes')) return;
    setIspState((prev) => ({ ...prev, ipBlocks: [block, ...prev.ipBlocks] }));
    showToast(`Registered prefix ${block.cidr} in IPAM.`);
  }

  function handleDeleteIpBlock(id: string) {
    if (!requireModuleAction('ipam', 'delete', 'delete IPAM prefixes')) return;
    setIspState((prev) => ({
      ...prev,
      ipBlocks: prev.ipBlocks.filter((b) => b.id !== id),
    }));
    showToast('Removed prefix from IPAM registry.');
  }

  function handleAddTicket(ticket: IspTicket) {
    if (!requireModuleAction('tickets', 'add', 'open fault tickets')) return;
    setIspState((prev) => ({ ...prev, tickets: [ticket, ...prev.tickets] }));
    showToast(`Opened ticket ${ticket.ticketNumber}.`);
  }

  function handleUpdateTicket(ticket: IspTicket) {
    if (!requireModuleAction('tickets', 'edit', 'update fault tickets')) return;
    setIspState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.id === ticket.id ? ticket : t)),
    }));
  }

  function handleDeleteTicket(id: string) {
    if (!requireModuleAction('tickets', 'delete', 'delete fault tickets')) return;
    setIspState((prev) => ({
      ...prev,
      tickets: prev.tickets.filter((t) => t.id !== id),
    }));
    showToast('Deleted fault ticket.');
  }

  function handleCreateTicketFromOnt(device: NetworkDevice, ontLabel: string, detail: string) {
    const ts = nowTimestampString();
    const ticket: IspTicket = {
      id: `tkt-${Date.now()}`,
      ticketNumber: `INC-${2404 + ispState.tickets.length}`,
      title: `Optical Alert on ${device.hostname} ${ontLabel}`,
      category: 'Fiber Cut / LOS',
      severity: detail.toLowerCase().includes('loss') || detail.toLowerCase().includes('severe') ? 'Critical' : 'High',
      status: 'Open',
      deviceId: device.id,
      deviceName: device.hostname,
      subscriberRef: ontLabel,
      location: device.name,
      assignedTo: 'Field Team',
      createdAt: ts,
      updatedAt: ts,
      description: detail,
      notes: [],
    };
    handleAddTicket(ticket);
    setActiveTab('tickets');
  }

  const ispNavSectors: {
    sector: string;
    items: { id: NavTab; label: string; icon: typeof Server }[];
  }[] = [
    {
      sector: '1. Home & Setup',
      items: [
        { id: 'dashboard', label: 'Dashboard (Home)', icon: LayoutDashboard },
        { id: 'simple', label: 'Easy Setup (No Code)', icon: Sparkles },
        { id: 'portals', label: 'All Portals & Login Design', icon: Globe },
        { id: 'noc', label: 'Command Center (NOC)', icon: Activity },
        { id: 'isp-launch', label: 'ISP Launch Checklist', icon: Rocket },
      ],
    },
    {
      sector: '2. Customers & Billing',
      items: [
        { id: 'subscribers', label: 'Customers, Plans & Bills', icon: Users },
        { id: 'client-portal', label: 'Client App / Self-Care', icon: Wifi },
        { id: 'resellers', label: 'Resellers & Branch Login', icon: Building2 },
        { id: 'notifications', label: 'SMS, WhatsApp & Email', icon: MessageSquare },
      ],
    },
    {
      sector: '3. Internet & Routers',
      items: [
        { id: 'pppoe-nas', label: 'PPPoE / DHCP Server', icon: Router },
        { id: 'tr069-acs', label: 'Router Wi-Fi (TR-069)', icon: Sliders },
        { id: 'ipam', label: 'IP Address & NAT Planner', icon: Layers },
        { id: 'network-pipeline', label: 'How Internet Flows', icon: Network },
        { id: 'iptv', label: 'IPTV TV Channels', icon: Tv },
        { id: 'ip-phone-branch', label: 'Office IP Phone (PBX)', icon: PhoneCall },
      ],
    },
    {
      sector: '4. Monitoring & Logs',
      items: [
        { id: 'monitoring', label: 'Link, Ping & Fiber Signal', icon: Radio },
        { id: 'user-logs', label: 'User Logs (Graylog)', icon: ScrollText },
        { id: 'tickets', label: 'Fault Tickets & Repair', icon: Ticket },
        { id: 'cctv-ftp', label: 'CCTV Cameras & Live View', icon: Video },
        { id: 'tools', label: 'Fiber Signal Calculator', icon: Calculator },
      ],
    },
    {
      sector: '5. Staff & Inventory',
      items: [
        { id: 'inventory', label: 'Routers, ONTs & Stock', icon: Package },
        { id: 'employees', label: 'Staff & Salary (Payroll)', icon: UserCheck },
        { id: 'employee-chat', label: 'Staff & Branch Chat', icon: MessageSquare },
      ],
    },
    {
      sector: '6. Guides, Backup & System',
      items: [
        { id: 'help-center', label: 'Help Center & Easy Guide', icon: HelpCircle },
        { id: 'blueprint-pdf', label: 'PDF Manual & Diagrams', icon: FileText },
        { id: 'install-video', label: 'Install Video Guide', icon: Video },
        { id: 'backup', label: 'Backup & Cloud Sync', icon: Cloud },
        { id: 'docker-deploy', label: 'Docker Server Panel', icon: Container },
        { id: 'api-reference', label: 'API & App Connect', icon: Code2 },
        { id: 'voice-ai', label: 'Voice Assistant (AI)', icon: Mic },
      ],
    },
  ];
  const ispNavItems = ispNavSectors.flatMap((s) => s.items);

  const navItems: { id: NavTab; label: string; icon: typeof Server }[] =
    activeDevice.type === 'bng'
      ? [
          { id: 'simple', label: 'Simple Setup (Easy GUI)', icon: Sparkles },
          { id: 'overview', label: 'BNG Chassis & Overview', icon: HardDrive },
          { id: 'bng', label: 'BNG Services (PPPoE/IPoE)', icon: Router },
          { id: 'nat', label: 'NAT & CGNAT (All Brands)', icon: Globe },
          { id: 'mikrotik-split', label: 'MikroTik Split NAS & NAT', icon: GitFork },
          { id: 'firewall', label: 'ISP Firewall (All Brands)', icon: ShieldAlert },
          { id: 'vlans', label: 'Subscriber VLANs (QinQ)', icon: Layers },
          { id: 'cli', label: 'Expert CLI Console', icon: Terminal },
          { id: 'admin', label: 'Admin & Role Privileges', icon: Shield },
          { id: 'manual', label: 'User Manual & Server Install', icon: BookOpen },
        ]
      : activeDevice.type === 'olt'
        ? [
            { id: 'simple', label: 'Simple Setup (Easy GUI)', icon: Sparkles },
            { id: 'overview', label: 'Chassis & Overview', icon: HardDrive },
            { id: 'vlans', label: 'Networks (VLAN Tag/Untag)', icon: Layers },
            { id: 'onts', label: 'Customer Modems (ONT)', icon: Cpu },
            { id: 'profiles', label: 'Speed Profiles (DBA)', icon: Sliders },
            { id: 'bng', label: 'BNG Services (PPPoE/IPoE)', icon: Router },
            { id: 'nat', label: 'NAT & CGNAT (All Brands)', icon: Globe },
            { id: 'mikrotik-split', label: 'MikroTik Split NAS & NAT', icon: GitFork },
            { id: 'firewall', label: 'ISP Firewall (All Brands)', icon: ShieldAlert },
            { id: 'cli', label: 'Expert CLI Console', icon: Terminal },
            { id: 'admin', label: 'Admin & Role Privileges', icon: Shield },
            { id: 'manual', label: 'User Manual & Server Install', icon: BookOpen },
          ]
        : [
            { id: 'simple', label: 'Simple Setup (Easy GUI)', icon: Sparkles },
            { id: 'overview', label: 'Faceplate & Overview', icon: HardDrive },
            { id: 'ports', label: 'Switch Ports & Trunks', icon: Network },
            { id: 'vlans', label: 'Networks (VLANs)', icon: Layers },
            { id: 'bng', label: 'BNG Services (PPPoE/IPoE)', icon: Router },
            { id: 'nat', label: 'NAT & CGNAT (All Brands)', icon: Globe },
            { id: 'mikrotik-split', label: 'MikroTik Split NAS & NAT', icon: GitFork },
            { id: 'firewall', label: 'ISP Firewall (All Brands)', icon: ShieldAlert },
            { id: 'cli', label: 'Expert CLI Console', icon: Terminal },
            { id: 'admin', label: 'Admin & Role Privileges', icon: Shield },
            { id: 'manual', label: 'User Manual & Server Install', icon: BookOpen },
          ];

  const activeNavLabel =
    ispNavItems.find((item) => item.id === activeTab)?.label ??
    navItems.find((item) => item.id === activeTab)?.label ??
    'ISP Command Center';

  if (routeMode === 'hub') {
    return (
      <PortalHubPage
        configs={portalConfigs.configs}
        onSelectPortal={(portalId) => navigateToPortal(portalId)}
      />
    );
  }

  if (isClientPortalMode) {
    return (
      <ClientPppoePortal
        standalone
        ispName={ispState.ispName}
        settings={ispState.settings ?? DEFAULT_BILLING_SETTINGS}
        plans={ispState.plans}
        subscribers={ispState.subscribers}
        payments={ispState.payments ?? []}
        devices={devices}
        portalConfig={portalConfigs.configs.client}
        onSwitchPortal={navigateToPortal}
        onExitStandalone={() => navigateToPortal('admin')}
      />
    );
  }

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-600 flex items-center justify-center p-6 text-sm">
        Checking sign-in status...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <MainLoginPage
        googleAuthError={rbac.authError}
        onSignInGoogle={rbac.signInWithGoogle}
        serverAuth={serverAuth}
        portalConfig={portalConfigs.configs[activePortalId] ?? portalConfigs.configs.admin}
        onSelectPortal={navigateToPortal}
      />
    );
  }

  const activePortalDef = PORTAL_MAP[activePortalId] ?? PORTAL_MAP.admin;
  const activePortalCfg = portalConfigs.configs[activePortalId] ?? activePortalDef.defaultLoginConfig;
  const isFocusedPortal =
    activePortalId !== 'admin' && !showAllMenusInPortal && activePortalDef.allowedTabs.length > 0;
  const allowedTabSet = isFocusedPortal ? new Set(activePortalDef.allowedTabs) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row print:block print:bg-white">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden print:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[268px] bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 print:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1 overflow-y-auto">
          {/* Brand Wordmark */}
          <div className="px-5 py-3 border-b border-slate-200 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap leading-tight truncate">
                  {activePortalCfg.brandName || 'OptiRoute Console'}
                </div>
                <div className="text-[10px] font-medium text-slate-500 truncate mt-0.5">
                  {activePortalId !== 'admin'
                    ? `${activePortalDef.nameNe} · ?portal=${activePortalDef.slug}`
                    : `${OWNERSHIP_SHORT_EN} (${SOFTWARE_OWNER_NE})`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1 text-slate-500 hover:text-slate-800 shrink-0"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {activePortalId !== 'admin' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAllMenusInPortal((v) => !v)}
                  className="flex-1 px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer truncate"
                >
                  {showAllMenusInPortal ? 'Focus This Field' : 'Show All Modules'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateToPortal('hub')}
                  className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 bg-white hover:bg-slate-50 text-red-700 cursor-pointer whitespace-nowrap"
                >
                  All Portals
                </button>
              </div>
            )}
          </div>

          {/* Connected Devices Switcher */}
          <div className="p-4 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 truncate">
                Network Devices ({devices.length})
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenConnectModal}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Connect
                </button>
                {devices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOthers((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-700 whitespace-nowrap cursor-pointer"
                    title="Clear all unselected devices"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {confirmClearOthers && devices.length > 1 && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-md space-y-2">
                <p className="text-[11px] text-red-900 leading-snug">
                  Remove {devices.length - 1} other device{devices.length - 1 === 1 ? '' : 's'} and keep only{' '}
                  <strong>{activeDevice.name}</strong>?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearUnselectedDevices}
                    className="flex-1 px-2.5 py-1 text-[11px] font-medium text-white bg-red-700 hover:bg-red-800 rounded whitespace-nowrap cursor-pointer"
                  >
                    Clear Others
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearOthers(false)}
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded whitespace-nowrap cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {devices.map((dev) => {
                const isSelected = dev.id === activeDevice.id;
                return (
                  <div
                    key={dev.id}
                    className={`w-full rounded-md border transition-colors overflow-hidden ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectDevice(dev.id)}
                      className="w-full text-left px-3 pt-2.5 pb-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{dev.name}</span>
                        <span
                          className={`text-[10px] font-mono uppercase shrink-0 ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {dev.vendor} · {dev.type}
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] font-mono truncate ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {dev.ipAddress} · {dev.protocol}:{dev.port}
                      </div>
                    </button>

                    <div
                      className={`px-3 py-1.5 border-t flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-slate-800 bg-slate-950/30'
                          : 'border-slate-100 bg-slate-50/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectDevice(dev.id)}
                        className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'text-emerald-300'
                            : 'text-slate-700 hover:text-slate-950'
                        }`}
                      >
                        <Plug className="w-3 h-3" />
                        {isSelected ? 'Connected' : 'Connect'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveDevice(dev.id)}
                        disabled={devices.length <= 1}
                        aria-label={`Remove ${dev.name}`}
                        title={
                          devices.length <= 1
                            ? 'Connect another device before removing the last one'
                            : `Remove ${dev.name}`
                        }
                        className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isSelected
                            ? 'text-slate-300 hover:text-red-300'
                            : 'text-slate-500 hover:text-red-700'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Menu Search (Ctrl+K) */}
          <div className="px-3 pt-3 pb-1 border-b border-slate-100 sticky top-0 bg-white z-10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={sidebarSearchRef}
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setMenuSearch('');
                }}
                placeholder="Search (bill, wifi, log, cctv)..."
                aria-label="Search navigation menu"
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:border-slate-400 focus:outline-none text-slate-800 placeholder:text-slate-400"
              />
              {menuSearch && (
                <button
                  type="button"
                  onClick={() => setMenuSearch('')}
                  aria-label="Clear menu search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEasyHints((v) => !v)}
              className={`mt-2 w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                easyHints
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>Easy Guide Hints (नेपाली)</span>
              <span>{easyHints ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {(() => {
            const q = menuSearch.trim().toLowerCase();
            const filteredSectors = ispNavSectors
              .map((group) => ({
                ...group,
                items: group.items.filter((it) => {
                  if (!canViewTab(it.id)) return false;
                  if (allowedTabSet && !allowedTabSet.has(it.id) && !q) return false;
                  if (!q) return true;
                  const hint = EASY_TAB_HINTS[it.id];
                  return (
                    it.label.toLowerCase().includes(q) ||
                    group.sector.toLowerCase().includes(q) ||
                    Boolean(hint?.shortNe.toLowerCase().includes(q)) ||
                    Boolean(hint?.keywords.toLowerCase().includes(q))
                  );
                }),
              }))
              .filter((group) => group.items.length > 0);
            const filteredDeviceItems = navItems.filter((it) => {
              if (!canViewTab(it.id)) return false;
              if (allowedTabSet && !allowedTabSet.has(it.id) && !q) return false;
              if (!q) return true;
              const hint = EASY_TAB_HINTS[it.id];
              return (
                it.label.toLowerCase().includes(q) ||
                Boolean(hint?.shortNe.toLowerCase().includes(q)) ||
                Boolean(hint?.keywords.toLowerCase().includes(q))
              );
            });
            const totalMatches =
              filteredSectors.reduce((acc, g) => acc + g.items.length, 0) +
              filteredDeviceItems.length;

            if (q && totalMatches === 0) {
              return (
                <div className="p-4 text-center space-y-2">
                  <div className="text-xs text-slate-500">
                    No menu matches &ldquo;{menuSearch}&rdquo;
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuSearch('')}
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                  >
                    Reset search
                  </button>
                </div>
              );
            }

            return (
              <>
                {/* ISP Sector-Grouped Navigation */}
                {filteredSectors.length > 0 && (
                  <nav className="p-3 pb-2 space-y-2 border-b border-slate-100" aria-label="ISP Operations sectors">
                    {filteredSectors.map((group) => {
                      const hasActive = group.items.some((i) => i.id === activeTab);
                      const isCollapsed = !q && !hasActive && Boolean(collapsedSectors[group.sector]);
                      return (
                        <div key={group.sector} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedSectors((prev) => ({
                                ...prev,
                                [group.sector]: !isCollapsed,
                              }))
                            }
                            aria-expanded={!isCollapsed}
                            className="w-full flex items-center justify-between px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                          >
                            <span className="truncate">{group.sector}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span className="font-mono text-[9px] font-normal text-slate-400">
                                {group.items.length}
                              </span>
                              {isCollapsed ? (
                                <ChevronDown className="w-3 h-3" />
                              ) : (
                                <ChevronUp className="w-3 h-3" />
                              )}
                            </span>
                          </button>
                          {!isCollapsed &&
                            group.items.map((item) => {
                              const Icon = item.icon;
                              const isActive = activeTab === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab(item.id);
                                    setMobileMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-[13px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                    isActive
                                      ? 'bg-red-50 text-red-800'
                                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                                  }`}
                                >
                                  <Icon
                                    className={`w-4 h-4 shrink-0 ${
                                      isActive ? 'text-red-700' : 'text-slate-400'
                                    }`}
                                  />
                                  <span className="min-w-0 text-left leading-tight">
                                    <span className="block truncate">{item.label}</span>
                                    {easyHints && EASY_TAB_HINTS[item.id]?.shortNe && (
                                      <span className="block text-[10px] font-normal text-slate-400 truncate">
                                        {EASY_TAB_HINTS[item.id].shortNe}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                        </div>
                      );
                    })}
                  </nav>
                )}

                {/* Configuration Module Navigation */}
                {filteredDeviceItems.length > 0 && (
                  <nav className="p-3 space-y-1" aria-label="Device configuration sections">
                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-500">
                      {activeDevice.type === 'bng'
                        ? 'BNG & NAT Management'
                        : activeDevice.type === 'olt'
                          ? 'OLT Management'
                          : 'Switch Management'}
                    </div>
                    {filteredDeviceItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            isActive
                              ? 'bg-red-50 text-red-800'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-red-700' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                )}
              </>
            );
          })()}
        </div>

        {/* Sidebar Footer: Active Role, Quick Login/Password & Lab Reset */}
        <div className="p-4 border-t border-slate-200 space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('admin');
              setMobileMenuOpen(false);
            }}
            className="w-full text-left p-2.5 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-slate-900 truncate">
              Role: {policy.label}
              {rbac.previewRole ? ' (Preview)' : ''}
            </div>
            <div className="text-[11px] text-slate-500 truncate mt-0.5">
              {serverAuth.serverUser
                ? `Signed in: ${serverAuth.serverUser.username}`
                : rbac.user
                  ? rbac.user.email
                  : 'Not signed in · Click Login below'}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              openAccountAuthModal(serverAuth.serverUser ? 'change' : 'login')
            }
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {serverAuth.serverUser
              ? 'Account / Password / 2FA'
              : serverAuth.backendAvailable && !serverAuth.initialized
                ? 'Create Admin & Operator Login'
                : 'Admin / Operator Login'}
          </button>

          {serverAuth.serverUser?.role === 'super_admin' && (
            <button
              type="button"
              onClick={() => openAccountAuthModal('operators')}
              className="w-full text-center text-[11px] font-medium text-red-700 hover:text-red-900 py-0.5 cursor-pointer"
            >
              + Create Operator Username / Password
            </button>
          )}

          {!serverAuth.serverUser && serverAuth.backendAvailable && serverAuth.initialized && (
            <button
              type="button"
              onClick={() => openAccountAuthModal('forgot')}
              className="w-full text-center text-[11px] font-medium text-red-700 hover:text-red-900 py-0.5 cursor-pointer"
            >
              Forgot Password? Reset with Key
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSignOutAll()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-red-800 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out to Login Page
          </button>

          <button
            type="button"
            onClick={handleResetLab}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Sample Lab
          </button>

          <div className="pt-2 border-t border-slate-200 text-center space-y-0.5">
            <div className="text-[10px] font-semibold text-slate-700 leading-tight">
              © {new Date().getFullYear()} Mitendra Prasai
            </div>
            <div className="text-[9.5px] text-slate-500 leading-tight">
              डिजाइन र सम्पूर्ण स्वामित्व: मितेन्द्र प्रसाई
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Bar Contract: Breadcrumb on left, 2 primary action buttons on right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md border border-slate-200"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 truncate">
                {activeDevice.hostname}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="text-slate-600 truncate">{activeNavLabel}</span>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-xs font-mono text-slate-500 whitespace-nowrap">
                {activeDevice.vendor} · {policy.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(() => {
              const today = getTodayAdBs();
              return (
                <div
                  title={`AD: ${today.ad} | BS: ${today.bs} (${today.bsPretty}) | Nepal FY ${today.fiscalYear}`}
                  className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-mono text-slate-700 whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 text-red-700" />
                  <span>{today.ad}</span>
                  <span className="text-slate-300">|</span>
                  <span className="font-semibold text-slate-900">{today.bsPretty} BS</span>
                </div>
              );
            })()}
            {/* Connected Field Portal Switcher */}
            <div className="relative" ref={portalMenuRef}>
              <button
                type="button"
                onClick={() => setPortalMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                title="Switch to any connected field portal URL"
              >
                <Globe className="w-3.5 h-3.5 text-red-700" />
                <span className="hidden sm:inline">{activePortalDef.shortLabel} Portal</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {portalMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-40">
                  <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Connected Field Portals
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPortalMenuOpen(false);
                        setActiveTab('portals');
                      }}
                      className="text-[10px] font-semibold text-red-700 hover:underline cursor-pointer"
                    >
                      Customize
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1">
                    <button
                      type="button"
                      onClick={() => navigateToPortal('hub')}
                      className="w-full px-3 py-2 text-left text-xs font-semibold text-red-800 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span>All Portals Directory Hub</span>
                    </button>
                    {PORTAL_DEFINITIONS.map((def) => {
                      const isCurrent = def.id === activePortalId;
                      return (
                        <button
                          key={def.id}
                          type="button"
                          onClick={() => navigateToPortal(def.id)}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                            isCurrent
                              ? 'bg-slate-100 font-semibold text-slate-900'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <PortalIcon iconKey={def.iconKey} className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                            <span className="truncate">{def.shortLabel}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            ?portal={def.slug}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('help-center')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'help-center'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'text-slate-800 bg-white border-slate-300 hover:bg-slate-50'
              }`}
              title="Open Help Center — how every module works"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Help Center</span>
            </button>
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={!policy.canSaveFlash}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {policy.canSaveFlash ? (
                <Save className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              )}
              Save Flash
              {activeDevice.unsavedChanges > 0 && (
                <span className="font-mono text-red-700 font-semibold tabular-nums">
                  ({activeDevice.unsavedChanges})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenConnectModal}
              disabled={!policy.canConnectDevices}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Connect Device
            </button>
          </div>
        </header>

        {/* Newly Issued One-Time Recovery Key Banner (visible after First-Run Setup or Owner Reset) */}
        {serverAuth.issuedRecoveryKey && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-950 space-y-0.5">
              <div className="font-semibold">
                Save One-Time Recovery Key for &ldquo;{serverAuth.issuedRecoveryKey.username}&rdquo;
              </div>
              <div className="text-[11px] text-amber-800">
                {serverAuth.issuedRecoveryKey.reason}. Copy and store it safely before hiding.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <code className="px-2.5 py-1 bg-white border border-amber-300 rounded font-mono text-xs font-semibold text-slate-900 select-all">
                {serverAuth.issuedRecoveryKey.key}
              </code>
              <button
                type="button"
                onClick={() =>
                  void handleCopyIssuedRecoveryKey(serverAuth.issuedRecoveryKey!.key)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded whitespace-nowrap cursor-pointer"
              >
                {copiedRecoveryKey ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedRecoveryKey ? 'Copied' : 'Copy Key'}
              </button>
              <button
                type="button"
                onClick={serverAuth.clearIssuedRecoveryKey}
                className="text-xs font-medium text-amber-900 hover:text-amber-950 underline whitespace-nowrap cursor-pointer"
              >
                I Saved It — Hide
              </button>
            </div>
          </div>
        )}

        {/* Role Preview Warning Strip */}
        {rbac.previewRole && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <span>
              Testing privilege restrictions as <strong>{policy.label}</strong>. Some edit buttons and raw CLI actions may be locked.
            </span>
            <button
              type="button"
              onClick={() => rbac.setPreviewRole(null)}
              className="font-semibold underline hover:text-amber-950 cursor-pointer"
            >
              Return to {rbac.rolePolicies[rbac.assignedRole].label}
            </button>
          </div>
        )}

        {/* Action Feedback Banner */}
        {toastMessage && (
          <div
            role="status"
            className="bg-slate-900 text-white text-xs px-6 py-2.5 flex items-center justify-between gap-4"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-8 print:p-0 print:max-w-none print:space-y-0">
          {!canViewTab(activeTab) ? (
            <div className="bg-white rounded-xl border border-amber-200 p-8 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-700">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
              <p className="text-sm text-slate-600">
                Your current role (<strong>{policy.label}</strong>) does not have <strong>View</strong> privilege for <strong>{activeNavLabel}</strong>. Ask your Super Admin to enable it in Admin Panel &rarr; Privileges.
              </p>
              <button
                type="button"
                onClick={() => {
                  const firstAllowed = ispNavItems.find((i) => canViewTab(i.id));
                  setActiveTab(firstAllowed ? firstAllowed.id : 'dashboard');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Go to Allowed Page
              </button>
            </div>
          ) : (
            <>
          {easyHints && EASY_TAB_HINTS[activeTab] && (
            <div className="print:hidden bg-emerald-50/80 border border-emerald-200 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start sm:items-center gap-2 text-emerald-950 min-w-0">
                <HelpCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
                <span className="leading-snug">
                  <strong className="font-semibold">{EASY_TAB_HINTS[activeTab].shortNe}:</strong>{' '}
                  {EASY_TAB_HINTS[activeTab].tip}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {EASY_TAB_HINTS[activeTab].nextTab &&
                  EASY_TAB_HINTS[activeTab].nextLabel &&
                  canViewTab(EASY_TAB_HINTS[activeTab].nextTab!) && (
                    <button
                      type="button"
                      onClick={() => setActiveTab(EASY_TAB_HINTS[activeTab].nextTab as NavTab)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md whitespace-nowrap cursor-pointer"
                    >
                      Next: {EASY_TAB_HINTS[activeTab].nextLabel} &rarr;
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setEasyHints(false)}
                  className="text-[11px] font-medium text-emerald-800 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Hide
                </button>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <IspExecutiveDashboard
              devices={devices}
              ispState={ispState}
              ispHubState={ispHubState}
              onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'portals' && (
            <PortalDirectoryAndCustomizer
              configs={portalConfigs.configs}
              canEdit={canCustomizePortals}
              saving={portalConfigs.saving}
              syncError={portalConfigs.syncError}
              onSavePortal={portalConfigs.savePortalConfig}
              onApplyThemeToAll={portalConfigs.applyThemeToAll}
              onResetPortal={portalConfigs.resetPortalConfig}
              onSwitchPortal={navigateToPortal}
            />
          )}

          {activeTab === 'noc' && (
            <IspCommandCenter
              devices={devices}
              activeDeviceId={activeDevice.id}
              ispState={ispState}
              onSelectDevice={handleSelectDevice}
              onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
              onCreateTicketFromOnt={handleCreateTicketFromOnt}
              onSaveAllUnsaved={handleSaveAllUnsaved}
            />
          )}

          {activeTab === 'iptv' && (
            <IspIptvManager
              devices={devices}
              activeDevice={activeDevice}
              subscribers={ispState.subscribers}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'isp-launch' && (
            <IspLaunchHub
              activeDevice={activeDevice}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'network-pipeline' && (
            <IspNetworkPipeline
              devices={devices}
              nasEntries={ispHubState.nasEntries}
              subscribers={ispState.subscribers}
              onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'api-reference' && <IspApiReference />}

          {activeTab === 'docker-deploy' && (
            <IspDockerDashboard
              serverBearerToken={serverAuth.bearerToken}
              onOpenLogin={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'help-center' && (
            <IspHelpCenter onNavigateTab={(tab) => setActiveTab(tab as NavTab)} />
          )}

          {activeTab === 'blueprint-pdf' && (
            <IspBlueprintPdf onNavigateTab={(tab) => setActiveTab(tab as NavTab)} />
          )}

          {activeTab === 'install-video' && <IspInstallVideoGuide />}

          {activeTab === 'tr069-acs' && (
            <IspTr069AcsManager
              activeDevice={activeDevice}
              subscribers={ispState.subscribers}
            />
          )}

          {activeTab === 'ip-phone-branch' && (
            <IspIpPhoneBranchHub
              branches={ispHubState.branches}
              onOpenChat={() => setActiveTab('employee-chat')}
            />
          )}

          {activeTab === 'employee-chat' && (
            <IspEmployeeChat
              branches={ispHubState.branches}
              serverBearerToken={serverAuth.bearerToken}
              onOpenLogin={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'cctv-ftp' && (
            <IspCctvFtpManager
              branches={ispHubState.branches}
              serverBearerToken={serverAuth.bearerToken}
              onOpenLogin={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'subscribers' && (
            <IspSubscriberManager
              ispName={ispState.ispName}
              currency={ispState.currency}
              settings={ispState.settings ?? DEFAULT_BILLING_SETTINGS}
              devices={devices}
              branches={ispHubState.branches}
              plans={ispState.plans}
              subscribers={ispState.subscribers}
              payments={ispState.payments ?? []}
              actorName={actorName}
              serverBearerToken={serverAuth.bearerToken}
              onSaveSettings={handleSaveSettings}
              onAddSubscriber={handleAddSubscriber}
              onUpdateSubscriber={handleUpdateSubscriber}
              onDeleteSubscriber={handleDeleteSubscriber}
              onAddPlan={handleAddPlan}
              onUpdatePlan={handleUpdatePlan}
              onDeletePlan={handleDeletePlan}
              onRecordPayment={handleRecordPayment}
              onTransferSubscriberCredit={handleTransferSubscriberCredit}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'client-portal' && (
            <ClientPppoePortal
              ispName={ispState.ispName}
              settings={ispState.settings ?? DEFAULT_BILLING_SETTINGS}
              plans={ispState.plans}
              subscribers={ispState.subscribers}
              payments={ispState.payments ?? []}
              devices={devices}
              portalConfig={portalConfigs.configs.client}
              onSwitchPortal={navigateToPortal}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'monitoring' && (
            <IspLinkMonitor
              devices={devices}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'user-logs' && (
            <SubscriberGraylogExplorer
              canAdd={getTabAccess('user-logs').add}
              canDelete={getTabAccess('user-logs').delete}
              getAuthHeaders={async () => {
                const headers: Record<string, string> = {};
                if (serverAuth.bearerToken) {
                  headers.Authorization = `Bearer ${serverAuth.bearerToken}`;
                } else if (rbac.user) {
                  try {
                    const token = await rbac.user.getIdToken();
                    if (token) headers['x-firebase-id-token'] = token;
                  } catch {
                    // ignore token fetch error
                  }
                }
                return headers;
              }}
            />
          )}

          {activeTab === 'inventory' && (
            <IspInventoryManager
              subscribers={ispState.subscribers}
              branches={ispHubState.branches}
              currencyCode={ispState.currency}
            />
          )}

          {activeTab === 'employees' && (
            <IspEmployeePayroll
              settings={ispState.settings ?? DEFAULT_BILLING_SETTINGS}
              branches={ispHubState.branches}
            />
          )}

          {(activeTab === 'resellers' || activeTab === 'pppoe-nas') && (
            <IspResellerRadiusManager
              devices={devices}
              activeDevice={activeDevice}
              currency={ispState.currency}
              branches={ispHubState.branches}
              radiusServer={ispHubState.radiusServer}
              nasEntries={ispHubState.nasEntries}
              walletLedger={ispHubState.walletLedger}
              userPrivileges={ispHubState.userPrivileges}
              actorName={actorName}
              canManageResellers={ispPerms.canManageResellers}
              initialSubView={activeTab === 'pppoe-nas' ? 'nas' : 'branches'}
              onSaveBranch={handleSaveBranch}
              onDeleteBranch={handleDeleteBranch}
              onSaveRadiusServer={handleSaveRadiusServer}
              onSaveNasEntry={handleSaveNasEntry}
              onDeleteNasEntry={handleDeleteNasEntry}
              onWalletTransaction={handleWalletTransaction}
              onTransferBranchBalance={handleTransferBranchBalance}
              onSaveUserPrivilege={handleSaveUserPrivilege}
              onDeleteUserPrivilege={handleDeleteUserPrivilege}
              onAddOperator={(input) => {
                void rbac.addOperator(input);
              }}
              onPushScriptToDevice={handlePushSubscriberScript}
            />
          )}

          {activeTab === 'notifications' && (
            <IspNotificationsHub
              devices={devices}
              activeDevice={activeDevice}
              ispState={ispState}
              branches={ispHubState.branches}
              templates={ispHubState.templates}
              logs={ispHubState.notificationLogs}
              serverBearerToken={serverAuth.bearerToken}
              canSendNotifications={ispPerms.canSendNotifications}
              initialDraft={pendingNotificationDraft}
              onClearInitialDraft={() => setPendingNotificationDraft(null)}
              onAddLog={handleAddNotificationLog}
              onAddTemplate={handleAddNotificationTemplate}
              onDeleteTemplate={handleDeleteNotificationTemplate}
            />
          )}

          {activeTab === 'voice-ai' && (
            <IspVoiceAiAssistant
              devices={devices}
              activeDevice={activeDevice}
              ispState={ispState}
              roleLabel={policy.label}
              serverBearerToken={serverAuth.bearerToken}
              history={ispHubState.voiceHistory}
              canUseVoiceAi={ispPerms.canUseVoiceAi}
              canPushCli={policy.canConfigureVlans}
              onAddHistory={handleAddVoiceHistory}
              onClearHistory={handleClearVoiceHistory}
              onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
              onPushScriptToDevice={handlePushSubscriberScript}
              onOpenNotificationDraft={(draft) => {
                setPendingNotificationDraft(draft);
                setActiveTab('notifications');
              }}
              onCreateTicketFromDraft={handleCreateTicketFromVoiceDraft}
            />
          )}

          {activeTab === 'backup' && (
            <IspBackupSyncCenter
              devices={devices}
              ispState={ispState}
              ispHubState={ispHubState}
              actorName={actorName}
              canManageBackups={ispPerms.canManageBackups}
              onRestoreBackup={handleRestoreBackup}
              onUpdateDriveMeta={handleUpdateDriveMeta}
            />
          )}

          {activeTab === 'ipam' && (
            <IspIpamPlanner
              devices={devices}
              ipBlocks={ispState.ipBlocks}
              onAddIpBlock={handleAddIpBlock}
              onDeleteIpBlock={handleDeleteIpBlock}
            />
          )}

          {activeTab === 'tools' && (
            <IspCalculators
              activeDevice={activeDevice}
              onRunGuidedDiagnostic={handleRunGuidedDiagnostic}
            />
          )}

          {activeTab === 'tickets' && (
            <IspTicketManager
              ispName={ispState.ispName}
              devices={devices}
              tickets={ispState.tickets}
              authorName={serverAuth.serverUser?.username ?? rbac.user?.email ?? 'NOC Engineer'}
              onAddTicket={handleAddTicket}
              onUpdateTicket={handleUpdateTicket}
              onDeleteTicket={handleDeleteTicket}
            />
          )}

          {activeTab === 'simple' && (
            <SimpleGuiCenter
              key={activeDevice.id}
              device={activeDevice}
              policy={policy}
              onCreateVlan={handleCreateVlan}
              onRegisterOnt={handleRegisterOnt}
              onUpdateSwitchPort={handleUpdateSwitchPort}
              onRenameDevice={handleRenameDevice}
              onSaveFlash={handleSaveConfig}
              onRefreshAutofind={handleRefreshAutofind}
              onRunGuidedDiagnostic={handleRunGuidedDiagnostic}
              onNavigateTab={(tab) => setActiveTab(tab)}
              serverBearerToken={serverAuth.bearerToken}
              onOpenLogin={() => setActiveTab('admin')}
            />
          )}

          {activeTab === 'overview' && (
            <ChassisView
              key={activeDevice.id}
              device={activeDevice}
              onSelectSwitchPort={(portName) => setFocusedSwitchPort(portName)}
              onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
            />
          )}

          {activeTab === 'bng' && (
            <BngServiceManager
              key={activeDevice.id}
              device={activeDevice}
              policy={policy}
              onAddBngService={handleAddBngService}
              onToggleBngService={handleToggleBngService}
              onDeleteBngService={handleDeleteBngService}
            />
          )}

          {activeTab === 'nat' && (
            <NatConfigManager
              key={activeDevice.id}
              device={activeDevice}
              policy={policy}
              onAddNatRule={handleAddNatRule}
              onToggleNatRule={handleToggleNatRule}
              onDeleteNatRule={handleDeleteNatRule}
            />
          )}

          {activeTab === 'mikrotik-split' && (
            <MikroTikSplitManager
              activeDevice={activeDevice}
              policy={policy}
              onPushScriptToDevice={handlePushMikroTikSplitScript}
            />
          )}

          {activeTab === 'firewall' && (
            <IspFirewallManager
              activeDevice={activeDevice}
              policy={policy}
              onPushScriptToDevice={handlePushFirewallScript}
            />
          )}

          {activeTab === 'vlans' && (
            <VlanManager
              key={activeDevice.id}
              device={activeDevice}
              onCreateVlan={handleCreateVlan}
              onDeleteVlan={handleDeleteVlan}
              onTogglePortBinding={handleTogglePortBinding}
            />
          )}

          {activeTab === 'onts' && activeDevice.type === 'olt' && (
            <OntManager
              key={activeDevice.id}
              device={activeDevice}
              onRegisterOnt={handleRegisterOnt}
              onUpdateOntProvisioning={handleUpdateOntProvisioning}
              onDeleteOnt={handleDeleteOnt}
              onRebootOnt={handleRebootOnt}
              onRefreshAutofind={handleRefreshAutofind}
            />
          )}

          {activeTab === 'profiles' && activeDevice.type === 'olt' && (
            <ProfileManager
              key={activeDevice.id}
              device={activeDevice}
              onAddDbaProfile={handleAddDbaProfile}
            />
          )}

          {activeTab === 'ports' && activeDevice.type === 'switch' && (
            <SwitchPortManager
              key={activeDevice.id}
              device={activeDevice}
              initialPortName={focusedSwitchPort}
              onUpdatePort={handleUpdateSwitchPort}
            />
          )}

          {activeTab === 'admin' && (
            <AdminPanel
              user={rbac.user}
              authError={rbac.authError}
              loadingCloud={rbac.loadingCloud}
              isCloudAdmin={rbac.isCloudAdmin}
              assignedRole={serverAuth.serverUser?.role ?? rbac.assignedRole}
              effectiveRole={resolvedRole}
              previewRole={rbac.previewRole}
              canManageAdminPanel={canManageAdmin}
              rolePolicies={rbac.rolePolicies}
              operators={rbac.operators}
              auditLogs={rbac.auditLogs}
              onSignInGoogle={() => void rbac.signInWithGoogle()}
              onSignOut={() => void rbac.signOutUser()}
              onSetPreviewRole={rbac.setPreviewRole}
              onTogglePermission={(roleId, key) =>
                void rbac.toggleRolePermission(roleId, key)
              }
              onAddOperator={(input) => void rbac.addOperator(input)}
              onUpdateOperator={(opId, patch) =>
                void rbac.updateOperatorRoleOrStatus(opId, patch)
              }
              onRemoveOperator={(opId) => void rbac.removeOperator(opId)}
              serverAuth={serverAuth}
              accessMatrix={accessMatrix}
            />
          )}

          {activeTab === 'manual' && (
            <UserManual activeDevice={activeDevice} devices={devices} />
          )}

          {activeTab === 'cli' && (
            <CliTerminal
              key={activeDevice.id}
              device={activeDevice}
              cliMode={currentCliMode}
              onRunCommand={handleRunCliCommand}
              onClearHistory={handleClearCliHistory}
              canRunRawCli={policy.canRunRawCli}
              roleLabel={policy.label}
            />
          )}

          {/* Live Synchronized CLI Dock below GUI Views (collapsed by default for simplicity) */}
          {activeTab !== 'cli' && activeTab !== 'admin' && activeTab !== 'manual' && activeTab !== 'blueprint-pdf' && (
            <div className="pt-2 print:hidden">
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={() => setCliDockOpen((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-950 cursor-pointer"
                >
                  {cliDockOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronUp className="w-4 h-4" />
                  )}
                  Behind-the-Scenes {activeDevice.vendor} CLI Output ({activeDevice.hostname})
                </button>
                <span className="text-xs text-slate-500">
                  {cliDockOpen
                    ? 'Click to hide technical terminal'
                    : 'Optional: click to inspect auto-generated CLI commands'}
                </span>
              </div>

              {cliDockOpen && (
                <CliTerminal
                  device={activeDevice}
                  cliMode={currentCliMode}
                  onRunCommand={handleRunCliCommand}
                  onClearHistory={handleClearCliHistory}
                  compact
                  canRunRawCli={policy.canRunRawCli}
                  roleLabel={policy.label}
                />
              )}
            </div>
          )}
            </>
          )}
        </main>

        {/* Global Persistent Ownership Footer (visible across every tab and in print) */}
        <footer className="mt-auto border-t border-slate-200 bg-white px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-600 shrink-0">
          <span className="font-semibold text-slate-800">{OWNERSHIP_FULL_EN}</span>
          <span className="text-slate-500">{OWNERSHIP_FULL_NE}</span>
        </footer>
      </div>

      {/* CLI Session Connection Dialog */}
      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onConnectDevice={handleConnectNewDevice}
      />

      {/* Admin & Operator Login / Change Password / Forgot Password Modal */}
      {accountAuthModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setAccountAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-4xl my-auto shadow-xl rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <AdminPasswordAuthCard
              serverAuth={serverAuth}
              rolePolicies={rbac.rolePolicies}
              initialMode={accountAuthModalMode}
              onCloseModal={() => setAccountAuthModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
