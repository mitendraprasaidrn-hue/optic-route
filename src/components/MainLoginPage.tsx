import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../firebase';
import { ServerAdminAuthApi } from '../hooks/useServerAdminAuth';

import {
  getReadableTextColor,
  isSafeImageUrl,
  PORTAL_DEFINITIONS,
  PORTAL_MAP,
  PortalId,
  PortalLoginConfig,
} from '../constants/portals';
import { PortalIcon } from './PortalIcon';

interface MainLoginPageProps {
  googleAuthError: string | null;
  onSignInGoogle: () => Promise<void>;
  serverAuth: ServerAdminAuthApi;
  portalConfig?: PortalLoginConfig;
  onSelectPortal?: (target: PortalId | 'hub') => void;
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface PasswordFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  isDark?: boolean;
}

const INPUT_CLASS =
  'w-full h-12 px-4 text-[15px] border border-[#d6dbd7] rounded-lg bg-white text-[#1b221e] placeholder:text-[#8c958f] focus:outline-none focus:ring-2 focus:ring-[#2a6254]/15 focus:border-[#2a6254] transition-colors';

const INPUT_DARK_CLASS =
  'w-full h-12 px-4 text-[15px] border border-slate-700 rounded-lg bg-slate-800 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-slate-500 transition-colors';

const PRIMARY_BTN_CLASS =
  'w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-[15px] font-semibold text-[#1f1a10] bg-[#e5ab4b] hover:bg-[#d89b37] active:bg-[#ca8f2e] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b87d1e]/40';

const GOOGLE_BTN_CLASS =
  'w-full h-12 inline-flex items-center justify-center gap-2.5 px-5 text-[15px] font-semibold text-[#1b221e] bg-white hover:bg-[#fafbf9] border border-[#d6dbd7] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2a6254]/20';

function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  isDark = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        className={`${isDark ? INPUT_DARK_CLASS : INPUT_CLASS} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className={`absolute inset-y-0 right-0 px-3.5 flex items-center cursor-pointer ${
          isDark ? 'text-slate-400 hover:text-white' : 'text-[#6f7872] hover:text-[#1b221e]'
        }`}
      >
        {visible ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
      </button>
    </div>
  );
}

export function MainLoginPage({
  googleAuthError,
  onSignInGoogle,
  serverAuth,
  portalConfig,
  onSelectPortal,
}: MainLoginPageProps) {
  const {
    backendAvailable,
    initialized,
    envConfigured,
    pending2fa,
    issuedRecoveryKey,
    error,
    clearError,
    clearIssuedRecoveryKey,
    cancel2faChallenge,
    setupAdminAccount,
    loginWithPassword,
    verify2faLogin,
    forgotPasswordReset,
    resetSuperAdminViaGoogle,
  } = serverAuth;

  const [view, setView] = useState<'login' | 'setup' | 'forgot'>('login');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Sign-In Form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');

  // First-Run Setup Form (only if backend is available and not yet initialized)
  const [setupUsername, setSetupUsername] = useState('admin');
  const [setupDisplayName, setSetupDisplayName] = useState('Super Admin');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  // Forgot Password Option 1: One-Time Recovery Key
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotRecoveryKey, setForgotRecoveryKey] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');

  // Forgot Password Option 2: Owner Google Verification Reset
  const [resetAdminUsername, setResetAdminUsername] = useState('superadmin');
  const [resetAdminDisplayName, setResetAdminDisplayName] = useState('Super Admin');
  const [resetAdminPassword, setResetAdminPassword] = useState('');
  const [resetAdminConfirm, setResetAdminConfirm] = useState('');

  function resetMessages() {
    setLocalError(null);
    setSuccessNote(null);
    clearError();
  }

  async function copyRecoveryKey(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2200);
    } catch {
      // Fallback: user can manually select the monospace key
    }
  }

  async function handleGoogleLogin() {
    resetMessages();
    setGoogleBusy(true);
    try {
      await onSignInGoogle();
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const outcome = await loginWithPassword(username.trim(), password);
    setBusy(false);
    if (outcome === 'authenticated') {
      setPassword('');
    } else if (outcome === '2fa_required') {
      setPassword('');
      setTwoFactorCode('');
    }
  }

  async function handleVerify2fa(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const ok = await verify2faLogin(twoFactorCode.trim());
    setBusy(false);
    if (ok) {
      setTwoFactorCode('');
    }
  }

  async function handleFirstRunSetup(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    const cleaned = setupUsername.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(cleaned)) {
      setLocalError(
        'Admin username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.'
      );
      return;
    }
    if (setupPassword.length < 8) {
      setLocalError('Admin password must be at least 8 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setLocalError('Passwords do not match.');
      return;
    }

    setBusy(true);
    const res = await setupAdminAccount({
      username: cleaned,
      password: setupPassword,
      displayName: setupDisplayName.trim() || 'Super Admin',
    });
    setBusy(false);
    if (res.ok) {
      setSetupPassword('');
      setSetupConfirm('');
    }
  }

  async function handleForgotWithKey(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (forgotNewPassword.length < 8) {
      setLocalError('New password must be at least 8 characters.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setLocalError('New passwords do not match.');
      return;
    }
    setBusy(true);
    const targetUser = forgotUsername.trim();
    const ok = await forgotPasswordReset(
      targetUser,
      forgotRecoveryKey.trim(),
      forgotNewPassword
    );
    setBusy(false);
    if (ok) {
      setForgotRecoveryKey('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setUsername(targetUser);
      setView('login');
      setSuccessNote(
        `Password updated for "${targetUser}". Copy your replacement Recovery Key above, then sign in with your new password.`
      );
    }
  }

  async function handleOwnerGoogleReset(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    const cleanedUsername = resetAdminUsername.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(cleanedUsername)) {
      setLocalError(
        'New Super Admin username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.'
      );
      return;
    }
    if (resetAdminPassword.length < 8) {
      setLocalError('New Super Admin password must be at least 8 characters.');
      return;
    }
    if (resetAdminPassword !== resetAdminConfirm) {
      setLocalError('New Super Admin passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      let currentUser = auth.currentUser;
      if (
        !currentUser ||
        currentUser.email?.trim().toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      ) {
        const cred = await signInWithPopup(auth, googleProvider);
        currentUser = cred.user;
      }

      if (
        !currentUser.email ||
        currentUser.email.trim().toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      ) {
        setLocalError(
          `Sign in with the workspace owner Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) to reset Super Admin credentials.`
        );
        return;
      }

      const firebaseIdToken = await currentUser.getIdToken(true);
      const ok = await resetSuperAdminViaGoogle({
        firebaseIdToken,
        username: cleanedUsername,
        password: resetAdminPassword,
        displayName: resetAdminDisplayName.trim() || 'Super Admin',
      });
      if (ok) {
        setResetAdminPassword('');
        setResetAdminConfirm('');
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setLocalError('Google verification popup was closed before finishing.');
      } else {
        setLocalError('Could not complete Google verification. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  const displayError = localError || error || googleAuthError;
  const isWideView = view === 'forgot' || view === 'setup';
  const activeCfg = portalConfig ?? PORTAL_MAP.admin.defaultLoginConfig;
  const activePortalDef = PORTAL_MAP[activeCfg.portalId] ?? PORTAL_MAP.admin;
  const isDark = activeCfg.themeMode === 'dark';
  const btnText = getReadableTextColor(activeCfg.primaryColor);
  const safeLogo =
    activeCfg.logoUrl && isSafeImageUrl(activeCfg.logoUrl) ? activeCfg.logoUrl : '';
  const safeBg =
    activeCfg.bgImageUrl && isSafeImageUrl(activeCfg.bgImageUrl) ? activeCfg.bgImageUrl : '';
  const showPasswordForm = view !== 'login' || activeCfg.showPasswordAuth || !activeCfg.showGoogleAuth;
  const showGoogleButton = view === 'login' && activeCfg.showGoogleAuth;
  const isSplit = activeCfg.cardStyle === 'split' && view === 'login' && !pending2fa;
  const isCard = activeCfg.cardStyle === 'centered-card' || isSplit;
  const customInputClass = isDark
    ? 'w-full h-12 px-4 text-[15px] border border-slate-700 rounded-lg bg-slate-800 text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/20 focus:border-slate-500 transition-colors'
    : INPUT_CLASS;
  const customPrimaryBtnStyle = {
    backgroundColor: activeCfg.primaryColor,
    color: btnText,
  };

  const quickPortals = PORTAL_DEFINITIONS.filter(
    (p) => p.id !== activeCfg.portalId && ['admin', 'client', 'billing', 'noc', 'field', 'reseller'].includes(p.id)
  ).slice(0, 5);

  return (
    <div
      className={`min-h-screen flex flex-col justify-center items-center px-4 sm:px-6 py-10 sm:py-14 relative ${
        isDark ? 'text-white' : 'text-[#1b221e]'
      }`}
      style={{
        backgroundColor: activeCfg.surfaceColor,
        backgroundImage: safeBg ? `url(${safeBg})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {safeBg && (
        <div
          className={`fixed inset-0 pointer-events-none ${
            isDark ? 'bg-slate-950/75' : 'bg-white/70 backdrop-blur-[2px]'
          }`}
        />
      )}
      <main
        className={`relative z-10 w-full ${
          isSplit
            ? 'max-w-[880px] grid grid-cols-1 md:grid-cols-12 rounded-2xl overflow-hidden border shadow-xl'
            : isWideView
              ? 'max-w-[560px]'
              : 'max-w-[420px]'
        } ${
          isCard && !isSplit
            ? `p-7 sm:p-8 rounded-2xl border shadow-lg ${
                isDark ? 'bg-slate-900/95 border-slate-700' : 'bg-white/95 border-[#d6dbd7]'
              }`
            : isSplit
              ? isDark
                ? 'bg-slate-900/95 border-slate-700'
                : 'bg-white/95 border-[#d6dbd7]'
              : ''
        }`}
      >
        {isSplit && (
          <section
            className="md:col-span-5 p-7 sm:p-8 flex flex-col justify-between gap-8"
            style={{ backgroundColor: activeCfg.primaryColor, color: btnText }}
          >
            <div className="flex items-center gap-3">
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt={activeCfg.brandName}
                  className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
                  <PortalIcon iconKey={activePortalDef.iconKey} className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeCfg.brandName}</div>
                <div className="text-[11px] opacity-80 truncate">{activePortalDef.nameNe}</div>
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-80">
                {activeCfg.tagline}
              </p>
              <h1
                className="text-3xl font-bold leading-tight tracking-tight"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                {activeCfg.heading}
              </h1>
              {activeCfg.subtitle && (
                <p className="text-sm opacity-90 leading-relaxed">{activeCfg.subtitle}</p>
              )}
            </div>
            <div className="space-y-2">
              {activeCfg.footerNote && (
                <p className="text-xs rounded-lg bg-black/10 px-3 py-2 leading-relaxed">
                  {activeCfg.footerNote}
                </p>
              )}
              {activeCfg.supportText && (
                <p className="text-xs opacity-80">{activeCfg.supportText}</p>
              )}
            </div>
          </section>
        )}

        <div className={`${isSplit ? 'md:col-span-7 p-7 sm:p-9' : ''} space-y-6`}>
        {/* Kicker + Editorial Serif Heading */}
        <header className="space-y-2">
          {!isSplit && (
            <div className="flex items-center gap-2.5 pb-1">
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt={activeCfg.brandName}
                  className="w-9 h-9 rounded-lg object-contain bg-white border border-black/10 shrink-0"
                />
              ) : (
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: activeCfg.primaryColor, color: btnText }}
                >
                  <PortalIcon iconKey={activePortalDef.iconKey} className="w-4.5 h-4.5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold tracking-wide truncate" style={{ color: activeCfg.accentColor }}>
                  {activeCfg.brandName}
                </div>
                <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-[#6f7872]'}`}>
                  {activePortalDef.nameNe}
                </div>
              </div>
            </div>
          )}
          <p
            className="text-[12px] font-semibold tracking-[0.14em] uppercase"
            style={{ color: activeCfg.accentColor }}
          >
            {pending2fa
              ? 'Security check'
              : view === 'forgot'
                ? 'Account recovery'
                : view === 'setup'
                  ? 'First-time setup'
                  : activeCfg.tagline || 'Welcome back'}
          </p>
          <h1
            className={`text-[28px] sm:text-[32px] leading-[1.15] font-bold tracking-[-0.02em] ${
              isDark ? 'text-white' : 'text-[#1b221e]'
            }`}
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            {pending2fa
              ? 'Verify your login'
              : view === 'forgot'
                ? 'Reset your access'
                : view === 'setup'
                  ? 'Create admin account'
                  : isSplit
                    ? `Sign in · ${activePortalDef.shortLabel}`
                    : activeCfg.heading}
          </h1>
          {!isSplit && view === 'login' && !pending2fa && activeCfg.subtitle && (
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}>
              {activeCfg.subtitle}
            </p>
          )}
        </header>

        {/* Newly Issued Replacement Recovery Key Banner */}
        {issuedRecoveryKey && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-950">
                  Save your one-time Recovery Key ({issuedRecoveryKey.username})
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  {issuedRecoveryKey.reason}. Store this safely; it will not be shown again.
                </p>
              </div>
              <button
                type="button"
                onClick={clearIssuedRecoveryKey}
                className="text-xs font-medium text-amber-900 hover:underline whitespace-nowrap cursor-pointer"
              >
                Hide
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-1.5 bg-white border border-amber-300 rounded font-mono text-xs font-semibold text-[#1b221e] select-all">
                {issuedRecoveryKey.key}
              </code>
              <button
                type="button"
                onClick={() => void copyRecoveryKey(issuedRecoveryKey.key)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded whitespace-nowrap cursor-pointer"
              >
                {copiedKey ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey ? 'Copied' : 'Copy key'}
              </button>
            </div>
          </div>
        )}

        {successNote && (
          <div className="px-4 py-3 bg-[#e9f4ef] border border-[#b8dccb] rounded-lg text-xs text-[#1c5243]">
            {successNote}
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-700"
          >
            {displayError}
          </div>
        )}

        {/* 1. TWO-FACTOR AUTH CHALLENGE */}
        {pending2fa ? (
          <form onSubmit={handleVerify2fa} className="space-y-5">
            <div className="flex items-start gap-3 text-sm text-[#4e5953]">
              <Smartphone className="w-5 h-5 mt-0.5 text-[#2a6254] shrink-0" />
              <p className="leading-relaxed">
                Enter the 6-digit authenticator code for{' '}
                <strong className="text-[#1b221e]">{pending2fa.displayName}</strong>, or use an 8-character backup code.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-2fa-code"
                className="block text-sm font-medium text-[#3f4a44]"
              >
                Verification code
              </label>
              <input
                id="login-2fa-code"
                type="text"
                inputMode="text"
                autoComplete="one-time-code"
                autoFocus
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                placeholder="123456 or A1B2-C3D4"
                className={`${INPUT_CLASS} font-mono tracking-widest`}
                required
              />
            </div>

            <button type="submit" disabled={busy} className={PRIMARY_BTN_CLASS}>
              {busy ? 'Verifying...' : 'Verify and sign in'}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  cancel2faChallenge();
                  setTwoFactorCode('');
                }}
                className="text-sm font-medium text-[#2a6254] hover:text-[#1d483d] cursor-pointer"
              >
                Back to sign in
              </button>
            </div>
          </form>
        ) : view === 'login' ? (
          /* 2. CUSTOMIZABLE SIGN-IN VIEW */
          <div className="space-y-5">
            {showPasswordForm && (backendAvailable && initialized ? (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-username"
                    className={`block text-sm font-medium ${isDark ? 'text-slate-200' : 'text-[#3f4a44]'}`}
                  >
                    Username
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    className={customInputClass}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className={`block text-sm font-medium ${isDark ? 'text-slate-200' : 'text-[#3f4a44]'}`}
                  >
                    Password
                  </label>
                  <PasswordField
                    id="login-password"
                    value={password}
                    onChange={setPassword}
                    autoComplete="current-password"
                    required
                    isDark={isDark}
                  />
                </div>

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      if (username) setForgotUsername(username);
                      setView('forgot');
                    }}
                    className="text-sm font-medium hover:underline cursor-pointer"
                    style={{ color: activeCfg.accentColor }}
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-[15px] font-semibold rounded-lg transition-opacity hover:opacity-90 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  style={customPrimaryBtnStyle}
                >
                  {busy ? 'Signing in...' : activeCfg.buttonLabel}
                </button>
              </form>
            ) : backendAvailable && !initialized ? (
              <div className="space-y-4">
                <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}>
                  Continue with Google to enter right away, or create a Super Admin username and password for your console.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setView('setup');
                  }}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-[15px] font-semibold rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
                  style={customPrimaryBtnStyle}
                >
                  Create admin login
                </button>
              </div>
            ) : (
              <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}>
                Continue with your Google account to access {activeCfg.brandName}.
              </p>
            ))}

            {/* OR Divider */}
            {showPasswordForm && showGoogleButton && (
              <div className="flex items-center gap-4 py-1">
                <div className={`flex-1 border-t ${isDark ? 'border-slate-700' : 'border-[#dde2de]'}`} />
                <span className={`text-xs font-medium tracking-wider ${isDark ? 'text-slate-400' : 'text-[#6f7872]'}`}>OR</span>
                <div className={`flex-1 border-t ${isDark ? 'border-slate-700' : 'border-[#dde2de]'}`} />
              </div>
            )}

            {/* Google Sign-In Button */}
            {showGoogleButton && (
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={googleBusy || busy}
                className={
                  isDark
                    ? 'w-full h-12 inline-flex items-center justify-center gap-2.5 px-5 text-[15px] font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer'
                    : GOOGLE_BTN_CLASS
                }
              >
                <GoogleMark />
                {googleBusy ? 'Connecting to Google...' : 'Continue with Google'}
              </button>
            )}

            {!isSplit && activeCfg.footerNote && (
              <div
                className={`text-xs rounded-lg px-3 py-2 border leading-relaxed ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-slate-300'
                    : 'bg-white/75 border-black/10 text-[#3f4a44]'
                }`}
              >
                {activeCfg.footerNote}
              </div>
            )}

            {/* Quiet Bottom Action Link */}
            <div className="pt-1 text-center">
              {backendAvailable && !initialized ? (
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setView('setup');
                  }}
                  className="text-sm font-medium text-[#2a6254] hover:text-[#1d483d] cursor-pointer"
                >
                  New to OptiRoute? Set up an admin account
                </button>
              ) : backendAvailable ? (
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    if (username) setForgotUsername(username);
                    setView('forgot');
                  }}
                  className="text-sm font-medium text-[#2a6254] hover:text-[#1d483d] cursor-pointer"
                >
                  Need help signing in? Reset credentials
                </button>
              ) : null}
            </div>
          </div>
        ) : view === 'setup' ? (
          /* 3. FIRST-TIME SUPER ADMIN SETUP */
          <form onSubmit={handleFirstRunSetup} className="space-y-4">
            <p className="text-sm text-[#4e5953] leading-relaxed">
              Create your local Super Admin username and password to manage OptiRoute Console and add staff operators.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="setup-admin-user"
                  className="block text-sm font-medium text-[#3f4a44]"
                >
                  Admin username
                </label>
                <input
                  id="setup-admin-user"
                  type="text"
                  value={setupUsername}
                  onChange={(e) => setSetupUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  className={`${INPUT_CLASS} font-mono`}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="setup-admin-name"
                  className="block text-sm font-medium text-[#3f4a44]"
                >
                  Display name
                </label>
                <input
                  id="setup-admin-name"
                  type="text"
                  value={setupDisplayName}
                  onChange={(e) => setSetupDisplayName(e.target.value)}
                  placeholder="Super Admin"
                  className={INPUT_CLASS}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="setup-admin-pass"
                  className="block text-sm font-medium text-[#3f4a44]"
                >
                  Password
                </label>
                <PasswordField
                  id="setup-admin-pass"
                  value={setupPassword}
                  onChange={setSetupPassword}
                  placeholder="Min 8 characters"
                  autoComplete="new-password"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="setup-admin-confirm"
                  className="block text-sm font-medium text-[#3f4a44]"
                >
                  Confirm password
                </label>
                <PasswordField
                  id="setup-admin-confirm"
                  value={setupConfirm}
                  onChange={setSetupConfirm}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || googleBusy}
              className={PRIMARY_BTN_CLASS}
            >
              <ShieldCheck className="w-4 h-4" />
              {busy ? 'Creating account...' : 'Create admin and sign in'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setView('login');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2a6254] hover:text-[#1d483d] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to sign in
              </button>
            </div>
          </form>
        ) : (
          /* 4. FORGOT PASSWORD & ACCOUNT RECOVERY */
          <div className="space-y-6">
            <p className="text-sm text-[#4e5953] leading-relaxed">
              Reset your password with your one-time Recovery Key, or verify with the workspace owner Google account (
              <span className="font-mono text-xs text-[#1b221e]">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) to set new Super Admin credentials.
              {envConfigured && (
                <>
                  {' '}
                  Environment-managed passwords are updated via{' '}
                  <span className="font-mono text-xs text-[#1b221e]">ADMIN_PASSWORD</span>.
                </>
              )}
            </p>

            {/* Option 1: Reset Password via Recovery Key */}
            {backendAvailable && (
              <form
                onSubmit={handleForgotWithKey}
                className="pt-5 border-t border-[#d6dbd7] space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1b221e]">
                  <KeyRound className="w-4 h-4 text-[#a36216]" />
                  Reset with Recovery Key
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="forgot-username"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      Username
                    </label>
                    <input
                      id="forgot-username"
                      type="text"
                      value={forgotUsername}
                      onChange={(e) => setForgotUsername(e.target.value)}
                      placeholder="admin"
                      autoComplete="username"
                      className={`${INPUT_CLASS} font-mono`}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="forgot-key"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      Recovery key
                    </label>
                    <input
                      id="forgot-key"
                      type="text"
                      value={forgotRecoveryKey}
                      onChange={(e) => setForgotRecoveryKey(e.target.value)}
                      placeholder="OR-XXXX-XXXX-XXXX-XXXX"
                      className={`${INPUT_CLASS} font-mono uppercase`}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="forgot-new-pass"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      New password
                    </label>
                    <PasswordField
                      id="forgot-new-pass"
                      value={forgotNewPassword}
                      onChange={setForgotNewPassword}
                      placeholder="Min 8 characters"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="forgot-confirm-pass"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      Confirm password
                    </label>
                    <PasswordField
                      id="forgot-confirm-pass"
                      value={forgotConfirmPassword}
                      onChange={setForgotConfirmPassword}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className={PRIMARY_BTN_CLASS}
                >
                  <RefreshCw className="w-4 h-4" />
                  Reset password
                </button>
              </form>
            )}

            {/* Option 2: Reset Super Admin via Owner Google Verification */}
            {backendAvailable && (
              <form
                onSubmit={handleOwnerGoogleReset}
                className="pt-5 border-t border-[#d6dbd7] space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1b221e]">
                  <ShieldCheck className="w-4 h-4 text-[#2a6254]" />
                  Owner Google verification reset
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="owner-reset-username"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      New admin username
                    </label>
                    <input
                      id="owner-reset-username"
                      type="text"
                      value={resetAdminUsername}
                      onChange={(e) => setResetAdminUsername(e.target.value)}
                      placeholder="superadmin"
                      autoComplete="username"
                      className={`${INPUT_CLASS} font-mono`}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="owner-reset-display"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      Display name
                    </label>
                    <input
                      id="owner-reset-display"
                      type="text"
                      value={resetAdminDisplayName}
                      onChange={(e) => setResetAdminDisplayName(e.target.value)}
                      placeholder="Super Admin"
                      className={INPUT_CLASS}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="owner-reset-pass"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      New password
                    </label>
                    <PasswordField
                      id="owner-reset-pass"
                      value={resetAdminPassword}
                      onChange={setResetAdminPassword}
                      placeholder="Min 8 characters"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="owner-reset-confirm"
                      className="block text-sm font-medium text-[#3f4a44]"
                    >
                      Confirm password
                    </label>
                    <PasswordField
                      id="owner-reset-confirm"
                      value={resetAdminConfirm}
                      onChange={setResetAdminConfirm}
                      placeholder="Repeat password"
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className={GOOGLE_BTN_CLASS}
                >
                  <GoogleMark />
                  Verify with Google &amp; reset admin
                </button>
              </form>
            )}

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setView('login');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2a6254] hover:text-[#1d483d] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to sign in
              </button>
            </div>
          </div>
        )}
        {activeCfg.showPortalLinks && onSelectPortal && (
          <nav
            aria-label="Connected field portals"
            className={`pt-4 border-t flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs ${
              isDark ? 'border-slate-700' : 'border-[#dde2de]'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectPortal('hub')}
              className="font-semibold hover:underline cursor-pointer"
              style={{ color: activeCfg.accentColor }}
            >
              All Portals Hub
            </button>
            {quickPortals.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPortal(p.id)}
                className={`hover:underline cursor-pointer ${
                  isDark ? 'text-slate-300' : 'text-[#4e5953]'
                }`}
              >
                {p.shortLabel}
              </button>
            ))}
          </nav>
        )}
        </div>
      </main>
      <footer
        className={`relative z-10 mt-8 pt-4 border-t w-full max-w-[640px] text-center space-y-1 ${
          isDark ? 'border-slate-800 text-slate-300' : 'border-[#dde2de]'
        }`}
      >
        {!isSplit && activeCfg.supportText && (
          <p className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-[#4e5953]'}`}>
            {activeCfg.supportText}
          </p>
        )}
        <p className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-[#3f4a44]'}`}>
          © {new Date().getFullYear()} Mitendra Prasai · Designed &amp; Owned by Mitendra Prasai · All Rights Reserved
        </p>
        <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-[#6f7872]'}`}>
          यो सफ्टवेयर मितेन्द्र प्रसाईले डिजाइन गरेको हो — सम्पूर्ण स्वामित्व मितेन्द्र प्रसाईमा निहित छ।
        </p>
      </footer>
    </div>
  );
}
