import { FormEvent, useEffect, useMemo, useState } from 'react';
import { OWNERSHIP_FULL_EN, OWNERSHIP_FULL_NE } from '../constants/branding';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  Globe,
  KeyRound,
  LogOut,
  Printer,
  RefreshCw,
  Router,
  Shield,
  Smartphone,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import {
  formatMoney,
  IspBillingSettings,
  PaymentTransaction,
  ServicePlan,
  SubscriberRecord,
} from '../types/isp';
import type { NetworkDevice, OntRecord } from '../types/network';
import { toBsDate, toBsFormatted } from '../utils/nepaliDate';
import { ClientOnuTr069Tab } from './ClientOnuTr069Tab';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import {
  getReadableTextColor,
  isSafeImageUrl,
  PORTAL_MAP,
  PortalId,
  PortalLoginConfig,
} from '../constants/portals';
import { PortalIcon } from './PortalIcon';

const WIFI_STORAGE_KEY = 'optiroute_client_wifi_settings_v1';

interface RouterWifiSettings {
  ssid24: string;
  password24: string;
  ssid5: string;
  password5: string;
  bandSteering: boolean;
  securityMode: 'WPA2-PSK' | 'WPA2/WPA3 Mixed' | 'WPA3-Personal';
  channel24: 'Auto' | '1' | '6' | '11';
  channel5: 'Auto' | '36' | '44' | '149' | '161';
  hideSsid: boolean;
  guestEnabled: boolean;
  guestSsid: string;
  guestPassword: string;
  dnsPreset: 'ISP Default' | 'Cloudflare (1.1.1.1)' | 'Google (8.8.8.8)' | 'Quad9 (9.9.9.9)';
  lastUpdated: string;
  syncStatus: 'Synced' | 'Pending Router Sync';
}

interface ClientPppoePortalProps {
  ispName: string;
  settings: IspBillingSettings;
  plans: ServicePlan[];
  subscribers: SubscriberRecord[];
  payments: PaymentTransaction[];
  devices?: NetworkDevice[];
  standalone?: boolean;
  portalConfig?: PortalLoginConfig;
  onExitStandalone?: () => void;
  onSwitchPortal?: (target: PortalId | 'hub') => void;
  onPushScriptToDevice?: (title: string, commands: string[]) => void;
}

function loadWifiMap(): Record<string, RouterWifiSettings> {
  try {
    const raw = localStorage.getItem(WIFI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function defaultWifiFor(sub: SubscriberRecord, ispName: string): RouterWifiSettings {
  const shortBrand = ispName.split(' ')[0].replace(/[^A-Za-z0-9]/g, '') || 'Fiber';
  const suffix = sub.accountCode.replace(/[^A-Za-z0-9]/g, '').slice(-4) || '1001';
  return {
    ssid24: `${shortBrand}_${suffix}_2.4G`,
    password24: `${shortBrand}@${suffix}24`,
    ssid5: `${shortBrand}_${suffix}_5G`,
    password5: `${shortBrand}@${suffix}5G`,
    bandSteering: false,
    securityMode: 'WPA2/WPA3 Mixed',
    channel24: 'Auto',
    channel5: 'Auto',
    hideSsid: false,
    guestEnabled: false,
    guestSsid: `${shortBrand}_Guest_${suffix}`,
    guestPassword: `Guest@${suffix}`,
    dnsPreset: 'ISP Default',
    lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' '),
    syncStatus: 'Synced',
  };
}

/** Deterministic daily usage profile seeded from subscriber ID so numbers stay consistent across reloads */
function buildUsageSeries(sub: SubscriberRecord, plan: ServicePlan | undefined) {
  const seedBase = Array.from(sub.id + sub.username).reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const speedFactor = Math.max(0.6, ((plan?.downMbps ?? 100) / 100));
  const days: { label: string; downGb: number; upGb: number }[] = [];
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const wave = ((seedBase * 17 + (i + 3) * 31) % 100) / 100;
    const downGb = Number(((6 + wave * 24) * speedFactor).toFixed(1));
    const upGb = Number((downGb * (0.18 + ((i * 13) % 10) * 0.015)).toFixed(1));
    days.push({
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      downGb,
      upGb,
    });
  }
  const monthDown = Number((days.reduce((s, x) => s + x.downGb, 0) * 2.15).toFixed(1));
  const monthUp = Number((days.reduce((s, x) => s + x.upGb, 0) * 2.15).toFixed(1));
  return { days, monthDown, monthUp };
}

function buildWifiConfigCli(
  sub: SubscriberRecord,
  wifi: RouterWifiSettings,
  vendor: 'mikrotik' | 'huawei' | 'zte' | 'generic'
): string[] {
  const safe24 = wifi.ssid24.replace(/"/g, '');
  const safe5 = wifi.ssid5.replace(/"/g, '');
  const pwd24 = wifi.password24.replace(/"/g, '');
  const pwd5 = wifi.password5.replace(/"/g, '');
  const dns =
    wifi.dnsPreset === 'Cloudflare (1.1.1.1)'
      ? '1.1.1.1,1.0.0.1'
      : wifi.dnsPreset === 'Google (8.8.8.8)'
      ? '8.8.8.8,8.8.4.4'
      : wifi.dnsPreset === 'Quad9 (9.9.9.9)'
      ? '9.9.9.9,149.112.112.112'
      : 'ISP Auto (PPPoE Peer DNS)';

  if (vendor === 'mikrotik') {
    return [
      `# MikroTik CPE Wi-Fi Update — ${sub.fullName} (${sub.username})`,
      `/interface wireless security-profiles set [find default=yes] authentication-types=wpa2-psk mode=dynamic-keys wpa2-pre-shared-key="${pwd24}"`,
      `/interface wireless set [find default-name=wlan1] ssid="${safe24}" hide-ssid=${wifi.hideSsid ? 'yes' : 'no'} frequency=${wifi.channel24 === 'Auto' ? 'auto' : wifi.channel24}`,
      `/interface wireless set [find default-name=wlan2] ssid="${safe5}" hide-ssid=${wifi.hideSsid ? 'yes' : 'no'}`,
      `# DNS Preset: ${dns}`,
    ];
  }
  if (vendor === 'huawei') {
    return [
      `# Huawei ONT / TR-069 Parameter Push — ${sub.ontSn || sub.username}`,
      `InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.SSID = ${safe24}`,
      `InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.PreSharedKey.1.KeyPassphrase = ${pwd24}`,
      `InternetGatewayDevice.LANDevice.1.WLANConfiguration.1.SSIDAdvertisementEnabled = ${wifi.hideSsid ? '0' : '1'}`,
      `InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.SSID = ${safe5}`,
      `InternetGatewayDevice.LANDevice.1.WLANConfiguration.5.PreSharedKey.1.KeyPassphrase = ${pwd5}`,
      `# DNS Preset: ${dns}`,
    ];
  }
  if (vendor === 'zte') {
    return [
      `# ZTE ONT Wi-Fi Profile — ${sub.ontSn || sub.username}`,
      `set wlan ssid 1 name "${safe24}" security "${wifi.securityMode}" psk "${pwd24}" hidden ${wifi.hideSsid ? 'enable' : 'disable'}`,
      `set wlan ssid 5 name "${safe5}" security "${wifi.securityMode}" psk "${pwd5}" hidden ${wifi.hideSsid ? 'enable' : 'disable'}`,
      `# DNS Preset: ${dns}`,
    ];
  }
  return [
    `# Customer Router Manual Setup Guide (${sub.fullName})`,
    `1. Open http://192.168.1.1 (or 192.168.0.1) while connected to your Wi-Fi.`,
    `2. 2.4 GHz SSID: ${safe24}  |  Password: ${pwd24}  |  Channel: ${wifi.channel24}`,
    `3. 5 GHz SSID:   ${safe5}  |  Password: ${pwd5}  |  Channel: ${wifi.channel5}`,
    `4. Security: ${wifi.securityMode}  |  Hide SSID: ${wifi.hideSsid ? 'Yes' : 'No'}`,
    `5. Guest Wi-Fi: ${wifi.guestEnabled ? `Enabled (${wifi.guestSsid} / ${wifi.guestPassword})` : 'Disabled'}`,
    `6. DNS Servers: ${dns}`,
  ];
}

function getPasswordStrength(pwd: string): { label: string; color: string; pct: number } {
  let score = 0;
  if (pwd.length >= 8) score += 25;
  if (pwd.length >= 12) score += 20;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 20;
  if (/\d/.test(pwd)) score += 15;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 20;
  if (score >= 80) return { label: 'Strong', color: 'bg-emerald-500', pct: score };
  if (score >= 55) return { label: 'Good', color: 'bg-amber-500', pct: score };
  return { label: 'Weak (use 8+ chars, numbers & symbols)', color: 'bg-rose-500', pct: Math.max(15, score) };
}

export function ClientPppoePortal({
  ispName,
  settings,
  plans,
  subscribers,
  payments,
  devices = [],
  standalone = false,
  portalConfig,
  onExitStandalone,
  onSwitchPortal,
  onPushScriptToDevice,
}: ClientPppoePortalProps) {
  const [wifiMap, setWifiMap] = useState<Record<string, RouterWifiSettings>>(() => loadWifiMap());
  const [activeSubId, setActiveSubId] = useState<string>(() =>
    standalone ? '' : (subscribers[0]?.id ?? '')
  );

  // Client Login Form (used in standalone mode or when operator clicks "Preview Customer Login")
  const [showLoginView, setShowLoginView] = useState<boolean>(standalone);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Authenticated portal tab
  const [portalTab, setPortalTab] = useState<'usage' | 'onu-tr069' | 'invoices' | 'wifi' | 'app'>('usage');
  const [showPppoePwd, setShowPppoePwd] = useState(false);
  const [showWifiPwd24, setShowWifiPwd24] = useState(false);
  const [showWifiPwd5, setShowWifiPwd5] = useState(false);
  const [wifiVendor, setWifiVendor] = useState<'huawei' | 'mikrotik' | 'zte' | 'generic'>('huawei');
  const [wifiDraft, setWifiDraft] = useState<RouterWifiSettings | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<PaymentTransaction | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WIFI_STORAGE_KEY, JSON.stringify(wifiMap));
    } catch {
      // Ignore quota errors
    }
  }, [wifiMap]);

  const activeSub = useMemo(
    () => subscribers.find((s) => s.id === activeSubId) ?? null,
    [subscribers, activeSubId]
  );

  const activePlan = useMemo(
    () => (activeSub ? plans.find((p) => p.id === activeSub.planId) : undefined),
    [activeSub, plans]
  );

  const subInvoices = useMemo(() => {
    if (!activeSub) return [];
    return payments.filter(
      (p) => p.subscriberId === activeSub.id || p.accountCode === activeSub.accountCode
    );
  }, [payments, activeSub]);

  const usage = useMemo(
    () => (activeSub ? buildUsageSeries(activeSub, activePlan) : null),
    [activeSub, activePlan]
  );

  const matchedOnt = useMemo((): { device: NetworkDevice; ont: OntRecord } | null => {
    if (!activeSub || devices.length === 0) return null;
    const snTarget = (activeSub.ontSn || '').trim().toLowerCase();
    const userTarget = (activeSub.username || '').trim().toLowerCase();
    for (const dev of devices) {
      for (const ont of dev.onts || []) {
        if (snTarget && ont.sn.trim().toLowerCase() === snTarget) {
          return { device: dev, ont };
        }
        if (
          userTarget &&
          ont.clientRouter?.pppoeUsername &&
          ont.clientRouter.pppoeUsername.trim().toLowerCase() === userTarget
        ) {
          return { device: dev, ont };
        }
      }
    }
    return null;
  }, [activeSub, devices]);

  useEffect(() => {
    if (activeSub) {
      setWifiDraft(wifiMap[activeSub.id] ?? defaultWifiFor(activeSub, ispName));
    } else {
      setWifiDraft(null);
    }
  }, [activeSub, ispName, wifiMap]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }

  function handleCopy(key: string, value: string) {
    navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }).catch(() => {
      notify('Unable to copy automatically.');
    });
  }

  function handleClientLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError(null);
    const uname = loginUser.trim().toLowerCase();
    const match = subscribers.find(
      (s) =>
        s.username.trim().toLowerCase() === uname ||
        s.accountCode.trim().toLowerCase() === uname
    );
    if (!match || match.password !== loginPass) {
      setLoginError('Invalid PPPoE username or password. Please check your ISP credentials.');
      return;
    }
    setActiveSubId(match.id);
    setShowLoginView(false);
    setLoginPass('');
    setPortalTab('usage');
    notify(`Signed in as ${match.fullName}.`);
  }

  function handleSaveWifiSettings() {
    if (!activeSub || !wifiDraft) return;
    if (!wifiDraft.ssid24.trim() || wifiDraft.password24.length < 8) {
      notify('2.4 GHz SSID is required and Wi-Fi password must be at least 8 characters.');
      return;
    }
    if (wifiDraft.password5.length < 8) {
      notify('5 GHz Wi-Fi password must be at least 8 characters.');
      return;
    }
    const updated: RouterWifiSettings = {
      ...wifiDraft,
      lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' '),
      syncStatus: 'Pending Router Sync',
    };
    setWifiMap((prev) => ({ ...prev, [activeSub.id]: updated }));
    setWifiDraft(updated);
    notify('Router Wi-Fi settings saved and queued for router sync.');
  }

  const daysRemaining = useMemo(() => {
    if (!activeSub?.nextBillingDate) return null;
    const target = new Date(activeSub.nextBillingDate);
    if (Number.isNaN(target.getTime())) return null;
    const diff = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return diff;
  }, [activeSub]);

  const portalShareUrl = useMemo(() => {
    const base = window.location.origin + window.location.pathname;
    return `${base}?portal=client`;
  }, []);

  // Client Login Screen (fully customizable via Portal Branding & Login Customizer)
  if (showLoginView || !activeSub) {
    const cfg = portalConfig ?? PORTAL_MAP.client.defaultLoginConfig;
    const isDark = cfg.themeMode === 'dark';
    const btnText = getReadableTextColor(cfg.primaryColor);
    const safeLogo = cfg.logoUrl && isSafeImageUrl(cfg.logoUrl) ? cfg.logoUrl : '';
    const safeBg = cfg.bgImageUrl && isSafeImageUrl(cfg.bgImageUrl) ? cfg.bgImageUrl : '';
    const isSplit = cfg.cardStyle === 'split';
    const isCard = cfg.cardStyle === 'centered-card' || isSplit;
    const displayBrand = cfg.brandName || ispName;

    return (
      <div
        className={`${standalone ? 'min-h-screen' : 'rounded-2xl border border-slate-200 py-12'} flex items-center justify-center px-4 relative overflow-hidden ${
          isDark ? 'text-white' : 'text-[#1a201c]'
        }`}
        style={{
          backgroundColor: cfg.surfaceColor,
          backgroundImage: safeBg ? `url(${safeBg})` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {safeBg && (
          <div
            className={`absolute inset-0 pointer-events-none ${
              isDark ? 'bg-slate-950/75' : 'bg-white/70 backdrop-blur-[2px]'
            }`}
          />
        )}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
            {toast}
          </div>
        )}
        <div
          className={`relative z-10 w-full ${
            isSplit
              ? 'max-w-[820px] grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden border shadow-xl'
              : 'max-w-[400px]'
          } ${
            isCard && !isSplit
              ? `p-6 sm:p-7 rounded-2xl border shadow-lg ${
                  isDark ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-[#d6ddd6]'
                }`
              : isSplit
                ? isDark
                  ? 'bg-slate-900/95 border-slate-700'
                  : 'bg-white/95 border-[#d6ddd6]'
                : ''
          }`}
        >
          {isSplit && (
            <div
              className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6"
              style={{ backgroundColor: cfg.primaryColor, color: btnText }}
            >
              <div className="flex items-center gap-3">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={displayBrand}
                    className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
                    <PortalIcon iconKey="wifi" className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">{displayBrand}</div>
                  <div className="text-[11px] opacity-80 truncate">ग्राहक पोर्टल</div>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] opacity-80">
                  {cfg.tagline}
                </p>
                <h1
                  className="text-[28px] leading-tight font-semibold"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {cfg.heading}
                </h1>
                {cfg.subtitle && (
                  <p className="text-sm opacity-90 leading-relaxed">{cfg.subtitle}</p>
                )}
              </div>
              <div className="text-xs opacity-85">
                {cfg.supportText || settings.supportHotline || settings.phone || 'Contact ISP'}
              </div>
            </div>
          )}

          <div className={`${isSplit ? 'md:col-span-7 p-6 sm:p-8' : ''} space-y-5`}>
            <div className="space-y-1.5">
              {!isSplit && (
                <div className="flex items-center gap-2.5 pb-1">
                  {safeLogo ? (
                    <img
                      src={safeLogo}
                      alt={displayBrand}
                      className="w-9 h-9 rounded-lg object-contain bg-white border border-black/10 shrink-0"
                    />
                  ) : (
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: cfg.primaryColor, color: btnText }}
                    >
                      <PortalIcon iconKey="wifi" className="w-4.5 h-4.5" />
                    </div>
                  )}
                  <span
                    className="text-[11px] font-bold uppercase tracking-[0.14em]"
                    style={{ color: cfg.accentColor }}
                  >
                    {displayBrand} · {cfg.tagline || 'Client Portal'}
                  </span>
                </div>
              )}
              {!isSplit ? (
                <>
                  <h1
                    className={`text-[30px] leading-tight font-semibold ${
                      isDark ? 'text-white' : 'text-[#1a201c]'
                    }`}
                    style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                  >
                    {cfg.heading}
                  </h1>
                  {cfg.subtitle && (
                    <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-[#546058]'}`}>
                      {cfg.subtitle}
                    </p>
                  )}
                </>
              ) : (
                <h2
                  className={`text-2xl leading-tight font-semibold ${
                    isDark ? 'text-white' : 'text-[#1a201c]'
                  }`}
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  PPPoE Sign In
                </h2>
              )}
            </div>

            <form onSubmit={handleClientLogin} className="space-y-4">
              <label className="block space-y-1.5">
                <span className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-[#2c3630]'}`}>
                  PPPoE Username or Account Code
                </span>
                <input
                  type="text"
                  autoComplete="username"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="e.g. user_ktm_1001"
                  required
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#e5ab4b]/30 ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-white placeholder:text-slate-400'
                      : 'border-[#d6ddd6] bg-white text-[#1a201c] placeholder:text-[#96a299]'
                  }`}
                />
              </label>

              <label className="block space-y-1.5">
                <span className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-[#2c3630]'}`}>
                  PPPoE Password
                </span>
                <div className="relative">
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    required
                    className={`w-full rounded-xl border pl-3.5 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#e5ab4b]/30 ${
                      isDark
                        ? 'border-slate-700 bg-slate-800 text-white'
                        : 'border-[#d6ddd6] bg-white text-[#1a201c]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer ${
                      isDark ? 'text-slate-400 hover:text-white' : 'text-[#6b7870] hover:text-[#1a201c]'
                    }`}
                    aria-label="Toggle password visibility"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {loginError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-xl font-semibold text-sm py-2.5 transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: cfg.primaryColor, color: btnText }}
              >
                {cfg.buttonLabel || 'Sign in to Client Portal'}
              </button>
            </form>

            {cfg.footerNote && (
              <p
                className={`text-xs rounded-lg border px-3 py-2 leading-relaxed ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-slate-300'
                    : 'bg-white/75 border-black/10 text-[#3f4a44]'
                }`}
              >
                {cfg.footerNote}
              </p>
            )}

            <div
              className="pt-1 flex items-center justify-between gap-2 text-xs"
              style={{ color: cfg.accentColor }}
            >
              <span className="truncate">
                {!isSplit ? cfg.supportText || settings.supportHotline || settings.phone || 'Contact ISP' : ''}
              </span>
              {standalone && onExitStandalone ? (
                <button type="button" onClick={onExitStandalone} className="hover:underline cursor-pointer shrink-0">
                  Staff Console
                </button>
              ) : (
                subscribers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSubId(subscribers[0].id);
                      setShowLoginView(false);
                    }}
                    className="hover:underline cursor-pointer shrink-0"
                  >
                    Back to Operator Preview
                  </button>
                )
              )}
            </div>

            <div className="flex justify-center">
              <PWAInstallButton label="Install Android / Mobile App" />
            </div>

            {cfg.showPortalLinks && onSwitchPortal && (
              <nav
                aria-label="Connected field portals"
                className={`pt-3 border-t flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] ${
                  isDark ? 'border-slate-700' : 'border-[#dde2de]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSwitchPortal('hub')}
                  className="font-semibold hover:underline cursor-pointer"
                  style={{ color: cfg.accentColor }}
                >
                  All Portals Hub
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPortal('admin')}
                  className={`hover:underline cursor-pointer ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPortal('billing')}
                  className={`hover:underline cursor-pointer ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}
                >
                  Billing
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPortal('field')}
                  className={`hover:underline cursor-pointer ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}
                >
                  Field Support
                </button>
              </nav>
            )}

            <div
              className={`pt-3 border-t text-center space-y-0.5 ${
                isDark ? 'border-slate-700' : 'border-[#dde2de]'
              }`}
            >
              <p className={`text-[10px] font-medium ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}>
                {OWNERSHIP_FULL_EN}
              </p>
              <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-[#6b7870]'}`}>
                {OWNERSHIP_FULL_NE}
              </p>
            </div>
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  const maxDaily = usage ? Math.max(...usage.days.map((d) => d.downGb + d.upGb), 1) : 1;
  const wifiCommands = wifiDraft ? buildWifiConfigCli(activeSub, wifiDraft, wifiVendor) : [];
  const strength24 = wifiDraft ? getPasswordStrength(wifiDraft.password24) : null;

  return (
    <div className={standalone ? 'min-h-screen bg-[#f3f5f1] p-4 sm:p-6 pb-20 lg:pb-6' : 'space-y-5'}>
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className={standalone ? 'max-w-6xl mx-auto space-y-5' : 'space-y-5'}>
        {/* Operator Toolbar (hidden in standalone customer mode) */}
        {!standalone && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white">
                <Globe className="w-3 h-3" />
                Client Portal Preview
              </span>
              <select
                value={activeSub.id}
                onChange={(e) => setActiveSubId(e.target.value)}
                className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {subscribers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} — {s.username} ({s.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('portal-url', portalShareUrl)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 cursor-pointer"
              >
                {copiedKey === 'portal-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Customer Portal Link
              </button>
              <button
                type="button"
                onClick={() => setShowLoginView(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Test Client Login
              </button>
              <a
                href="?portal=client"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Customer View
              </a>
            </div>
          </div>
        )}

        {/* Portal Hero Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between shadow-sm">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="text-2xl font-semibold text-slate-900"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                {activeSub.fullName}
              </h2>
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                  activeSub.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : activeSub.status === 'Due Soon'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {activeSub.status}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {ispName} · Account <span className="font-mono text-slate-700">{activeSub.accountCode}</span> · PPPoE{' '}
              <span className="font-mono text-slate-700">{activeSub.username}</span> · {activeSub.zone}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs">
              <p className="text-slate-500">Active Plan</p>
              <p className="font-semibold text-slate-900">
                {activePlan ? `${activePlan.name} (${activePlan.downMbps} Mbps)` : `${activeSub.monthlyFee} ${activeSub.currency}/mo`}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs">
              <p className="text-amber-700">Renewal Date</p>
              <p className="font-semibold text-amber-900">
                {activeSub.nextBillingDate || '—'}
                {daysRemaining !== null && (
                  <span className="font-normal text-amber-700 ml-1">
                    ({daysRemaining >= 0 ? `${daysRemaining}d left` : `${Math.abs(daysRemaining)}d overdue`})
                  </span>
                )}
              </p>
              {activeSub.nextBillingDate && toBsFormatted(activeSub.nextBillingDate) && (
                <p className="text-[11px] font-mono text-amber-800/90 mt-0.5">
                  BS: {toBsFormatted(activeSub.nextBillingDate)}
                </p>
              )}
            </div>
            {standalone && (
              <button
                type="button"
                onClick={() => {
                  setActiveSubId('');
                  setShowLoginView(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'usage', label: 'Details & Usage', icon: Activity },
              { id: 'onu-tr069', label: 'ONU Power & TR-069', icon: Gauge },
              { id: 'invoices', label: `Invoices (${subInvoices.length})`, icon: FileText },
              { id: 'wifi', label: 'Router Wi-Fi', icon: Wifi },
              { id: 'app', label: 'App / APK', icon: Smartphone },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPortalTab(tab.id as typeof portalTab)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    portalTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <PWAInstallButton label="Install App" compact />
        </div>

        {/* Tab 1: Data Usage & Connection */}
        {portalTab === 'usage' && usage && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 flex items-center gap-1">
                  <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                  30-Day Download
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{usage.monthDown} GB</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 flex items-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5 text-indigo-600" />
                  30-Day Upload
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">{usage.monthUp} GB</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Total Consumed</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {(usage.monthDown + usage.monthUp).toFixed(1)} GB
                </p>
                <p className="text-[11px] text-emerald-600 mt-0.5">Unlimited / {activePlan?.fupNote || 'No hard cap'}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Wallet Credit</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {formatMoney(activeSub.walletBalance ?? 0, activeSub.currency)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* 14-day Data Usage Chart */}
              <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">Daily Data Usage (Last 14 Days)</h3>
                    <p className="text-xs text-slate-500">Estimated sample series — connect RADIUS accounting API for live counters.</p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Download</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-indigo-500" />Upload</span>
                  </div>
                </div>
                <div className="grid grid-cols-14 gap-1.5 items-end h-44 pt-4">
                  {usage.days.map((d) => {
                    const downH = Math.max(4, Math.round((d.downGb / maxDaily) * 140));
                    const upH = Math.max(2, Math.round((d.upGb / maxDaily) * 140));
                    return (
                      <div key={d.label} className="flex flex-col items-center gap-1 group" title={`${d.label}: ↓ ${d.downGb} GB / ↑ ${d.upGb} GB`}>
                        <div className="flex flex-col-reverse items-center w-full gap-[1px]">
                          <div className="w-full max-w-[20px] rounded-b bg-emerald-500/90 group-hover:bg-emerald-600 transition-colors" style={{ height: `${downH}px` }} />
                          <div className="w-full max-w-[20px] rounded-t bg-indigo-500/90 group-hover:bg-indigo-600 transition-colors" style={{ height: `${upH}px` }} />
                        </div>
                        <span className="text-[9px] text-slate-400 rotate-0 whitespace-nowrap hidden sm:block">
                          {d.label.split(' ')[1]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* PPPoE Connection Details */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Router className="w-4 h-4 text-indigo-600" />
                  PPPoE Connection Details
                </h3>
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <span className="text-slate-500">PPPoE Username</span>
                    <span className="font-mono font-semibold text-slate-900">{activeSub.username}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                    <span className="text-slate-500">PPPoE Password</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-slate-800">
                      {showPppoePwd ? activeSub.password : '••••••••••'}
                      <button type="button" onClick={() => setShowPppoePwd((v) => !v)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                        {showPppoePwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">IP Assignment</span>
                    <span className="font-mono text-slate-800">{activeSub.ipAssignment || 'Dynamic Pool'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">ONT Serial / MAC</span>
                    <span className="font-mono text-slate-800">{activeSub.ontSn || activeSub.macAddress || '—'}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 pb-2">
                    <span className="text-slate-500">VLAN / NAS</span>
                    <span className="text-slate-800">VLAN {activeSub.vlanId} · {activeSub.deviceName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Connection Type</span>
                    <span className="font-medium text-emerald-700">{activeSub.connectionType}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2">
                    <span className="text-slate-500">Phone / Contact</span>
                    <span className="text-slate-800">{activeSub.phone || '—'}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 shrink-0">Address</span>
                    <span className="text-slate-800 text-right truncate">{activeSub.address || activeSub.zone}</span>
                  </div>
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setPortalTab('onu-tr069')}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
                    >
                      <Gauge className="w-3.5 h-3.5" />
                      Check ONU Optical Power &amp; TR-069
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: ONU Optical Power & TR-069 Self-Care */}
        {portalTab === 'onu-tr069' && (
          <ClientOnuTr069Tab
            subscriber={activeSub}
            matchedOnt={matchedOnt}
            supportHotline={settings.supportHotline || settings.phone}
            onOpenWifiSettings={() => setPortalTab('wifi')}
            onNotify={notify}
          />
        )}

        {/* Tab 2: Invoices & Payments */}
        {portalTab === 'invoices' && (
          <div className="space-y-4">
            {/* Nepal Payment Quick Pay Info */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4" />
                  Renew via Nepal Digital Payments
                </p>
                <p className="text-xs text-emerald-800">
                  Pay using eSewa, Khalti, Fonepay, IME Pay, or ConnectIPS with your Account Code{' '}
                  <strong className="font-mono">{activeSub.accountCode}</strong>.
                  {settings.esewaMerchantRef ? ` eSewa ID: ${settings.esewaMerchantRef}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('acct', activeSub.accountCode)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer self-start sm:self-auto"
              >
                {copiedKey === 'acct' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy Account Code
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
                    <tr>
                      <th className="py-3 px-4 font-medium">Invoice #</th>
                      <th className="py-3 px-3 font-medium">Date</th>
                      <th className="py-3 px-3 font-medium">Plan / Type</th>
                      <th className="py-3 px-3 font-medium">Method</th>
                      <th className="py-3 px-3 font-medium">Tax / TSC / VAT</th>
                      <th className="py-3 px-3 font-medium">Total</th>
                      <th className="py-3 px-4 font-medium text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                          No recorded invoices yet for {activeSub.accountCode}.
                        </td>
                      </tr>
                    ) : (
                      subInvoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-semibold text-slate-900">{inv.invoiceNumber}</td>
                          <td className="py-3 px-3 text-slate-600">
                            <div>{inv.timestamp}</div>
                            {toBsDate(inv.timestamp) && (
                              <div className="text-[10px] font-mono text-indigo-700">
                                BS: {toBsDate(inv.timestamp)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-800">{inv.planName} ({inv.durationMonths} mo)</td>
                          <td className="py-3 px-3 text-slate-700">{inv.method}</td>
                          <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                            TSC {formatMoney(inv.tscAmount ?? 0, inv.currency)} · VAT {formatMoney(inv.vatAmount, inv.currency)}
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-900 whitespace-nowrap">
                            {formatMoney(inv.totalAmount, inv.currency)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedInvoice(inv)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              View / Print
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Router Wi-Fi Settings */}
        {portalTab === 'wifi' && wifiDraft && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-indigo-600" />
                    Home Router Wi-Fi Configuration
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Last updated {wifiDraft.lastUpdated} · Status:{' '}
                    <span className={wifiDraft.syncStatus === 'Synced' ? 'text-emerald-600 font-medium' : 'text-amber-600 font-medium'}>
                      {wifiDraft.syncStatus}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWifiDraft({ ...wifiDraft, syncStatus: 'Pending Router Sync', lastUpdated: new Date().toISOString().slice(0, 16).replace('T', ' ') })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Queue Reboot / Refresh
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* 2.4 GHz */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <p className="font-semibold text-slate-900">2.4 GHz Band (Long Range)</p>
                  <label className="block space-y-1">
                    <span className="text-slate-600">Wi-Fi Name (SSID)</span>
                    <input
                      type="text"
                      value={wifiDraft.ssid24}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, ssid24: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-600">Wi-Fi Password (min 8 chars)</span>
                    <div className="relative">
                      <input
                        type={showWifiPwd24 ? 'text' : 'password'}
                        value={wifiDraft.password24}
                        onChange={(e) => setWifiDraft({ ...wifiDraft, password24: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 pl-3 pr-9 py-2 text-sm text-slate-900 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPwd24((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showWifiPwd24 ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                  {strength24 && (
                    <div className="space-y-1">
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full ${strength24.color}`} style={{ width: `${strength24.pct}%` }} />
                      </div>
                      <p className="text-[10px] text-slate-500">Password strength: {strength24.label}</p>
                    </div>
                  )}
                  <label className="block space-y-1">
                    <span className="text-slate-600">Channel</span>
                    <select
                      value={wifiDraft.channel24}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, channel24: e.target.value as RouterWifiSettings['channel24'] })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Auto">Auto</option>
                      <option value="1">Channel 1</option>
                      <option value="6">Channel 6</option>
                      <option value="11">Channel 11</option>
                    </select>
                  </label>
                </div>

                {/* 5 GHz */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <p className="font-semibold text-slate-900">5 GHz Band (High Speed)</p>
                  <label className="block space-y-1">
                    <span className="text-slate-600">Wi-Fi Name (SSID)</span>
                    <input
                      type="text"
                      value={wifiDraft.ssid5}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, ssid5: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-600">Wi-Fi Password (min 8 chars)</span>
                    <div className="relative">
                      <input
                        type={showWifiPwd5 ? 'text' : 'password'}
                        value={wifiDraft.password5}
                        onChange={(e) => setWifiDraft({ ...wifiDraft, password5: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 pl-3 pr-9 py-2 text-sm text-slate-900 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPwd5((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showWifiPwd5 ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-600">Channel</span>
                    <select
                      value={wifiDraft.channel5}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, channel5: e.target.value as RouterWifiSettings['channel5'] })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Auto">Auto</option>
                      <option value="36">Channel 36</option>
                      <option value="44">Channel 44</option>
                      <option value="149">Channel 149</option>
                      <option value="161">Channel 161</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Security, Guest Wi-Fi & DNS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-slate-600 flex items-center gap-1"><Shield className="w-3.5 h-3.5" />Security Mode</span>
                  <select
                    value={wifiDraft.securityMode}
                    onChange={(e) => setWifiDraft({ ...wifiDraft, securityMode: e.target.value as RouterWifiSettings['securityMode'] })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="WPA2/WPA3 Mixed">WPA2/WPA3 Mixed</option>
                    <option value="WPA2-PSK">WPA2-PSK</option>
                    <option value="WPA3-Personal">WPA3-Personal</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-slate-600">DNS Preset</span>
                  <select
                    value={wifiDraft.dnsPreset}
                    onChange={(e) => setWifiDraft({ ...wifiDraft, dnsPreset: e.target.value as RouterWifiSettings['dnsPreset'] })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="ISP Default">ISP Default</option>
                    <option value="Cloudflare (1.1.1.1)">Cloudflare (1.1.1.1)</option>
                    <option value="Google (8.8.8.8)">Google (8.8.8.8)</option>
                    <option value="Quad9 (9.9.9.9)">Quad9 (9.9.9.9)</option>
                  </select>
                </label>
                <div className="flex flex-col justify-end gap-1.5 pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiDraft.hideSsid}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, hideSsid: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span className="text-slate-700">Hide SSID Broadcast</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiDraft.guestEnabled}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, guestEnabled: e.target.checked })}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span className="text-slate-700">Enable Guest Wi-Fi</span>
                  </label>
                </div>
              </div>

              {wifiDraft.guestEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-600">Guest SSID</span>
                    <input
                      type="text"
                      value={wifiDraft.guestSsid}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, guestSsid: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-600">Guest Password</span>
                    <input
                      type="text"
                      value={wifiDraft.guestPassword}
                      onChange={(e) => setWifiDraft({ ...wifiDraft, guestPassword: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-mono"
                    />
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSaveWifiSettings}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Save &amp; Queue Router Sync
                </button>
              </div>
            </div>

            {/* Router Apply / TR-069 Script Panel */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-slate-600" />
                  Router Sync Script
                </h4>
                <select
                  value={wifiVendor}
                  onChange={(e) => setWifiVendor(e.target.value as typeof wifiVendor)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                >
                  <option value="huawei">Huawei ONT / TR-069</option>
                  <option value="mikrotik">MikroTik RouterOS</option>
                  <option value="zte">ZTE ONT</option>
                  <option value="generic">Manual Guide</option>
                </select>
              </div>
              <pre className="flex-1 rounded-xl bg-slate-950 text-slate-100 p-3.5 text-[11px] leading-relaxed overflow-x-auto font-mono whitespace-pre-wrap">
                {wifiCommands.join('\n')}
              </pre>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('wifi-cli', wifiCommands.join('\n'))}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedKey === 'wifi-cli' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </button>
                {!standalone && onPushScriptToDevice && (
                  <button
                    type="button"
                    onClick={() => onPushScriptToDevice(`Wi-Fi Sync: ${activeSub.username}`, wifiCommands)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Push to Terminal
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Changes are stored locally until pushed via TR-069 ACS or router CLI.
              </p>
            </div>
          </div>
        )}

        {/* Tab 5: Mobile App (PWA) & Native Android APK Build Kit */}
        {portalTab === 'app' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-700" />
                    Instant Install on Android &amp; iPhone (PWA)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Install this subscriber app right from Chrome/Edge/Safari onto any customer phone — full-screen icon, offline-ready shell, zero Play Store wait.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton label="Install App on This Device" />
                <button
                  type="button"
                  onClick={() => handleCopy('portal-app-url', portalShareUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium cursor-pointer"
                >
                  {copiedKey === 'portal-app-url' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Client App Link
                </button>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
                <p><strong>Android Chrome / Edge:</strong> Open the link above → tap <strong>Install App</strong> (or menu <strong>⋮ → Add to Home screen / Install app</strong>).</p>
                <p><strong>iPhone Safari:</strong> Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</p>
                <p><strong>Includes:</strong> Subscriber Detail, ONU Optical Power (Rx/Tx dBm), TR-069 Self-Care, Wi-Fi 2.4G/5G, and Printable NPR Invoices.</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Download className="w-4 h-4 text-sky-700" />
                  Build Native Android .APK File (Capacitor Kit)
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Native binary `.apk` compilation requires Android SDK + Java 17 on your Ubuntu/PC. Use the ready-made script included in this project:
                </p>
              </div>

              <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800">
                  <span className="text-[10px] font-mono text-slate-400">android-apk/build-apk.sh</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('apk-cmd', 'bash android-apk/build-apk.sh https://portal.yourisp.com.np')}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-200 hover:text-white cursor-pointer"
                  >
                    {copiedKey === 'apk-cmd' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-emerald-200 overflow-x-auto leading-relaxed">
{`bash android-apk/build-apk.sh https://portal.yourisp.com.np
# Output APK:
# android/app/build/outputs/apk/debug/app-debug.apk`}
                </pre>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-950 leading-relaxed">
                <strong>नेपाली जानकारी:</strong> यो वेब एपलाई <strong>Install App</strong> बाट तुरुन्तै मोबाइलमा राख्न मिल्छ। छुट्टै <strong>`.apk` फाइल</strong> बनाउन आफ्नो Ubuntu/PC मा माथिको <strong>`android-apk/build-apk.sh`</strong> कमान्ड चलाउनुहोस्।
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile-First Bottom Tab Bar (visible on phones in standalone app mode) */}
      {standalone && (
        <nav className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white border-t border-slate-200 grid grid-cols-5 print:hidden">
          {[
            { id: 'usage', label: 'Home', icon: Activity },
            { id: 'onu-tr069', label: 'ONU', icon: Gauge },
            { id: 'invoices', label: 'Bills', icon: FileText },
            { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
            { id: 'app', label: 'APK', icon: Smartphone },
          ].map((item) => {
            const Icon = item.icon;
            const active = portalTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPortalTab(item.id as typeof portalTab)}
                className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active ? 'text-slate-900 bg-slate-50' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
      <OfflineIndicator />

      {/* Printable Invoice Receipt Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 print:hidden">
              <h3 className="text-sm font-semibold text-slate-900">Invoice {selectedInvoice.invoiceNumber}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button type="button" onClick={() => setSelectedInvoice(null)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4 text-xs text-slate-800">
              <div className="flex justify-between border-b border-slate-200 pb-3">
                <div>
                  <h4 className="text-base font-bold text-slate-900">{settings.ispName}</h4>
                  <p className="text-slate-500">{settings.address}</p>
                  <p className="text-slate-500">PAN/VAT: {settings.panVatNumber || 'N/A'}</p>
                </div>
                <div className="text-right font-mono">
                  <p className="font-semibold text-slate-900">{selectedInvoice.invoiceNumber}</p>
                  <p className="text-slate-500">{selectedInvoice.timestamp}</p>
                  {toBsDate(selectedInvoice.timestamp) && (
                    <p className="text-[10px] text-indigo-700">BS: {toBsDate(selectedInvoice.timestamp)}</p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <p><strong>Subscriber:</strong> {selectedInvoice.subscriberName} ({selectedInvoice.accountCode})</p>
                <p><strong>Plan:</strong> {selectedInvoice.planName} — {selectedInvoice.durationMonths} Month(s)</p>
                <p><strong>Payment Method:</strong> {selectedInvoice.method} ({selectedInvoice.reference || 'Paid'})</p>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(selectedInvoice.subtotal, selectedInvoice.currency)}</span></div>
                {selectedInvoice.discount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatMoney(selectedInvoice.discount, selectedInvoice.currency)}</span></div>
                )}
                {(selectedInvoice.tscAmount ?? 0) > 0 && (
                  <div className="flex justify-between"><span>{settings.tscLabel || 'TSC'}</span><span>{formatMoney(selectedInvoice.tscAmount ?? 0, selectedInvoice.currency)}</span></div>
                )}
                <div className="flex justify-between"><span>VAT ({settings.vatPercent}%)</span><span>{formatMoney(selectedInvoice.vatAmount, selectedInvoice.currency)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Total Paid</span>
                  <span>{formatMoney(selectedInvoice.totalAmount, selectedInvoice.currency)}</span>
                </div>
              </div>
              {settings.receiptFooter && (
                <p className="text-[11px] text-center text-slate-500">{settings.receiptFooter}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <footer className="mt-6 pt-3 border-t border-[#dde2de] text-center space-y-0.5">
        <p className="text-[11px] font-medium text-[#4e5953]">{OWNERSHIP_FULL_EN}</p>
        <p className="text-[10px] text-[#6b7870]">{OWNERSHIP_FULL_NE}</p>
      </footer>
    </div>
  );
}
