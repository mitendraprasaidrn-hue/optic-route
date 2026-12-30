import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShieldOff,
  Terminal,
  Trash2,
  UserX,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import {
  BillingStatus,
  CURRENCY_OPTIONS,
  ConnectionType,
  IspBillingSettings,
  NEPALI_PAYMENT_METHODS,
  PaymentMethod,
  PaymentTransaction,
  ServicePlan,
  SubscriberRecord,
  formatMoney,
} from '../types/isp';
import { ResellerBranchRecord } from '../types/ispHub';
import { downloadTextFile, escapeCsvCell, nowTimestampString } from '../data/initialIspData';
import {
  buildAllBypassUsersScript,
  buildAllKickUsersScript,
  buildPppoeBypassScript,
  buildPppoeKickScript,
  buildSubscriberScript,
  ExportScriptTarget,
} from '../utils/ispMathEngine';
import { toBsDate } from '../utils/nepaliDate';
import { NepalPaymentGatewayPanel } from './NepalPaymentGatewayPanel';

interface IspSubscriberManagerProps {
  ispName: string;
  currency: string;
  settings: IspBillingSettings;
  devices: NetworkDevice[];
  branches: ResellerBranchRecord[];
  plans: ServicePlan[];
  subscribers: SubscriberRecord[];
  payments: PaymentTransaction[];
  actorName: string;
  serverBearerToken?: string | null;
  onSaveSettings: (settings: IspBillingSettings) => void;
  onAddSubscriber: (sub: SubscriberRecord, initialPayment?: PaymentTransaction) => void;
  onUpdateSubscriber: (sub: SubscriberRecord) => void;
  onDeleteSubscriber: (id: string) => void;
  onAddPlan: (plan: ServicePlan) => void;
  onUpdatePlan: (plan: ServicePlan, syncSubscribers: boolean) => void;
  onDeletePlan: (id: string) => void;
  onRecordPayment: (payment: PaymentTransaction) => void;
  onTransferSubscriberCredit: (input: {
    fromSubId: string;
    toSubId: string;
    amount: number;
    reference: string;
  }) => void;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
}

const SCRIPT_TARGETS: { id: ExportScriptTarget; label: string }[] = [
  { id: 'mikrotik', label: 'MikroTik RouterOS' },
  { id: 'freeradius', label: 'FreeRADIUS SQL' },
  { id: 'huawei', label: 'Huawei VRP/ME60' },
  { id: 'cisco', label: 'Cisco IOS-XE' },
  { id: 'juniper', label: 'Juniper Junos' },
];

export function IspSubscriberManager({
  ispName,
  currency,
  settings,
  devices,
  branches,
  plans,
  subscribers,
  payments,
  actorName,
  serverBearerToken = null,
  onSaveSettings,
  onAddSubscriber,
  onUpdateSubscriber,
  onDeleteSubscriber,
  onAddPlan,
  onUpdatePlan,
  onDeletePlan,
  onRecordPayment,
  onTransferSubscriberCredit,
  onPushScriptToDevice,
}: IspSubscriberManagerProps) {
  const [subView, setSubView] = useState<'subscribers' | 'online' | 'bypass' | 'nepal_pay' | 'plans' | 'payments' | 'settings' | 'export'>('subscribers');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BillingStatus | 'Bypassed' | 'Online' | 'Offline'>('All');
  const [onlineFilter, setOnlineFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [sessionRefreshTick, setSessionRefreshTick] = useState(0);
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [payMethodFilter, setPayMethodFilter] = useState<'All' | PaymentMethod>('All');
  const [scriptTarget, setScriptTarget] = useState<ExportScriptTarget>('mikrotik');
  const [copiedScript, setCopiedScript] = useState(false);

  // PPPoE Bypass & Kick User state
  const [bypassModalSub, setBypassModalSub] = useState<SubscriberRecord | null>(null);
  const [bypassModalTab, setBypassModalTab] = useState<'bypass' | 'kick' | 'restore'>('bypass');
  const [bypassReasonInput, setBypassReasonInput] = useState('');
  const [showBypassPassword, setShowBypassPassword] = useState(false);
  const [bypassScriptTarget, setBypassScriptTarget] = useState<ExportScriptTarget>('mikrotik');
  const [bypassExportMode, setBypassExportMode] = useState<'all-bypass' | 'all-kick-bypass' | 'all-kick-active'>('all-bypass');
  const [quickBypassSubId, setQuickBypassSubId] = useState(subscribers[0]?.id ?? '');
  const [quickBypassReason, setQuickBypassReason] = useState('Emergency PPPoE login bypass');
  const [copiedBypass, setCopiedBypass] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Add / Edit Subscriber modal
  const [editingSub, setEditingSub] = useState<SubscriberRecord | null>(null);
  const [isNewSub, setIsNewSub] = useState(false);
  const [subPaymentMethod, setSubPaymentMethod] = useState<PaymentMethod>('eSewa');
  const [subPaymentRef, setSubPaymentRef] = useState('NEW-SUB');
  const [recordInitialPay, setRecordInitialPay] = useState(true);

  // Add / Edit Plan modal
  const [editingPlan, setEditingPlan] = useState<ServicePlan | null>(null);
  const [isNewPlan, setIsNewPlan] = useState(false);
  const [syncPlanSubs, setSyncPlanSubs] = useState(true);

  // Recharge / Renew modal
  const [rechargeSub, setRechargeSub] = useState<SubscriberRecord | null>(null);
  const [rechargeMonths, setRechargeMonths] = useState(1);
  const [rechargeDiscount, setRechargeDiscount] = useState(0);
  const [rechargeMethod, setRechargeMethod] = useState<PaymentMethod>('eSewa');
  const [rechargeRef, setRechargeRef] = useState('');
  const [rechargeNotes, setRechargeNotes] = useState('');

  // Plan Change modal
  const [planChangeSub, setPlanChangeSub] = useState<SubscriberRecord | null>(null);
  const [targetPlanId, setTargetPlanId] = useState(plans[0]?.id ?? '');
  const [changeMethod, setChangeMethod] = useState<PaymentMethod>('eSewa');
  const [changeRef, setChangeRef] = useState('');
  const [pushSpeedScript, setPushSpeedScript] = useState(true);

  // Transfer modal (Branch/Device OR Credit to another client)
  const [transferSub, setTransferSub] = useState<SubscriberRecord | null>(null);
  const [transferMode, setTransferMode] = useState<'branch' | 'credit'>('branch');
  const [transferBranchId, setTransferBranchId] = useState(branches[0]?.id ?? '');
  const [transferDeviceId, setTransferDeviceId] = useState(devices[0]?.id ?? '');
  const [transferVlan, setTransferVlan] = useState('100');
  const [transferToSubId, setTransferToSubId] = useState('');
  const [transferCreditAmt, setTransferCreditAmt] = useState('500');
  const [transferRef, setTransferRef] = useState('CREDIT-XFER');

  // Receipt modal & delete confirm
  const [receiptTx, setReceiptTx] = useState<PaymentTransaction | null>(null);
  const [invoiceSub, setInvoiceSub] = useState<SubscriberRecord | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ kind: 'sub' | 'plan'; id: string; label: string } | null>(null);

  // Billing Settings draft
  const [settingsDraft, setSettingsDraft] = useState<IspBillingSettings>(settings);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  const curCode = settings.currencyCode || currency || 'NPR';
  const curSymbol = settings.currencySymbol || 'Rs.';

  const planMap = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans]);

  const sessionMap = useMemo(() => {
    const map = new Map<
      string,
      {
        online: boolean;
        uptime: string;
        sessionIp: string;
        callerMac: string;
        rxMbps: number;
        txMbps: number;
        lastSeen: string;
      }
    >();
    subscribers.forEach((s, idx) => {
      const seed = Array.from(s.id + s.username).reduce((a, c) => a + c.charCodeAt(0), 0) + sessionRefreshTick * 7;
      const defaultOnline =
        s.status === 'Active'
          ? (idx === 2 ? false : true)
          : s.status === 'Due Soon'
            ? (seed % 3 !== 0)
            : false;
      const online = typeof s.pppoeOnline === 'boolean' ? s.pppoeOnline : defaultOnline;
      const plan = planMap.get(s.planId);
      const maxMbps = Math.max(10, plan?.downMbps ?? 50);
      const hrs = 2 + (seed % 96);
      const mins = (seed * 3) % 60;
      const days = Math.floor(hrs / 24);
      const remHrs = hrs % 24;
      const rxMbps = online
        ? Number((Math.min(maxMbps * 0.85, 2.5 + ((seed * 13) % Math.max(8, Math.round(maxMbps * 0.55))))).toFixed(1))
        : 0;
      const txMbps = online ? Number((rxMbps * (0.18 + (seed % 12) * 0.015)).toFixed(1)) : 0;
      map.set(s.id, {
        online,
        uptime: online ? (s.pppoeUptime || (days > 0 ? `${days}d ${remHrs}h ${mins}m` : `${remHrs}h ${mins}m`)) : '—',
        sessionIp: online
          ? (s.pppoeSessionIp || (s.ipAssignment && s.ipAssignment !== 'Dynamic Pool' ? s.ipAssignment : `100.64.${(idx + 1) % 20}.${10 + (seed % 220)}`))
          : '—',
        callerMac: s.pppoeCallerMac || s.macAddress || `A4:93:3F:${((seed + 10) % 89 + 10).toString()}:${((seed + 22) % 89 + 10).toString()}:${((idx + 41) % 89 + 10).toString()}`,
        rxMbps: typeof s.pppoeRxMbps === 'number' && online ? s.pppoeRxMbps : rxMbps,
        txMbps: typeof s.pppoeTxMbps === 'number' && online ? s.pppoeTxMbps : txMbps,
        lastSeen: online ? 'Connected now' : (s.pppoeLastSeen || `${(idx % 5) + 1}h ${12 + (seed % 40)}m ago`),
      });
    });
    return map;
  }, [subscribers, planMap, sessionRefreshTick]);

  const filteredSubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      const sess = sessionMap.get(s.id);
      if (statusFilter === 'Bypassed') {
        if (!s.pppoeBypass) return false;
      } else if (statusFilter === 'Online') {
        if (!sess?.online) return false;
      } else if (statusFilter === 'Offline') {
        if (sess?.online) return false;
      } else if (statusFilter !== 'All' && s.status !== statusFilter) {
        return false;
      }
      if (planFilter !== 'all' && s.planId !== planFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.accountCode.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.ipAssignment.toLowerCase().includes(q) ||
        s.ontSn.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.branchName || '').toLowerCase().includes(q) ||
        (sess?.sessionIp || '').toLowerCase().includes(q)
      );
    });
  }, [subscribers, search, statusFilter, planFilter, sessionMap]);

  const filteredOnlineSubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      const sess = sessionMap.get(s.id);
      if (onlineFilter === 'online' && !sess?.online) return false;
      if (onlineFilter === 'offline' && sess?.online) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.accountCode.toLowerCase().includes(q) ||
        s.deviceName.toLowerCase().includes(q) ||
        (sess?.sessionIp || '').toLowerCase().includes(q) ||
        (sess?.callerMac || '').toLowerCase().includes(q)
      );
    });
  }, [subscribers, onlineFilter, search, sessionMap]);

  const bypassedSubscribers = useMemo(
    () => subscribers.filter((s) => Boolean(s.pppoeBypass)),
    [subscribers]
  );

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (payMethodFilter !== 'All' && p.method !== payMethodFilter) return false;
      if (!q) return true;
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.subscriberName.toLowerCase().includes(q) ||
        p.accountCode.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q)
      );
    });
  }, [payments, payMethodFilter, search]);

  const summary = useMemo(() => {
    let active = 0;
    let dueSoon = 0;
    let suspended = 0;
    let bypassed = 0;
    let onlineCount = 0;
    let offlineCount = 0;
    let totalRxMbps = 0;
    let totalTxMbps = 0;
    let mrr = 0;
    for (const s of subscribers) {
      const sess = sessionMap.get(s.id);
      if (sess?.online) {
        onlineCount += 1;
        totalRxMbps += sess.rxMbps;
        totalTxMbps += sess.txMbps;
      } else {
        offlineCount += 1;
      }
      if (s.pppoeBypass) bypassed += 1;
      if (s.status === 'Active') {
        active += 1;
        mrr += s.monthlyFee;
      } else if (s.status === 'Due Soon') {
        dueSoon += 1;
        mrr += s.monthlyFee;
      } else {
        suspended += 1;
      }
    }
    const totalCollected = payments
      .filter((p) => p.type === 'Recharge' || p.type === 'Subscription' || p.type === 'Plan Change' || p.type === 'Balance Top-Up')
      .reduce((acc, p) => acc + p.totalAmount, 0);
    return {
      active,
      dueSoon,
      suspended,
      bypassed,
      onlineCount,
      offlineCount,
      totalRxMbps: Number(totalRxMbps.toFixed(1)),
      totalTxMbps: Number(totalTxMbps.toFixed(1)),
      mrr,
      totalCollected,
    };
  }, [subscribers, payments, sessionMap]);

  const generatedScript = useMemo(
    () => buildSubscriberScript(subscribers, plans, scriptTarget),
    [subscribers, plans, scriptTarget]
  );

  const activeDeviceIp = devices[0]?.ipAddress || '<NAS_IP>';

  const combinedBypassScript = useMemo(() => {
    if (bypassExportMode === 'all-bypass') {
      return buildAllBypassUsersScript(subscribers, plans, bypassScriptTarget, activeDeviceIp);
    }
    if (bypassExportMode === 'all-kick-bypass') {
      return buildAllKickUsersScript(bypassedSubscribers, bypassScriptTarget, activeDeviceIp);
    }
    const activeSubs = subscribers.filter((s) => s.status === 'Active' || s.status === 'Due Soon');
    return buildAllKickUsersScript(activeSubs, bypassScriptTarget, activeDeviceIp);
  }, [bypassExportMode, subscribers, bypassedSubscribers, plans, bypassScriptTarget, activeDeviceIp]);

  function flashAction(message: string) {
    setActionToast(message);
    window.setTimeout(() => setActionToast((cur) => (cur === message ? null : cur)), 3200);
  }

  function openBypassModal(sub: SubscriberRecord, tab: 'bypass' | 'kick' | 'restore' = 'bypass') {
    setBypassModalSub(sub);
    setBypassModalTab(tab);
    setBypassReasonInput(sub.pppoeBypassReason || 'Temporary PPPoE password bypass');
    setShowBypassPassword(false);
  }

  function handleSetBypass(sub: SubscriberRecord, enable: boolean, reason: string, pushNow: boolean) {
    const cleanReason = reason.trim() || 'Temporary PPPoE login bypass';
    const updated: SubscriberRecord = {
      ...sub,
      pppoeBypass: enable,
      pppoeBypassReason: enable ? cleanReason : undefined,
      pppoeBypassAt: enable ? nowTimestampString() : undefined,
    };
    onUpdateSubscriber(updated);
    if (bypassModalSub?.id === sub.id) {
      setBypassModalSub(updated);
    }
    if (pushNow) {
      const script = buildPppoeBypassScript(
        updated,
        planMap.get(sub.planId),
        enable,
        bypassScriptTarget,
        cleanReason,
        devices.find((d) => d.id === sub.deviceId)?.ipAddress || activeDeviceIp
      );
      onPushScriptToDevice(
        enable ? `PPPoE Bypass ON: ${sub.username}` : `PPPoE Bypass OFF: ${sub.username}`,
        script.split('\n')
      );
    }
    flashAction(
      enable
        ? `PPPoE bypass enabled for ${sub.username}${pushNow ? ' and script queued.' : '.'}`
        : `Normal PPPoE auth restored for ${sub.username}${pushNow ? ' and script queued.' : '.'}`
    );
  }

  function handleKickUser(sub: SubscriberRecord, pushNow: boolean) {
    const nasIp = devices.find((d) => d.id === sub.deviceId)?.ipAddress || activeDeviceIp;
    onUpdateSubscriber({
      ...sub,
      pppoeOnline: false,
      pppoeUptime: '—',
      pppoeRxMbps: 0,
      pppoeTxMbps: 0,
      pppoeLastSeen: `Kicked at ${nowTimestampString()}`,
    });
    if (pushNow) {
      const script = buildPppoeKickScript(sub, bypassScriptTarget, nasIp);
      onPushScriptToDevice(`Kick PPPoE Session: ${sub.username}`, script.split('\n'));
      flashAction(`Kicked ${sub.username} offline and queued disconnect command (${bypassScriptTarget.toUpperCase()}).`);
    } else {
      openBypassModal(sub, 'kick');
    }
  }

  function handleReconnectTest(sub: SubscriberRecord) {
    onUpdateSubscriber({
      ...sub,
      pppoeOnline: true,
      pppoeUptime: '0h 1m',
      pppoeLastSeen: 'Connected now',
    });
    flashAction(`Marked ${sub.username} online (session check refreshed).`);
  }

  function buildActiveSessionCheckCli(target: ExportScriptTarget): string[] {
    if (target === 'mikrotik') {
      return [
        '# MikroTik RouterOS — Show Online / Active PPPoE Sessions',
        '/ppp active print detail',
        '/ppp secret print where disabled=no',
      ];
    }
    if (target === 'huawei') {
      return [
        '# Huawei VRP / ME60 — Show Online PPPoE Subscribers',
        'display access-user user-type pppoe summary',
        'display access-user',
      ];
    }
    if (target === 'juniper') {
      return [
        '# Juniper Junos BNG — Show Online PPPoE Subscribers',
        'show subscribers summary',
        'show subscribers extensive',
      ];
    }
    if (target === 'cisco') {
      return [
        '! Cisco IOS-XE — Show Online PPPoE Sessions',
        'show pppoe session all',
        'show pppoe summary',
      ];
    }
    return [
      '# FreeRADIUS — Query Online Active Sessions (radacct)',
      "SELECT username, framedipaddress, callingstationid, acctstarttime, acctsessiontime FROM radacct WHERE acctstoptime IS NULL ORDER BY acctstarttime DESC;",
    ];
  }

  async function handleCopyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBypass(true);
      window.setTimeout(() => setCopiedBypass(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  }

  function computeTaxBreakdown(grossAmount: number, discount: number) {
    const net = Math.max(0, grossAmount - Math.max(0, discount));
    const tscRate =
      settings.tscEnabled &&
      typeof settings.tscPercent === 'number' &&
      Number.isFinite(settings.tscPercent) &&
      settings.tscPercent > 0
        ? settings.tscPercent / 100
        : 0;
    const vatRate =
      settings.vatEnabled &&
      typeof settings.vatPercent === 'number' &&
      Number.isFinite(settings.vatPercent) &&
      settings.vatPercent > 0
        ? settings.vatPercent / 100
        : 0;

    if (tscRate === 0 && vatRate === 0) {
      return { subtotal: Number(net.toFixed(2)), tscAmount: 0, vatAmount: 0, total: Number(net.toFixed(2)) };
    }
    // Nepal IRD standard: VAT applies on (Subtotal + TSC)
    const factor = (1 + tscRate) * (1 + vatRate);
    const subtotal = Number((net / factor).toFixed(2));
    const tscAmount = tscRate > 0 ? Number((subtotal * tscRate).toFixed(2)) : 0;
    const vatAmount = vatRate > 0 ? Number((net - subtotal - tscAmount).toFixed(2)) : 0;
    return {
      subtotal,
      tscAmount,
      vatAmount,
      total: Number(net.toFixed(2)),
    };
  }

  const activeTscLabel = (settings.tscLabel || 'TSC (Telecommunications Service Charge)').trim();
  const activeTscRateDisplay =
    settings.tscEnabled && typeof settings.tscPercent === 'number' && settings.tscPercent > 0
      ? settings.tscPercent
      : 0;

  function nextInvoiceNo(): string {
    return `${settings.invoicePrefix || 'INV-'}${1001 + payments.length}`;
  }

  function openNewSubscriber() {
    const plan = plans[0];
    const dev = devices[0];
    const br = branches[0];
    const today = new Date();
    const cycle = plan?.validityDays || settings.defaultCycleDays || 30;
    const next = new Date(today.getTime() + cycle * 86400 * 1000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    setIsNewSub(true);
    setRecordInitialPay(true);
    setSubPaymentMethod('eSewa');
    setSubPaymentRef(`NEW-${Date.now().toString().slice(-5)}`);
    setEditingSub({
      id: `sub-${Date.now()}`,
      accountCode: `ISP-${1001 + subscribers.length + Math.floor(Math.random() * 90)}`,
      fullName: '',
      phone: '+977-98',
      email: '',
      address: '',
      zone: br?.cityZone || 'POP-Central',
      branchId: br?.id,
      branchName: br?.name,
      planId: plan?.id ?? '',
      connectionType: 'PPPoE',
      username: '',
      password: 'Fiber@2026',
      ipAssignment: '100.64.10.101',
      macAddress: '00:00:00:00:00:00',
      deviceId: dev?.id ?? '',
      deviceName: dev?.hostname ?? 'Core-Router',
      ontSn: '',
      vlanId: plan?.vlanId ?? 100,
      status: 'Active',
      monthlyFee: plan?.monthlyPrice ?? 1400,
      walletBalance: 0,
      currency: curCode,
      installedDate: fmt(today),
      nextBillingDate: fmt(next),
      lastPaymentDate: fmt(today),
      notes: '',
    });
  }

  function handleSaveSubscriber(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSub || !editingSub.fullName.trim() || !editingSub.username.trim()) return;
    const plan = planMap.get(editingSub.planId);
    const dev = devices.find((d) => d.id === editingSub.deviceId);
    const br = branches.find((b) => b.id === editingSub.branchId);
    const finalized: SubscriberRecord = {
      ...editingSub,
      deviceName: dev?.hostname || editingSub.deviceName,
      branchName: br?.name || editingSub.branchName,
      currency: curCode,
      monthlyFee: editingSub.monthlyFee || plan?.monthlyPrice || 0,
      vlanId: editingSub.vlanId || plan?.vlanId || 100,
    };

    if (isNewSub) {
      let initialTx: PaymentTransaction | undefined;
      if (recordInitialPay && finalized.monthlyFee > 0) {
        const tax = computeTaxBreakdown(finalized.monthlyFee, 0);
        initialTx = {
          id: `pay-${Date.now()}`,
          invoiceNumber: nextInvoiceNo(),
          subscriberId: finalized.id,
          accountCode: finalized.accountCode,
          subscriberName: finalized.fullName,
          branchId: finalized.branchId,
          branchName: finalized.branchName,
          type: 'Subscription',
          planName: plan?.name || 'Internet Plan',
          durationMonths: 1,
          subtotal: tax.subtotal,
          discount: 0,
          tscAmount: tax.tscAmount,
          vatAmount: tax.vatAmount,
          totalAmount: tax.total,
          currency: curCode,
          method: subPaymentMethod,
          reference: subPaymentRef.trim() || 'CASH-INITIAL',
          actor: actorName,
          timestamp: nowTimestampString(),
          notes: 'New subscriber activation & first billing cycle',
        };
      }
      onAddSubscriber(finalized, initialTx);
    } else {
      onUpdateSubscriber(finalized);
    }
    setEditingSub(null);
  }

  function openNewPlan() {
    setIsNewPlan(true);
    setEditingPlan({
      id: `plan-${Date.now()}`,
      name: '',
      downMbps: 100,
      upMbps: 100,
      monthlyPrice: 1400,
      wholesalePrice: 1050,
      validityDays: settings.defaultCycleDays || 30,
      vatIncluded: settings.vatEnabled,
      currency: curCode,
      contentionRatio: '1:12',
      poolName: 'CGNAT_RES_POOL',
      vlanId: 100,
      fupNote: 'Unlimited fiber plan',
    });
  }

  function handleSavePlanForm(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan || !editingPlan.name.trim()) return;
    const finalized: ServicePlan = {
      ...editingPlan,
      currency: curCode,
    };
    if (isNewPlan) {
      onAddPlan(finalized);
    } else {
      onUpdatePlan(finalized, syncPlanSubs);
    }
    setEditingPlan(null);
  }

  function handleConfirmRecharge(e: React.FormEvent) {
    e.preventDefault();
    if (!rechargeSub) return;
    const plan = planMap.get(rechargeSub.planId);
    const gross = rechargeSub.monthlyFee * Math.max(1, rechargeMonths);
    const tax = computeTaxBreakdown(gross, rechargeDiscount);
    const daysToAdd = (plan?.validityDays || settings.defaultCycleDays || 30) * Math.max(1, rechargeMonths);
    const base = new Date(rechargeSub.nextBillingDate);
    const start = Number.isNaN(base.getTime()) || base.getTime() < Date.now() ? new Date() : base;
    const next = new Date(start.getTime() + daysToAdd * 86400 * 1000);
    const todayStr = new Date().toISOString().slice(0, 10);

    onUpdateSubscriber({
      ...rechargeSub,
      status: 'Active',
      lastPaymentDate: todayStr,
      nextBillingDate: next.toISOString().slice(0, 10),
    });

    const tx: PaymentTransaction = {
      id: `pay-${Date.now()}`,
      invoiceNumber: nextInvoiceNo(),
      subscriberId: rechargeSub.id,
      accountCode: rechargeSub.accountCode,
      subscriberName: rechargeSub.fullName,
      branchId: rechargeSub.branchId,
      branchName: rechargeSub.branchName,
      type: 'Recharge',
      planName: plan?.name || 'Internet Plan',
      durationMonths: rechargeMonths,
      subtotal: tax.subtotal,
      discount: rechargeDiscount,
      tscAmount: tax.tscAmount,
      vatAmount: tax.vatAmount,
      totalAmount: tax.total,
      currency: curCode,
      method: rechargeMethod,
      reference: rechargeRef.trim() || `${rechargeMethod.toUpperCase()}-${Date.now().toString().slice(-5)}`,
      actor: actorName,
      timestamp: nowTimestampString(),
      notes: rechargeNotes.trim() || `${rechargeMonths} month(s) recharge`,
    };
    onRecordPayment(tx);
    setRechargeSub(null);
    setReceiptTx(tx);
  }

  function handleConfirmPlanChange(e: React.FormEvent) {
    e.preventDefault();
    if (!planChangeSub) return;
    const nextPlan = planMap.get(targetPlanId);
    if (!nextPlan) return;
    const prevPlan = planMap.get(planChangeSub.planId);
    const delta = nextPlan.monthlyPrice - (prevPlan?.monthlyPrice ?? planChangeSub.monthlyFee);
    const tax = computeTaxBreakdown(Math.max(0, delta), 0);

    const updated: SubscriberRecord = {
      ...planChangeSub,
      planId: nextPlan.id,
      monthlyFee: nextPlan.monthlyPrice,
      vlanId: nextPlan.vlanId,
      currency: curCode,
      notes: `${planChangeSub.notes ? planChangeSub.notes + ' | ' : ''}Plan changed to ${nextPlan.name} on ${new Date().toISOString().slice(0, 10)}`,
    };
    onUpdateSubscriber(updated);

    const tx: PaymentTransaction = {
      id: `pay-${Date.now()}`,
      invoiceNumber: nextInvoiceNo(),
      subscriberId: updated.id,
      accountCode: updated.accountCode,
      subscriberName: updated.fullName,
      branchId: updated.branchId,
      branchName: updated.branchName,
      type: 'Plan Change',
      planName: `${prevPlan?.name ?? 'Old'} → ${nextPlan.name}`,
      durationMonths: 1,
      subtotal: tax.subtotal,
      discount: 0,
      tscAmount: tax.tscAmount,
      vatAmount: tax.vatAmount,
      totalAmount: tax.total,
      currency: curCode,
      method: changeMethod,
      reference: changeRef.trim() || `PLAN-${Date.now().toString().slice(-5)}`,
      actor: actorName,
      timestamp: nowTimestampString(),
      notes: delta > 0 ? `Upgrade charge (${nextPlan.downMbps}M/${nextPlan.upMbps}M)` : `Downgrade/switch to ${nextPlan.name}`,
    };
    onRecordPayment(tx);

    if (pushSpeedScript) {
      onPushScriptToDevice(`Plan Change: ${updated.username} → ${nextPlan.name}`, [
        `# Subscriber Plan Change — ${updated.fullName} (${updated.username})`,
        `# New Package: ${nextPlan.name} (${nextPlan.downMbps}M/${nextPlan.upMbps}M) VLAN ${nextPlan.vlanId}`,
        `/ppp secret set [find name="${updated.username}"] profile="${nextPlan.poolName}" comment="${nextPlan.name}"`,
        `/ppp active remove [find name="${updated.username}"]`,
      ]);
    }

    setPlanChangeSub(null);
    setReceiptTx(tx);
  }

  function handleConfirmTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferSub) return;

    if (transferMode === 'branch') {
      const br = branches.find((b) => b.id === transferBranchId);
      const dev = devices.find((d) => d.id === transferDeviceId);
      onUpdateSubscriber({
        ...transferSub,
        branchId: br?.id,
        branchName: br?.name,
        zone: br?.cityZone || transferSub.zone,
        deviceId: dev?.id || transferSub.deviceId,
        deviceName: dev?.hostname || transferSub.deviceName,
        vlanId: Number(transferVlan) || transferSub.vlanId,
        notes: `${transferSub.notes ? transferSub.notes + ' | ' : ''}Transferred to ${br?.name || dev?.hostname || 'new zone'}`,
      });
    } else {
      const amt = Math.max(1, Number(transferCreditAmt) || 0);
      if (!transferToSubId || transferToSubId === transferSub.id) return;
      onTransferSubscriberCredit({
        fromSubId: transferSub.id,
        toSubId: transferToSubId,
        amount: amt,
        reference: transferRef.trim() || `CXFER-${Date.now().toString().slice(-5)}`,
      });
    }
    setTransferSub(null);
  }

  function handleToggleSuspend(sub: SubscriberRecord) {
    const nextStatus: BillingStatus =
      sub.status === 'Suspended' || sub.status === 'Expired' ? 'Active' : 'Suspended';
    onUpdateSubscriber({ ...sub, status: nextStatus });
  }

  function handleExportCsv() {
    const headers = ['Account', 'Full Name', 'Branch', 'Phone', 'Email', 'Plan', 'Username', 'IP', 'ONT SN', 'Device', 'VLAN', 'Status', 'Fee', 'Wallet', 'Next Billing (AD)', 'Next Billing (BS)'];
    const rows = filteredSubs.map((s) => [
      s.accountCode,
      s.fullName,
      s.branchName || '',
      s.phone,
      s.email,
      planMap.get(s.planId)?.name ?? '',
      s.username,
      s.ipAssignment,
      s.ontSn,
      s.deviceName,
      s.vlanId,
      s.status,
      `${curCode} ${s.monthlyFee}`,
      `${curCode} ${s.walletBalance ?? 0}`,
      s.nextBillingDate,
      toBsDate(s.nextBillingDate),
    ]);
    downloadTextFile(
      'optiroute-subscribers.csv',
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n'),
      'text/csv;charset=utf-8'
    );
  }

  function handleExportPaymentsCsv() {
    const headers = ['Invoice', 'Date', 'Type', 'Account', 'Subscriber', 'Branch', 'Plan', 'Method', 'Subtotal', 'Discount', 'TSC', 'VAT', 'Total', 'Ref'];
    const rows = filteredPayments.map((p) => [
      p.invoiceNumber,
      p.timestamp,
      p.type,
      p.accountCode,
      p.subscriberName,
      p.branchName || '',
      p.planName,
      p.method,
      p.subtotal,
      p.discount,
      p.tscAmount ?? 0,
      p.vatAmount,
      p.totalAmount,
      p.reference,
    ]);
    downloadTextFile(
      'optiroute-payments-npr.csv',
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n'),
      'text/csv;charset=utf-8'
    );
  }

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(generatedScript);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleSaveBillingSettings(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings(settingsDraft);
    setSettingsSavedMsg(true);
    window.setTimeout(() => setSettingsSavedMsg(false), 2600);
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Subscribers, Plans, Recharge &amp; Billing ({curCode})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Edit, save &amp; delete plans and subscribers, recharge with eSewa/Khalti/IME Pay/Fonepay/ConnectIPS, change plans, transfer credit or branch, and configure Nepali currency &amp; VAT settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['subscribers', 'Subscribers'],
                ['online', `Online / Offline (${summary.onlineCount} / ${summary.offlineCount})`],
                ['bypass', `PPPoE Bypass (${summary.bypassed})`],
                ['nepal_pay', 'Nepal Payments'],
                ['plans', `Internet Plans (${plans.length})`],
                ['payments', `Payments (${payments.length})`],
                ['settings', 'Billing & NPR Settings'],
                ['export', 'RADIUS / Router Export'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubView(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openNewSubscriber}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Subscribe
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Total / Active Clients</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {subscribers.length} / {summary.active}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSubView('online')}
          className="p-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500">PPPoE Online / Offline</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums flex items-center gap-1.5">
            <span className="text-emerald-700">{summary.onlineCount}</span>
            <span className="text-slate-300">/</span>
            <span className="text-rose-700">{summary.offlineCount}</span>
          </div>
        </button>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Due Soon / Suspended</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {summary.dueSoon} / {summary.suspended}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Monthly Recurring (MRR)</div>
          <div className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatMoney(summary.mrr, curCode, curSymbol)}
          </div>
        </div>
        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Collected in Ledger</div>
          <div className="mt-1 text-xl font-semibold text-emerald-700 font-mono tabular-nums">
            {formatMoney(summary.totalCollected, curCode, curSymbol)}
          </div>
        </div>
      </div>

      {actionToast && (
        <div className="px-4 py-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-900 flex items-center justify-between gap-2">
          <span>{actionToast}</span>
          <button type="button" onClick={() => setActionToast(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: SUBSCRIBERS */}
      {subView === 'subscribers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, PPPoE, phone, branch, ONT SN..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'All' | BillingStatus | 'Bypassed' | 'Online' | 'Offline')
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Online">Online PPPoE ({summary.onlineCount})</option>
                <option value="Offline">Offline PPPoE ({summary.offlineCount})</option>
                <option value="Active">Active</option>
                <option value="Due Soon">Due Soon</option>
                <option value="Suspended">Suspended</option>
                <option value="Expired">Expired</option>
                <option value="Bypassed">PPPoE Bypassed ({summary.bypassed})</option>
              </select>
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="all">All Plans</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Subscriber</th>
                    <th className="px-4 py-2.5 font-medium">Plan &amp; Fee</th>
                    <th className="px-4 py-2.5 font-medium">PPPoE / IP / Device</th>
                    <th className="px-4 py-2.5 font-medium text-right">Credit</th>
                    <th className="px-4 py-2.5 font-medium">Billing</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredSubs.map((s) => {
                    const plan = planMap.get(s.planId);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{s.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {s.accountCode} · {s.branchName || s.zone}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{plan?.name ?? 'Custom'}</div>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {formatMoney(s.monthlyFee, curCode, curSymbol)}/mo · VLAN {s.vlanId}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {(() => {
                            const sess = sessionMap.get(s.id);
                            return (
                              <>
                                <div className="flex items-center gap-1.5 font-mono text-slate-800">
                                  <span
                                    title={sess?.online ? `Online (${sess.uptime})` : `Offline (${sess?.lastSeen || 'Disconnected'})`}
                                    className={`inline-block w-2 h-2 rounded-full ${sess?.online ? 'bg-emerald-500' : 'bg-rose-500'}`}
                                  />
                                  <span>{s.username}</span>
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded border ${
                                      sess?.online
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    {sess?.online ? 'Online' : 'Offline'}
                                  </span>
                                  {s.pppoeBypass && (
                                    <span
                                      title={s.pppoeBypassReason || 'PPPoE username/password bypass active'}
                                      className="px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded bg-amber-100 text-amber-900 border border-amber-300"
                                    >
                                      BYPASS
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {sess?.online ? `${sess.sessionIp} · Up ${sess.uptime}` : `${s.ipAssignment} · ${sess?.lastSeen || 'Offline'}`} · {s.deviceName}
                                </div>
                              </>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 whitespace-nowrap tabular-nums">
                          {formatMoney(s.walletBalance ?? 0, curCode, curSymbol)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              s.status === 'Active'
                                ? 'text-emerald-700'
                                : s.status === 'Due Soon'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {s.status}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            AD: {s.nextBillingDate}
                          </div>
                          {toBsDate(s.nextBillingDate) && (
                            <div className="text-[10px] font-mono text-indigo-700 tabular-nums">
                              BS: {toBsDate(s.nextBillingDate)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setRechargeSub(s);
                                setRechargeMonths(1);
                                setRechargeDiscount(0);
                                setRechargeMethod('eSewa');
                                setRechargeRef('');
                                setRechargeNotes('');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded cursor-pointer"
                            >
                              <Wallet className="w-3 h-3" />
                              Recharge
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPlanChangeSub(s);
                                setTargetPlanId(s.planId || plans[0]?.id || '');
                                setChangeRef('');
                              }}
                              className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              Plan
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTransferSub(s);
                                setTransferMode('branch');
                                setTransferBranchId(s.branchId || branches[0]?.id || '');
                                setTransferDeviceId(s.deviceId || devices[0]?.id || '');
                                setTransferVlan(String(s.vlanId || 100));
                                setTransferToSubId(subscribers.find((o) => o.id !== s.id)?.id ?? '');
                              }}
                              className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                              title="Transfer Branch/Device or Credit"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openBypassModal(s, s.pppoeBypass ? 'restore' : 'bypass')}
                              title={s.pppoeBypass ? 'PPPoE bypass active — click for scripts or restore auth' : 'Bypass PPPoE username/password & view scripts'}
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border rounded cursor-pointer ${
                                s.pppoeBypass
                                  ? 'text-amber-900 bg-amber-50 border-amber-300 hover:bg-amber-100'
                                  : 'text-slate-700 border-slate-300 hover:bg-slate-100'
                              }`}
                            >
                              {s.pppoeBypass ? <ShieldOff className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                              {s.pppoeBypass ? 'Bypassed' : 'Bypass'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openBypassModal(s, 'kick')}
                              title={`Kick active PPPoE session for ${s.username}`}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-800 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <UserX className="w-3 h-3" />
                              Kick
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSuspend(s)}
                              className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              {s.status === 'Suspended' || s.status === 'Expired' ? 'Restore' : 'Hold'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewSub(false);
                                setEditingSub({ ...s });
                              }}
                              className="p-1 text-slate-600 border border-slate-200 hover:text-slate-900 rounded cursor-pointer"
                              aria-label={`Edit ${s.fullName}`}
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setInvoiceSub(s)}
                              className="p-1 text-slate-600 border border-slate-200 hover:text-slate-900 rounded cursor-pointer"
                              aria-label={`Print invoice for ${s.fullName}`}
                            >
                              <Printer className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm({ kind: 'sub', id: s.id, label: s.fullName })}
                              className="p-1 text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                              aria-label={`Delete ${s.fullName}`}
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
        </div>
      )}

      {/* TAB 2: INTERNET PLANS (ADD / EDIT / SAVE / DELETE) */}
      {/* TAB: ONLINE / OFFLINE PPPoE USERS */}
      {subView === 'online' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-emerald-800">Online PPPoE Users</div>
                <div className="text-2xl font-bold font-mono text-emerald-900 mt-0.5">
                  {summary.onlineCount}
                </div>
              </div>
              <Wifi className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-rose-800">Offline PPPoE Users</div>
                <div className="text-2xl font-bold font-mono text-rose-900 mt-0.5">
                  {summary.offlineCount}
                </div>
              </div>
              <WifiOff className="w-6 h-6 text-rose-600" />
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Live Throughput (Est. ↓ / ↑)</div>
                <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
                  {summary.totalRxMbps} / {summary.totalTxMbps} Mbps
                </div>
              </div>
              <Activity className="w-6 h-6 text-indigo-600" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    ['all', `All (${subscribers.length})`],
                    ['online', `Online (${summary.onlineCount})`],
                    ['offline', `Offline (${summary.offlineCount})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOnlineFilter(id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                      onlineFilter === id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search user, IP, MAC, NAS..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bypassScriptTarget}
                onChange={(e) => setBypassScriptTarget(e.target.value as ExportScriptTarget)}
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="mikrotik">MikroTik</option>
                <option value="huawei">Huawei</option>
                <option value="juniper">Juniper</option>
                <option value="cisco">Cisco</option>
                <option value="freeradius">FreeRADIUS SQL</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const lines = buildActiveSessionCheckCli(bypassScriptTarget);
                  onPushScriptToDevice(
                    `Check Online PPPoE (${bypassScriptTarget.toUpperCase()})`,
                    lines
                  );
                  flashAction(`Active PPPoE session check queued for ${bypassScriptTarget.toUpperCase()}.`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                Run Active Check CLI
              </button>
              <button
                type="button"
                onClick={() => {
                  setSessionRefreshTick((t) => t + 1);
                  flashAction('Refreshed PPPoE online/offline session snapshot.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">PPPoE User / Client</th>
                    <th className="px-4 py-2.5 font-medium">Session IP / Caller MAC</th>
                    <th className="px-4 py-2.5 font-medium">NAS / VLAN</th>
                    <th className="px-4 py-2.5 font-medium">Uptime / Last Seen</th>
                    <th className="px-4 py-2.5 font-medium">Rx / Tx (Mbps)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredOnlineSubs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                        No PPPoE users match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredOnlineSubs.map((s) => {
                      const sess = sessionMap.get(s.id);
                      const isOnline = Boolean(sess?.online);
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                isOnline
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                              {isOnline ? 'Online' : 'Offline'}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-mono font-semibold text-slate-900">{s.username}</div>
                            <div className="text-[11px] text-slate-500">
                              {s.fullName} · {s.status}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                            <div className="text-slate-800">{sess?.sessionIp || '—'}</div>
                            <div className="text-slate-500">{sess?.callerMac || '—'}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                            <div>{s.deviceName}</div>
                            <div className="text-[11px] font-mono text-slate-500">VLAN {s.vlanId}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                            <div className={isOnline ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                              {isOnline ? sess?.uptime : 'Disconnected'}
                            </div>
                            <div className="text-slate-400 font-sans">{sess?.lastSeen}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                            {isOnline ? (
                              <span className="text-slate-800">
                                ↓ {sess?.rxMbps} / ↑ {sess?.txMbps}
                              </span>
                            ) : (
                              <span className="text-slate-400">0 / 0</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isOnline ? (
                                <button
                                  type="button"
                                  onClick={() => handleKickUser(s, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-800 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                                >
                                  <UserX className="w-3 h-3" />
                                  Kick
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleReconnectTest(s)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-200 hover:bg-emerald-50 rounded cursor-pointer"
                                >
                                  <Wifi className="w-3 h-3" />
                                  Mark Online
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openBypassModal(s, s.pppoeBypass ? 'restore' : 'bypass')}
                                className="px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                              >
                                {s.pppoeBypass ? 'Bypassed' : 'Bypass'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
              Session snapshot is simulated in browser local state until connected to live RADIUS accounting (<span className="font-mono">radacct</span>) or router API polling.
            </div>
          </section>
        </div>
      )}

      {subView === 'plans' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Internet Service Plans</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add, edit, save, and delete packages in {curCode} ({curSymbol}) with reseller wholesale pricing and VLAN/pool mapping.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewPlan}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Internet Plan
            </button>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Plan Name</th>
                    <th className="px-4 py-2.5 font-medium">Speed (Down/Up)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Client Price</th>
                    <th className="px-4 py-2.5 font-medium text-right">Reseller Cost</th>
                    <th className="px-4 py-2.5 font-medium">Validity / Pool</th>
                    <th className="px-4 py-2.5 font-medium text-right">Subscribers</th>
                    <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {plans.map((p) => {
                    const count = subscribers.filter((s) => s.planId === p.id).length;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-500">{p.fupNote || p.contentionRatio}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                          {p.downMbps}M / {p.upMbps}M ({p.contentionRatio})
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                          {formatMoney(p.monthlyPrice, curCode, curSymbol)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-600 whitespace-nowrap tabular-nums">
                          {formatMoney(p.wholesalePrice ?? Math.round(p.monthlyPrice * 0.78), curCode, curSymbol)}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                          {p.validityDays ?? 30}d · VLAN {p.vlanId} · {p.poolName}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {count}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewPlan(false);
                                setSyncPlanSubs(true);
                                setEditingPlan({ ...p });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={plans.length <= 1}
                              onClick={() => setDeleteConfirm({ kind: 'plan', id: p.id, label: p.name })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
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
        </div>
      )}

      {/* TAB 3: PAYMENTS & RECHARGE LEDGER */}
      {subView === 'payments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search invoice, customer, ref..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                />
              </div>
              <select
                value={payMethodFilter}
                onChange={(e) => setPayMethodFilter(e.target.value as 'All' | PaymentMethod)}
                className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="All">All Payment Methods</option>
                {NEPALI_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportPaymentsCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Ledger CSV
            </button>
          </div>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Invoice / Date</th>
                    <th className="px-4 py-2.5 font-medium">Subscriber</th>
                    <th className="px-4 py-2.5 font-medium">Type &amp; Plan</th>
                    <th className="px-4 py-2.5 font-medium">Method / Ref</th>
                    <th className="px-4 py-2.5 font-medium text-right">Tax (TSC / VAT)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Total</th>
                    <th className="px-4 py-2.5 font-medium text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPayments.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{tx.invoiceNumber}</div>
                        <div className="text-[11px] font-mono text-slate-500 tabular-nums">{tx.timestamp}</div>
                        {toBsDate(tx.timestamp) && (
                          <div className="text-[10px] font-mono text-indigo-700 tabular-nums">
                            BS: {toBsDate(tx.timestamp)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{tx.subscriberName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{tx.accountCode} · {tx.branchName || 'HQ'}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{tx.type}</div>
                        <div className="text-[11px] text-slate-500">{tx.planName} ({tx.durationMonths}m)</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{tx.method}</div>
                        <div className="text-[11px] font-mono text-slate-500">{tx.reference}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 whitespace-nowrap tabular-nums">
                        <div>{formatMoney(tx.vatAmount, curCode, curSymbol)}</div>
                        {(tx.tscAmount ?? 0) > 0 && (
                          <div className="text-[10px] text-slate-500">
                            TSC: {formatMoney(tx.tscAmount ?? 0, curCode, curSymbol)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {formatMoney(tx.totalAmount, curCode, curSymbol)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setReceiptTx(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: NEPALI CURRENCY, VAT & ALL ISP BILLING SETTINGS */}
      {subView === 'settings' && (
        <form
          onSubmit={handleSaveBillingSettings}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ISP Company, Nepali Currency (NPR) &amp; Billing Settings
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure company PAN/VAT, default NPR currency, 13% VAT, invoice numbering, and Nepali payment gateway merchant references.
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save All Settings
            </button>
          </div>

          {settingsSavedMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900">
              Billing, currency, and payment settings saved.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">ISP Company Name</span>
              <input value={settingsDraft.ispName} onChange={(e) => setSettingsDraft({ ...settingsDraft, ispName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">PAN / VAT Registration No.</span>
              <input value={settingsDraft.panVatNumber} onChange={(e) => setSettingsDraft({ ...settingsDraft, panVatNumber: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Office Address</span>
              <input value={settingsDraft.address} onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Billing Email</span>
              <input value={settingsDraft.email} onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Office Phone</span>
              <input value={settingsDraft.phone} onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Support Hotline</span>
              <input value={settingsDraft.supportHotline} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportHotline: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Currency</span>
              <select
                value={settingsDraft.currencyCode}
                onChange={(e) => {
                  const found = CURRENCY_OPTIONS.find((c) => c.code === e.target.value);
                  setSettingsDraft({
                    ...settingsDraft,
                    currencyCode: e.target.value,
                    currencySymbol: found?.symbol || e.target.value,
                  });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>{c.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Currency Symbol</span>
              <input value={settingsDraft.currencySymbol} onChange={(e) => setSettingsDraft({ ...settingsDraft, currencySymbol: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Invoice Prefix</span>
              <input value={settingsDraft.invoicePrefix} onChange={(e) => setSettingsDraft({ ...settingsDraft, invoicePrefix: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">VAT Rate (%) — Nepal 13%</span>
              <input type="number" step="0.5" min={0} max={50} value={settingsDraft.vatPercent} onChange={(e) => setSettingsDraft({ ...settingsDraft, vatPercent: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">TSC Rate (%) — Blank / Optional</span>
              <input
                type="number"
                step="0.5"
                min={0}
                max={50}
                value={settingsDraft.tscPercent ?? ''}
                placeholder="Blank (enter e.g. 10 or 13)"
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  const num = raw === '' ? null : Number(raw);
                  setSettingsDraft({
                    ...settingsDraft,
                    tscPercent: num !== null && Number.isFinite(num) && num >= 0 ? num : null,
                    tscEnabled: num !== null && Number.isFinite(num) && num > 0 ? true : settingsDraft.tscEnabled && raw !== '',
                  });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">TSC Tax Label</span>
              <input
                type="text"
                value={settingsDraft.tscLabel ?? 'TSC (Telecommunications Service Charge)'}
                placeholder="TSC (Telecommunications Service Charge)"
                onChange={(e) => setSettingsDraft({ ...settingsDraft, tscLabel: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Default Billing Cycle (Days)</span>
              <input type="number" min={1} value={settingsDraft.defaultCycleDays} onChange={(e) => setSettingsDraft({ ...settingsDraft, defaultCycleDays: Number(e.target.value) || 30 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Grace Period (Days)</span>
              <input type="number" min={0} value={settingsDraft.graceDays} onChange={(e) => setSettingsDraft({ ...settingsDraft, graceDays: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
            </label>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-slate-700 pt-2 border-t border-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={settingsDraft.vatEnabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, vatEnabled: e.target.checked })} />
              Enable VAT calculation on invoices &amp; receipts
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settingsDraft.tscEnabled)}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    tscEnabled: e.target.checked,
                  })
                }
              />
              Enable TSC (Telecommunications Service Charge)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={settingsDraft.autoSuspendOverdue} onChange={(e) => setSettingsDraft({ ...settingsDraft, autoSuspendOverdue: e.target.checked })} />
              Auto-flag overdue subscribers after grace period
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={settingsDraft.autoCoaDisconnect} onChange={(e) => setSettingsDraft({ ...settingsDraft, autoCoaDisconnect: e.target.checked })} />
              Include CoA disconnect hint on suspend / plan change
            </label>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900">
                Nepali Payment Methods &amp; Merchant References (store secret keys in server environment)
              </div>
              <button
                type="button"
                onClick={() => setSubView('nepal_pay')}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
              >
                Open Nepal Payments Connection &amp; Verification &rarr;
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">eSewa Merchant Code</span>
                <input value={settingsDraft.esewaMerchantRef} onChange={(e) => setSettingsDraft({ ...settingsDraft, esewaMerchantRef: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Khalti Merchant Ref</span>
                <input value={settingsDraft.khaltiMerchantRef} onChange={(e) => setSettingsDraft({ ...settingsDraft, khaltiMerchantRef: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">IME Pay Merchant Ref</span>
                <input value={settingsDraft.imePayMerchantRef} onChange={(e) => setSettingsDraft({ ...settingsDraft, imePayMerchantRef: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Fonepay Merchant Ref</span>
                <input value={settingsDraft.fonepayMerchantRef} onChange={(e) => setSettingsDraft({ ...settingsDraft, fonepayMerchantRef: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Bank Account Details (Printed on Invoice)</span>
                <input value={settingsDraft.bankAccountInfo} onChange={(e) => setSettingsDraft({ ...settingsDraft, bankAccountInfo: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Receipt Footer Message</span>
                <input value={settingsDraft.receiptFooter} onChange={(e) => setSettingsDraft({ ...settingsDraft, receiptFooter: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
            </div>
          </div>
        </form>
      )}

      {/* TAB: NEPAL PAYMENT GATEWAYS */}
      {subView === 'nepal_pay' && (
        <NepalPaymentGatewayPanel
          settings={settings}
          plans={plans}
          subscribers={subscribers}
          actorName={actorName}
          serverBearerToken={serverBearerToken}
          computeTaxBreakdown={computeTaxBreakdown}
          nextInvoiceNo={nextInvoiceNo}
          onUpdateSubscriber={onUpdateSubscriber}
          onRecordPayment={onRecordPayment}
          onOpenSettings={() => setSubView('settings')}
        />
      )}

      {/* TAB 5: RADIUS / ROUTER EXPORT */}
      {subView === 'export' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {SCRIPT_TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setScriptTarget(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                    scriptTarget === t.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedScript ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onPushScriptToDevice(`Subscriber Sync (${scriptTarget})`, generatedScript.split('\n'))
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Push to Active Device
              </button>
            </div>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {generatedScript}
          </pre>
        </section>
      )}

      {/* TAB: PPPoE BYPASS & KICK USERS */}
      {subView === 'bypass' && (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  PPPoE Username &amp; Password Bypass Control
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Temporarily allow a client to log in without strict PPPoE password/RADIUS rejection, kick stuck sessions, and generate multi-brand scripts across MikroTik, FreeRADIUS CoA, Huawei, Cisco, and Juniper.
                </p>
              </div>
              <div className="text-xs font-mono px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 font-semibold">
                {bypassedSubscribers.length} Active Bypass{bypassedSubscribers.length === 1 ? '' : 'es'}
              </div>
            </div>

            {/* Quick enable bypass form */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <label className="md:col-span-4 space-y-1">
                <span className="font-medium text-slate-700">Select Subscriber</span>
                <select
                  value={quickBypassSubId || subscribers[0]?.id || ''}
                  onChange={(e) => setQuickBypassSubId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {subscribers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} — {s.username}{s.pppoeBypass ? ' [BYPASS]' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-4 space-y-1">
                <span className="font-medium text-slate-700">Reason / Note</span>
                <input
                  value={quickBypassReason}
                  onChange={(e) => setQuickBypassReason(e.target.value)}
                  placeholder="e.g., Router reset / forgot password"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
              <div className="md:col-span-4 flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = subscribers.find((s) => s.id === (quickBypassSubId || subscribers[0]?.id));
                    if (target) handleSetBypass(target, true, quickBypassReason, true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  Bypass User Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = subscribers.find((s) => s.id === (quickBypassSubId || subscribers[0]?.id));
                    if (target) handleKickUser(target, true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <UserX className="w-3.5 h-3.5" />
                  Kick User
                </button>
              </div>
            </div>
          </section>

          {/* Active Bypass Users Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Currently Bypassed PPPoE Users ({bypassedSubscribers.length})
              </span>
              {bypassedSubscribers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const script = buildAllKickUsersScript(bypassedSubscribers, bypassScriptTarget, activeDeviceIp);
                    onPushScriptToDevice(
                      `Kick All Bypassed Users (${bypassedSubscribers.length})`,
                      script.split('\n')
                    );
                    flashAction(`Kick scripts queued for all ${bypassedSubscribers.length} bypassed user(s).`);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-red-800 bg-white border border-red-300 hover:bg-red-50 rounded cursor-pointer"
                >
                  <UserX className="w-3 h-3" />
                  Kick All Bypassed Users
                </button>
              )}
            </div>
            {bypassedSubscribers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No subscribers are currently in PPPoE bypass mode. Pick any subscriber above or click <strong>Bypass</strong> on a row in the <strong>Subscribers</strong> tab.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Subscriber</th>
                      <th className="px-4 py-2.5 font-medium">PPPoE User / MAC</th>
                      <th className="px-4 py-2.5 font-medium">Device / IP</th>
                      <th className="px-4 py-2.5 font-medium">Reason &amp; Time</th>
                      <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {bypassedSubscribers.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{s.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{s.accountCode} · {s.phone}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono">
                          <div className="text-slate-900">{s.username}</div>
                          <div className="text-[11px] text-slate-500">{s.macAddress || 'Any MAC'}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono">
                          <div className="text-slate-800">{s.deviceName}</div>
                          <div className="text-[11px] text-slate-500">{s.ipAssignment} · VLAN {s.vlanId}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800">{s.pppoeBypassReason || 'Temporary bypass'}</div>
                          <div className="text-[11px] font-mono text-slate-500">{s.pppoeBypassAt || 'Active now'}</div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openBypassModal(s, 'bypass')}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                            >
                              <Terminal className="w-3 h-3" />
                              Scripts
                            </button>
                            <button
                              type="button"
                              onClick={() => handleKickUser(s, true)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-800 border border-red-300 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <UserX className="w-3 h-3" />
                              Kick
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetBypass(s, false, '', true)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded cursor-pointer"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              Restore Auth
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* All Bypass & Kick Scripts Generator */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all-bypass', `All Bypass Users (${bypassedSubscribers.length})`],
                    ['all-kick-bypass', `Kick Bypassed (${bypassedSubscribers.length})`],
                    ['all-kick-active', 'Kick All Active Users'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBypassExportMode(mode)}
                    className={`px-3 py-1.5 text-xs font-medium rounded border cursor-pointer ${
                      bypassExportMode === mode
                        ? 'bg-red-700 text-white border-red-800'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {SCRIPT_TARGETS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBypassScriptTarget(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                      bypassScriptTarget === t.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopyText(combinedBypassScript)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
              >
                {copiedBypass ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedBypass ? 'Copied' : 'Copy All Scripts'}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `pppoe-${bypassExportMode}-${bypassScriptTarget}.txt`,
                    combinedBypassScript
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
              <button
                type="button"
                onClick={() => {
                  onPushScriptToDevice(
                    `PPPoE ${bypassExportMode} (${bypassScriptTarget})`,
                    combinedBypassScript.split('\n')
                  );
                  flashAction(`Script queued on active device (${bypassScriptTarget.toUpperCase()}).`);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Push to Active Device
              </button>
            </div>
            <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed max-h-[380px]">
              {combinedBypassScript}
            </pre>
          </section>
        </div>
      )}

      {/* ADD / EDIT SUBSCRIBER MODAL */}
      {editingSub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditingSub(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveSubscriber}
            className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewSub ? 'New Subscriber Provisioning' : `Edit Subscriber — ${editingSub.fullName}`}
              </h3>
              <button type="button" onClick={() => setEditingSub(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Customer Full Name *</span>
                <input required value={editingSub.fullName} onChange={(e) => setEditingSub({ ...editingSub, fullName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={editingSub.phone} onChange={(e) => setEditingSub({ ...editingSub, phone: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Email</span>
                <input value={editingSub.email} onChange={(e) => setEditingSub({ ...editingSub, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Branch / Reseller</span>
                <select value={editingSub.branchId ?? ''} onChange={(e) => setEditingSub({ ...editingSub, branchId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Internet Plan</span>
                <select
                  value={editingSub.planId}
                  onChange={(e) => {
                    const p = planMap.get(e.target.value);
                    setEditingSub({
                      ...editingSub,
                      planId: e.target.value,
                      monthlyFee: p?.monthlyPrice ?? editingSub.monthlyFee,
                      vlanId: p?.vlanId ?? editingSub.vlanId,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.monthlyPrice, curCode, curSymbol)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Connection Type</span>
                <select value={editingSub.connectionType} onChange={(e) => setEditingSub({ ...editingSub, connectionType: e.target.value as ConnectionType })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  <option value="PPPoE">PPPoE</option>
                  <option value="IPoE">IPoE</option>
                  <option value="Static IP">Static IP</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">PPPoE Username *</span>
                <input required value={editingSub.username} onChange={(e) => setEditingSub({ ...editingSub, username: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">PPPoE Password</span>
                <input value={editingSub.password} onChange={(e) => setEditingSub({ ...editingSub, password: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">IP Assignment</span>
                <input value={editingSub.ipAssignment} onChange={(e) => setEditingSub({ ...editingSub, ipAssignment: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Assigned NAS / OLT</span>
                <select value={editingSub.deviceId} onChange={(e) => setEditingSub({ ...editingSub, deviceId: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>{d.vendor} · {d.hostname}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">ONT Serial Number</span>
                <input value={editingSub.ontSn} onChange={(e) => setEditingSub({ ...editingSub, ontSn: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Monthly Fee ({curCode})</span>
                <input type="number" min={0} value={editingSub.monthlyFee} onChange={(e) => setEditingSub({ ...editingSub, monthlyFee: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Install Address</span>
                <input value={editingSub.address} onChange={(e) => setEditingSub({ ...editingSub, address: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">VLAN ID</span>
                <input type="number" value={editingSub.vlanId} onChange={(e) => setEditingSub({ ...editingSub, vlanId: Number(e.target.value) || 100 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
            </div>

            {isNewSub && (
              <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
                <label className="inline-flex items-center gap-2 pb-2 cursor-pointer">
                  <input type="checkbox" checked={recordInitialPay} onChange={(e) => setRecordInitialPay(e.target.checked)} />
                  Record 1st month payment receipt
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Payment Method</span>
                  <select disabled={!recordInitialPay} value={subPaymentMethod} onChange={(e) => setSubPaymentMethod(e.target.value as PaymentMethod)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white disabled:opacity-50">
                    {NEPALI_PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Reference ID</span>
                  <input disabled={!recordInitialPay} value={subPaymentRef} onChange={(e) => setSubPaymentRef(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono disabled:opacity-50" />
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingSub(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">
                {isNewSub ? 'Activate Subscriber' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT INTERNET PLAN MODAL */}
      {editingPlan && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditingPlan(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSavePlanForm}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {isNewPlan ? 'Add Internet Plan' : `Edit Plan — ${editingPlan.name}`}
              </h3>
              <button type="button" onClick={() => setEditingPlan(null)} className="cursor-pointer">
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Plan Name *</span>
                <input required value={editingPlan.name} onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })} placeholder="e.g., Dashain Fiber 200M" className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Download (Mbps)</span>
                <input type="number" min={1} value={editingPlan.downMbps} onChange={(e) => setEditingPlan({ ...editingPlan, downMbps: Number(e.target.value) || 50 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Upload (Mbps)</span>
                <input type="number" min={1} value={editingPlan.upMbps} onChange={(e) => setEditingPlan({ ...editingPlan, upMbps: Number(e.target.value) || 50 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Client Monthly Price ({curCode})</span>
                <input type="number" min={0} value={editingPlan.monthlyPrice} onChange={(e) => setEditingPlan({ ...editingPlan, monthlyPrice: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Reseller Wholesale Cost ({curCode})</span>
                <input type="number" min={0} value={editingPlan.wholesalePrice ?? 0} onChange={(e) => setEditingPlan({ ...editingPlan, wholesalePrice: Number(e.target.value) || 0 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Validity (Days)</span>
                <input type="number" min={1} value={editingPlan.validityDays ?? 30} onChange={(e) => setEditingPlan({ ...editingPlan, validityDays: Number(e.target.value) || 30 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Contention Ratio</span>
                <input value={editingPlan.contentionRatio} onChange={(e) => setEditingPlan({ ...editingPlan, contentionRatio: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">VLAN ID</span>
                <input type="number" value={editingPlan.vlanId} onChange={(e) => setEditingPlan({ ...editingPlan, vlanId: Number(e.target.value) || 100 })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">IP Pool Name</span>
                <input value={editingPlan.poolName} onChange={(e) => setEditingPlan({ ...editingPlan, poolName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">FUP / Note</span>
                <input value={editingPlan.fupNote ?? ''} onChange={(e) => setEditingPlan({ ...editingPlan, fupNote: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md" />
              </label>
            </div>
            {!isNewPlan && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={syncPlanSubs} onChange={(e) => setSyncPlanSubs(e.target.checked)} />
                Sync updated price &amp; VLAN to existing subscribers on this plan
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingPlan(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer">Save Plan</button>
            </div>
          </form>
        </div>
      )}

      {/* RECHARGE / RENEW MODAL */}
      {rechargeSub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setRechargeSub(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmRecharge}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Recharge / Renew — {rechargeSub.fullName}
            </h3>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Duration (Months)</span>
                  <select value={rechargeMonths} onChange={(e) => setRechargeMonths(Number(e.target.value) || 1)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                    <option value={1}>1 Month</option>
                    <option value={3}>3 Months</option>
                    <option value={6}>6 Months</option>
                    <option value={12}>12 Months (Annual)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Discount ({curCode})</span>
                  <input type="number" min={0} value={rechargeDiscount} onChange={(e) => setRechargeDiscount(Number(e.target.value) || 0)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Payment Method</span>
                <select value={rechargeMethod} onChange={(e) => setRechargeMethod(e.target.value as PaymentMethod)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {NEPALI_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Transaction Reference (eSewa / Khalti / Bank)</span>
                <input value={rechargeRef} onChange={(e) => setRechargeRef(e.target.value)} placeholder="e.g., ESEWA-994120" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-1 font-mono">
                {(() => {
                  const tax = computeTaxBreakdown(rechargeSub.monthlyFee * rechargeMonths, rechargeDiscount);
                  return (
                    <>
                      <div className="flex justify-between"><span>Subtotal:</span><span>{formatMoney(tax.subtotal, curCode, curSymbol)}</span></div>
                      {(settings.tscEnabled || tax.tscAmount > 0) && (
                        <div className="flex justify-between"><span>{activeTscLabel} ({activeTscRateDisplay}%):</span><span>{formatMoney(tax.tscAmount, curCode, curSymbol)}</span></div>
                      )}
                      <div className="flex justify-between"><span>VAT ({settings.vatEnabled ? settings.vatPercent : 0}%):</span><span>{formatMoney(tax.vatAmount, curCode, curSymbol)}</span></div>
                      <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-200"><span>Total Payable:</span><span>{formatMoney(tax.total, curCode, curSymbol)}</span></div>
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRechargeSub(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer">Confirm Recharge</button>
            </div>
          </form>
        </div>
      )}

      {/* PLAN CHANGE MODAL */}
      {planChangeSub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setPlanChangeSub(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmPlanChange}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Change Plan — {planChangeSub.fullName}
            </h3>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">New Internet Plan</span>
                <select value={targetPlanId} onChange={(e) => setTargetPlanId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.downMbps}M/{p.upMbps}M ({formatMoney(p.monthlyPrice, curCode, curSymbol)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Payment Method (for upgrade delta)</span>
                <select value={changeMethod} onChange={(e) => setChangeMethod(e.target.value as PaymentMethod)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                  {NEPALI_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Reference</span>
                <input value={changeRef} onChange={(e) => setChangeRef(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={pushSpeedScript} onChange={(e) => setPushSpeedScript(e.target.checked)} />
                Push rate-limit update &amp; PPPoE reconnect script to device log
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPlanChangeSub(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">Apply Plan Change</button>
            </div>
          </form>
        </div>
      )}

      {/* TRANSFER MODAL (BRANCH/DEVICE OR CLIENT CREDIT) */}
      {transferSub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setTransferSub(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmTransfer}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Transfer — {transferSub.fullName}
            </h3>
            <div className="flex gap-1 p-1 bg-slate-100 rounded-md text-xs">
              <button type="button" onClick={() => setTransferMode('branch')} className={`flex-1 py-1.5 rounded font-medium cursor-pointer ${transferMode === 'branch' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
                Move Branch / NAS
              </button>
              <button type="button" onClick={() => setTransferMode('credit')} className={`flex-1 py-1.5 rounded font-medium cursor-pointer ${transferMode === 'credit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
                Transfer Credit
              </button>
            </div>

            {transferMode === 'branch' ? (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Target Branch / Reseller</span>
                  <select value={transferBranchId} onChange={(e) => setTransferBranchId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Target NAS / OLT</span>
                  <select value={transferDeviceId} onChange={(e) => setTransferDeviceId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>{d.vendor} · {d.hostname}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">New VLAN ID</span>
                  <input type="number" value={transferVlan} onChange={(e) => setTransferVlan(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="text-slate-600">
                  Available Credit: <strong className="font-mono text-slate-900">{formatMoney(transferSub.walletBalance ?? 0, curCode, curSymbol)}</strong>
                </div>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Transfer To Subscriber</span>
                  <select value={transferToSubId} onChange={(e) => setTransferToSubId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">
                    {subscribers.filter((s) => s.id !== transferSub.id).map((s) => (
                      <option key={s.id} value={s.id}>{s.fullName} ({s.accountCode})</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Amount ({curCode})</span>
                  <input required type="number" min={1} value={transferCreditAmt} onChange={(e) => setTransferCreditAmt(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
                <label className="block space-y-1">
                  <span className="font-medium text-slate-700">Reference</span>
                  <input value={transferRef} onChange={(e) => setTransferRef(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" />
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTransferSub(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">Confirm Transfer</button>
            </div>
          </form>
        </div>
      )}

      {/* PRINTABLE RECEIPT MODAL (FROM PAYMENT TX) */}
      {receiptTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setReceiptTx(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-200 pb-3 text-center">
              <div className="text-base font-bold text-slate-900">{settings.ispName || ispName}</div>
              <div className="text-[11px] text-slate-500">{settings.address}</div>
              <div className="text-[11px] font-mono text-slate-600">PAN/VAT: {settings.panVatNumber} · {settings.phone}</div>
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between"><span className="text-slate-500">Tax Invoice:</span><span className="font-mono font-semibold">{receiptTx.invoiceNumber}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Date (AD / BS):</span><span className="font-mono">{receiptTx.timestamp}{toBsDate(receiptTx.timestamp) ? ` (${toBsDate(receiptTx.timestamp)} BS)` : ''}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Customer:</span><span className="font-semibold">{receiptTx.subscriberName} ({receiptTx.accountCode})</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Type / Plan:</span><span>{receiptTx.type} · {receiptTx.planName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment Method:</span><span className="font-mono">{receiptTx.method} ({receiptTx.reference})</span></div>
              <div className="border-t border-slate-200 pt-2 mt-2 space-y-1 font-mono">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatMoney(receiptTx.subtotal, curCode, curSymbol)}</span></div>
                <div className="flex justify-between"><span>Discount:</span><span>{formatMoney(receiptTx.discount, curCode, curSymbol)}</span></div>
                {(settings.tscEnabled || (receiptTx.tscAmount ?? 0) > 0) && (
                  <div className="flex justify-between"><span>{activeTscLabel} ({activeTscRateDisplay}%):</span><span>{formatMoney(receiptTx.tscAmount ?? 0, curCode, curSymbol)}</span></div>
                )}
                <div className="flex justify-between"><span>VAT ({settings.vatEnabled ? settings.vatPercent : 0}%):</span><span>{formatMoney(receiptTx.vatAmount, curCode, curSymbol)}</span></div>
                <div className="flex justify-between font-bold text-sm text-slate-900 pt-1 border-t border-slate-200"><span>Total Paid:</span><span>{formatMoney(receiptTx.totalAmount, curCode, curSymbol)}</span></div>
              </div>
              <p className="text-[11px] text-slate-500 pt-2">{settings.receiptFooter}</p>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <button type="button" onClick={() => setReceiptTx(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIBER SUMMARY INVOICE MODAL */}
      {invoiceSub && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setInvoiceSub(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-200 pb-3 text-center">
              <div className="text-base font-bold text-slate-900">{settings.ispName || ispName}</div>
              <div className="text-[11px] text-slate-500">{settings.address} · PAN/VAT: {settings.panVatNumber}</div>
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between"><span className="text-slate-500">Customer:</span><span className="font-semibold">{invoiceSub.fullName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Account / PPPoE:</span><span className="font-mono">{invoiceSub.accountCode} · {invoiceSub.username}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Package:</span><span>{planMap.get(invoiceSub.planId)?.name ?? 'Custom'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Status / Expiry:</span><span className="font-mono">{invoiceSub.status} · {invoiceSub.nextBillingDate}{toBsDate(invoiceSub.nextBillingDate) ? ` (${toBsDate(invoiceSub.nextBillingDate)} BS)` : ''}</span></div>
              <div className="flex justify-between font-bold text-sm text-slate-900 pt-2 border-t border-slate-200 font-mono">
                <span>Monthly Fee:</span>
                <span>{formatMoney(invoiceSub.monthlyFee, curCode, curSymbol)}</span>
              </div>
              <div className="text-[11px] text-slate-500 pt-2">{settings.bankAccountInfo}</div>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <button type="button" onClick={() => setInvoiceSub(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              Delete {deleteConfirm.kind === 'plan' ? 'Internet Plan' : 'Subscriber'}?
            </h3>
            <p className="text-xs text-slate-600">
              Permanently remove <strong>{deleteConfirm.label}</strong>?
              {deleteConfirm.kind === 'plan' &&
                subscribers.some((s) => s.planId === deleteConfirm.id) &&
                ' Note: one or more existing subscribers reference this plan.'}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteConfirm(null)} className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (deleteConfirm.kind === 'plan') onDeletePlan(deleteConfirm.id);
                  else onDeleteSubscriber(deleteConfirm.id);
                  setDeleteConfirm(null);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* PPPoE BYPASS & KICK USER MODAL */}
      {bypassModalSub && (() => {
        const subNasIp = devices.find((d) => d.id === bypassModalSub.deviceId)?.ipAddress || activeDeviceIp;
        const subPlan = planMap.get(bypassModalSub.planId);
        const modalScript =
          bypassModalTab === 'kick'
            ? buildPppoeKickScript(bypassModalSub, bypassScriptTarget, subNasIp)
            : buildPppoeBypassScript(
                bypassModalSub,
                subPlan,
                bypassModalTab === 'bypass',
                bypassScriptTarget,
                bypassReasonInput,
                subNasIp
              );

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setBypassModalSub(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg p-6 space-y-4 my-auto"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    PPPoE Bypass &amp; Kick — {bypassModalSub.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    {bypassModalSub.accountCode} · {bypassModalSub.deviceName} · VLAN {bypassModalSub.vlanId} · {bypassModalSub.ipAssignment}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBypassModalSub(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Subscriber Credentials Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs p-3 rounded-md bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-[11px] text-slate-500">PPPoE Username</div>
                  <div className="font-mono font-semibold text-slate-900">{bypassModalSub.username}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">PPPoE Password</div>
                  <div className="flex items-center gap-2 font-mono font-semibold text-slate-900">
                    <span>{showBypassPassword ? bypassModalSub.password : '••••••••'}</span>
                    <button
                      type="button"
                      onClick={() => setShowBypassPassword((v) => !v)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                      aria-label={showBypassPassword ? 'Hide password' : 'Show password'}
                    >
                      {showBypassPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">MAC / Status</div>
                  <div className="font-mono text-slate-900">
                    {bypassModalSub.macAddress || 'Any MAC'} ·{' '}
                    <span className={bypassModalSub.pppoeBypass ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                      {bypassModalSub.pppoeBypass ? 'Bypass Active' : 'Normal Auth'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBypassModalTab('bypass');
                    handleSetBypass(bypassModalSub, true, bypassReasonInput, true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md cursor-pointer"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  Enable Bypass &amp; Push
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBypassModalTab('kick');
                    handleKickUser(bypassModalSub, true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  Kick Active Session
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBypassModalTab('restore');
                    handleSetBypass(bypassModalSub, false, '', true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-md cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Restore Normal Auth
                </button>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-700">Bypass Reason / Ticket Note</span>
                <input
                  value={bypassReasonInput}
                  onChange={(e) => setBypassReasonInput(e.target.value)}
                  placeholder="e.g., Forgot password during router reset"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>

              {/* Script Mode & Brand Selector */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['bypass', 'Bypass Login Script'],
                        ['kick', 'Kick User Script'],
                        ['restore', 'Restore Auth Script'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBypassModalTab(id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                          bypassModalTab === id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {SCRIPT_TARGETS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBypassScriptTarget(t.id)}
                        className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          bypassScriptTarget === t.id
                            ? 'bg-red-700 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {t.label.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
                <pre className="p-3.5 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed rounded-md max-h-[260px]">
                  {modalScript}
                </pre>
                <div className="flex flex-wrap justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyText(modalScript)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    {copiedBypass ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedBypass ? 'Copied' : 'Copy Script'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `pppoe-${bypassModalTab}-${bypassModalSub.username}-${bypassScriptTarget}.txt`,
                        modalScript
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => setBypassModalSub(null)}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
