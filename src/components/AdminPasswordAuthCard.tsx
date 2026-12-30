import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../firebase';
import { ROLE_ORDER, RoleId, RolePolicy } from '../types/rbac';
import { ServerAdminAuthApi } from '../hooks/useServerAdminAuth';

export type AuthCardInitialMode = 'login' | 'forgot' | 'change' | '2fa' | 'operators';

interface AdminPasswordAuthCardProps {
  serverAuth: ServerAdminAuthApi;
  rolePolicies: Record<RoleId, RolePolicy>;
  initialMode?: AuthCardInitialMode;
  onCloseModal?: () => void;
}

interface PasswordInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  compact?: boolean;
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  required,
  compact,
}: PasswordInputProps) {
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
        className={`w-full pr-9 pl-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700 ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

export function AdminPasswordAuthCard({
  serverAuth,
  rolePolicies,
  initialMode = 'login',
  onCloseModal,
}: AdminPasswordAuthCardProps) {
  const {
    backendAvailable,
    loading,
    initialized,
    envConfigured,
    serverUser,
    serverOperators,
    issuedRecoveryKey,
    pending2fa,
    totpSetup,
    issuedBackupCodes,
    error,
    clearError,
    clearIssuedRecoveryKey,
    clearIssuedBackupCodes,
    cancel2faChallenge,
    cancel2faSetup,
    setupAdminAccount,
    loginWithPassword,
    verify2faLogin,
    logoutPasswordSession,
    changePassword,
    start2faSetup,
    confirmEnable2fa,
    disable2fa,
    forgotPasswordReset,
    resetSuperAdminViaGoogle,
    regenerateRecoveryKey,
    createServerOperator,
    adminResetOperatorPassword,
    adminResetOperator2fa,
    deleteServerOperator,
  } = serverAuth;

  // Signed-out mode: 'login' | 'forgot'
  const [signedOutTab, setSignedOutTab] = useState<'login' | 'forgot'>(
    initialMode === 'forgot' ? 'forgot' : 'login'
  );
  // Signed-in mode: 'change' | '2fa' | 'operators'
  const [signedInTab, setSignedInTab] = useState<'change' | '2fa' | 'operators'>(
    initialMode === 'operators'
      ? 'operators'
      : initialMode === '2fa'
        ? '2fa'
        : 'change'
  );

  // First-run setup form (Super Admin + optional initial Operator login)
  const [setupUsername, setSetupUsername] = useState('admin');
  const [setupDisplayName, setSetupDisplayName] = useState('Super Admin');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [includeInitialOp, setIncludeInitialOp] = useState(true);
  const [initOpUsername, setInitOpUsername] = useState('operator01');
  const [initOpDisplayName, setInitOpDisplayName] = useState('Field Operator');
  const [initOpPassword, setInitOpPassword] = useState('');
  const [initOpRole, setInitOpRole] = useState<RoleId>('field_technician');
  const [initialOpRecovery, setInitialOpRecovery] = useState<{
    username: string;
    key: string;
  } | null>(null);

  // Login & 2FA verification form
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [login2faCode, setLogin2faCode] = useState('');
  const [jumpToOperatorsAfterLogin, setJumpToOperatorsAfterLogin] = useState(false);

  // Forgot password form
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotRecoveryKey, setForgotRecoveryKey] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');

  // Owner Google-verified Super Admin username & password reset form
  const [resetAdminUsername, setResetAdminUsername] = useState('superadmin');
  const [resetAdminDisplayName, setResetAdminDisplayName] = useState('Super Admin');
  const [resetAdminPassword, setResetAdminPassword] = useState('');
  const [resetAdminConfirm, setResetAdminConfirm] = useState('');

  // Self-service change password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // 2FA Enrollment / Disable form
  const [setup2faCode, setSetup2faCode] = useState('');
  const [disable2faPassword, setDisable2faPassword] = useState('');
  const [disable2faCode, setDisable2faCode] = useState('');

  // Add staff username/password login form
  const [opUsername, setOpUsername] = useState('');
  const [opDisplayName, setOpDisplayName] = useState('');
  const [opPassword, setOpPassword] = useState('');
  const [opRole, setOpRole] = useState<RoleId>('field_technician');

  // Inline Super Admin reset for a specific operator
  const [resetTargetUsername, setResetTargetUsername] = useState<string | null>(null);
  const [resetTargetPassword, setResetTargetPassword] = useState('');

  // Feedback & clipboard state
  const [localError, setLocalError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedOpKey, setCopiedOpKey] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackups, setCopiedBackups] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialMode === 'forgot') {
      setSignedOutTab('forgot');
    } else if (initialMode === 'login') {
      setSignedOutTab('login');
    } else if (initialMode === 'operators') {
      setSignedInTab('operators');
    } else if (initialMode === '2fa') {
      setSignedInTab('2fa');
    } else if (initialMode === 'change') {
      setSignedInTab('change');
    }
  }, [initialMode]);

  useEffect(() => {
    if (serverUser && serverUser.role !== 'super_admin' && signedInTab === 'operators') {
      setSignedInTab('change');
    }
  }, [serverUser, signedInTab]);

  function resetMessages() {
    setLocalError(null);
    setSuccessNote(null);
    clearError();
  }

  async function copyValue(value: string, setter: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      window.setTimeout(() => setter(false), 2200);
    } catch {
      // Fallback: user can manually select the monospace code
    }
  }

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (setupPassword.length < 8) {
      setLocalError('Choose an Admin password with at least 8 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setLocalError('Admin passwords do not match.');
      return;
    }
    if (includeInitialOp) {
      if (initOpUsername.trim().length < 3) {
        setLocalError('Operator username must be at least 3 characters.');
        return;
      }
      if (initOpUsername.trim().toLowerCase() === setupUsername.trim().toLowerCase()) {
        setLocalError('Operator username must be different from the Admin username.');
        return;
      }
      if (initOpPassword.length < 8) {
        setLocalError('Operator password must be at least 8 characters.');
        return;
      }
    }

    setBusy(true);
    const result = await setupAdminAccount({
      username: setupUsername.trim(),
      password: setupPassword,
      displayName: setupDisplayName.trim() || 'Super Admin',
      ...(includeInitialOp
        ? {
            initialOperator: {
              username: initOpUsername.trim(),
              password: initOpPassword,
              displayName: initOpDisplayName.trim() || initOpUsername.trim(),
              role: initOpRole,
            },
          }
        : {}),
    });
    setBusy(false);
    if (result.ok) {
      setSetupPassword('');
      setSetupConfirm('');
      setInitOpPassword('');
      if (result.operatorUsername && result.operatorRecoveryKey) {
        setInitialOpRecovery({
          username: result.operatorUsername,
          key: result.operatorRecoveryKey,
        });
      }
      setSignedInTab('operators');
      setSuccessNote(
        result.operatorUsername
          ? `Super Admin "${setupUsername.trim()}" and Operator "${result.operatorUsername}" created and ready to log in. Save both one-time Recovery Keys below.`
          : 'Super Admin username & password saved on the server and signed in. Copy your one-time Recovery Key below, and add Staff Operator logins anytime.'
      );
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const outcome = await loginWithPassword(loginUsername.trim(), loginPassword);
    setBusy(false);
    if (outcome === 'authenticated') {
      setLoginPassword('');
      if (jumpToOperatorsAfterLogin) {
        setSignedInTab('operators');
        setJumpToOperatorsAfterLogin(false);
      }
      setSuccessNote('Signed in successfully.');
    } else if (outcome === '2fa_required') {
      setLoginPassword('');
      setLogin2faCode('');
    }
  }

  async function handleVerify2faSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const ok = await verify2faLogin(login2faCode.trim());
    setBusy(false);
    if (ok) {
      setLogin2faCode('');
      if (jumpToOperatorsAfterLogin) {
        setSignedInTab('operators');
        setJumpToOperatorsAfterLogin(false);
      }
      setSuccessNote('Two-Factor Authenticator verified. Signed in successfully.');
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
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
      setLoginUsername(targetUser);
      setSignedOutTab('login');
      setSuccessNote(
        `Password reset for "${targetUser}". Save your new replacement Recovery Key below, then sign in with your new password.`
      );
    }
  }

  async function handleOwnerResetSubmit(e: React.FormEvent) {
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
          `Please sign in with the workspace owner Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) to reset Super Admin credentials.`
        );
        setBusy(false);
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
        setSignedInTab('change');
        setSuccessNote(
          `Super Admin credentials reset to "${cleanedUsername}" and signed in. Save your new one-time Recovery Key shown above.`
        );
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setLocalError('Google verification popup was closed before completing sign-in.');
      } else {
        setLocalError('Could not complete Google verification. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (newPassword.length < 8) {
      setLocalError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setLocalError('New passwords do not match.');
      return;
    }
    setBusy(true);
    const ok = await changePassword(currentPassword, newPassword);
    setBusy(false);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessNote('Your password has been updated and other sessions were signed out.');
    }
  }

  async function handleStart2faSetup() {
    resetMessages();
    setBusy(true);
    await start2faSetup();
    setBusy(false);
  }

  async function handleConfirmEnable2fa(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const ok = await confirmEnable2fa(setup2faCode.trim());
    setBusy(false);
    if (ok) {
      setSetup2faCode('');
      setSuccessNote(
        'Two-Factor Authenticator is now active on your account. Save your 6 backup codes below in case you lose your phone.'
      );
    }
  }

  async function handleDisable2faSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    const ok = await disable2fa(disable2faPassword, disable2faCode.trim());
    setBusy(false);
    if (ok) {
      setDisable2faPassword('');
      setDisable2faCode('');
      setSuccessNote('Two-Factor Authenticator has been disabled for your account.');
    }
  }

  async function handleRegenerateRecoveryKey() {
    resetMessages();
    setBusy(true);
    const ok = await regenerateRecoveryKey();
    setBusy(false);
    if (ok) {
      setSuccessNote('Generated a fresh one-time Recovery Key. Any previous key is now invalid.');
    }
  }

  async function handleAddOperatorSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetMessages();
    if (opPassword.length < 8) {
      setLocalError('Staff password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    const createdUser = opUsername.trim();
    const ok = await createServerOperator({
      username: createdUser,
      password: opPassword,
      displayName: opDisplayName.trim() || createdUser,
      role: opRole,
    });
    setBusy(false);
    if (ok) {
      setOpUsername('');
      setOpDisplayName('');
      setOpPassword('');
      setSuccessNote(
        `Staff login "${createdUser}" created. Share their one-time Recovery Key securely; they can also enable optional 2FA once signed in.`
      );
    }
  }

  async function handleAdminResetOperatorSubmit(e: React.FormEvent, username: string) {
    e.preventDefault();
    resetMessages();
    if (resetTargetPassword.length < 8) {
      setLocalError('New operator password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    const ok = await adminResetOperatorPassword(username, resetTargetPassword);
    setBusy(false);
    if (ok) {
      setResetTargetUsername(null);
      setResetTargetPassword('');
      setSuccessNote(
        `Password reset for operator "${username}" and old sessions signed out. Save or share their replacement Recovery Key below.`
      );
    }
  }

  async function handleAdminReset2fa(username: string) {
    resetMessages();
    setBusy(true);
    const ok = await adminResetOperator2fa(username);
    setBusy(false);
    if (ok) {
      setSuccessNote(`Two-Factor Authentication disabled for operator "${username}".`);
    }
  }

  if (loading) {
    return (
      <section className="border border-slate-200 bg-white rounded-lg p-6 text-xs text-slate-500">
        Checking dashboard login status...
      </section>
    );
  }

  if (!backendAvailable) {
    return (
      <section className="border border-slate-200 bg-white rounded-lg p-6 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="w-4 h-4 text-slate-500" />
            Dashboard Username &amp; Password Login
          </div>
          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close login modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          You are viewing a static build without the Node authentication server. Sign in using{' '}
          <strong>Google Sign-In (Cloud Sync)</strong> in the Admin Panel, or start the app with{' '}
          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">npm run dev</span> to enable server-verified username, password, and Two-Factor Authenticator login.
        </p>
      </section>
    );
  }

  const displayErr = localError || error;

  const recoveryBanner =
    issuedRecoveryKey || initialOpRecovery ? (
      <div className="bg-amber-50 border-b border-amber-200 divide-y divide-amber-200/80">
        {issuedRecoveryKey && (
          <div className="px-6 py-4 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-950">
                  Save One-Time Recovery Key for &ldquo;{issuedRecoveryKey.username}&rdquo;
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  {issuedRecoveryKey.reason}. This key is shown only once and is required for Forgot Password recovery.
                </p>
              </div>
              <button
                type="button"
                onClick={clearIssuedRecoveryKey}
                className="text-[11px] font-medium text-amber-900 hover:text-amber-950 underline cursor-pointer"
              >
                I Saved It — Hide
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-1.5 bg-white border border-amber-300 rounded font-mono text-xs font-semibold text-slate-900 select-all">
                {issuedRecoveryKey.key}
              </code>
              <button
                type="button"
                onClick={() => void copyValue(issuedRecoveryKey.key, setCopiedKey)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded cursor-pointer"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey ? 'Copied' : 'Copy Key'}
              </button>
            </div>
          </div>
        )}

        {initialOpRecovery && (
          <div className="px-6 py-4 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-950">
                  Save One-Time Recovery Key for Operator &ldquo;{initialOpRecovery.username}&rdquo;
                </div>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Share this key securely with the operator for Forgot Password recovery. Shown once only.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInitialOpRecovery(null)}
                className="text-[11px] font-medium text-amber-900 hover:text-amber-950 underline cursor-pointer"
              >
                I Saved It — Hide
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="px-3 py-1.5 bg-white border border-amber-300 rounded font-mono text-xs font-semibold text-slate-900 select-all">
                {initialOpRecovery.key}
              </code>
              <button
                type="button"
                onClick={() => void copyValue(initialOpRecovery.key, setCopiedOpKey)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded cursor-pointer"
              >
                {copiedOpKey ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedOpKey ? 'Copied' : 'Copy Operator Key'}
              </button>
            </div>
          </div>
        )}
      </div>
    ) : null;

  const backupCodesBanner = issuedBackupCodes ? (
    <div className="px-6 py-4 bg-emerald-50 border-b border-emerald-200 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-emerald-950">
            Save Your 6 One-Time 2FA Backup Codes ({issuedBackupCodes.username})
          </div>
          <p className="text-[11px] text-emerald-800 mt-0.5">
            If you lose access to your Authenticator app, each code below can be used once to sign in. They will not be shown again.
          </p>
        </div>
        <button
          type="button"
          onClick={clearIssuedBackupCodes}
          className="text-[11px] font-medium text-emerald-900 hover:text-emerald-950 underline cursor-pointer"
        >
          I Saved Them — Hide
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
        {issuedBackupCodes.codes.map((c) => (
          <code
            key={c}
            className="px-2.5 py-1.5 bg-white border border-emerald-300 rounded font-mono text-xs font-semibold text-slate-900 text-center select-all"
          >
            {c}
          </code>
        ))}
      </div>
      <button
        type="button"
        onClick={() =>
          void copyValue(issuedBackupCodes.codes.join('\n'), setCopiedBackups)
        }
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-950 bg-white border border-emerald-300 hover:bg-emerald-100 rounded cursor-pointer"
      >
        {copiedBackups ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
        {copiedBackups ? 'Backup Codes Copied' : 'Copy All 6 Backup Codes'}
      </button>
    </div>
  ) : null;

  // Case 1: First-run one-time Admin & Operator Setup (no env password and not yet claimed)
  if (!initialized && !serverUser) {
    return (
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <KeyRound className="w-4 h-4 text-red-700" />
              Create Admin Panel &amp; Operator Username / Password to Login
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Create your Super Admin login and (optionally) your first Staff Operator login in one step. Passwords are salted and hashed on the server, with one-time Recovery Keys and optional 2FA Authenticator.
            </p>
          </div>
          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSetupSubmit} className="p-6 space-y-5">
          {/* Section A: Super Admin Account */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-red-700" />
              1. Super Admin Panel Account (Full Access)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Admin Username
                </label>
                <input
                  type="text"
                  value={setupUsername}
                  onChange={(e) => setSetupUsername(e.target.value)}
                  placeholder="admin"
                  autoComplete="username"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={setupDisplayName}
                  onChange={(e) => setSetupDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Admin Password (min 8 chars)
                </label>
                <PasswordInput
                  value={setupPassword}
                  onChange={setSetupPassword}
                  placeholder="Create strong password"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Confirm Admin Password
                </label>
                <PasswordInput
                  value={setupConfirm}
                  onChange={setSetupConfirm}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
          </div>

          {/* Section B: Optional First Staff Operator Account */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInitialOp}
                onChange={(e) => setIncludeInitialOp(e.target.checked)}
                className="w-4 h-4 accent-red-700 rounded cursor-pointer"
              />
              <UserPlus className="w-4 h-4 text-slate-600" />
              2. Also Create First Operator Username &amp; Password Login Now
            </label>

            {includeInitialOp && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Operator Username
                  </label>
                  <input
                    type="text"
                    value={initOpUsername}
                    onChange={(e) => setInitOpUsername(e.target.value)}
                    placeholder="operator01"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    required={includeInitialOp}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Operator Name
                  </label>
                  <input
                    type="text"
                    value={initOpDisplayName}
                    onChange={(e) => setInitOpDisplayName(e.target.value)}
                    placeholder="Field Operator"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    required={includeInitialOp}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Operator Password (min 8 chars)
                  </label>
                  <PasswordInput
                    value={initOpPassword}
                    onChange={setInitOpPassword}
                    placeholder="Set operator password"
                    autoComplete="new-password"
                    required={includeInitialOp}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Operator Role Privilege
                  </label>
                  <select
                    value={initOpRole}
                    onChange={(e) => setInitOpRole(e.target.value as RoleId)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {ROLE_ORDER.map((rId) => (
                      <option key={rId} value={rId}>
                        {rolePolicies[rId].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Tip: You can add more staff logins anytime after signing in, or configure{' '}
              <span className="font-mono">ADMIN_USERNAME</span> / <span className="font-mono">ADMIN_PASSWORD</span> in Settings &rarr; Secrets.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {includeInitialOp
                ? 'Create Admin & Operator Logins & Sign In'
                : 'Create Admin Account & Sign In'}
            </button>
          </div>
        </form>
      </section>
    );
  }

  // Case 2: Initialized, waiting for Username & Password Sign-In (with 2FA step + Forgot Password tab)
  if (!serverUser) {
    return (
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <KeyRound className="w-4 h-4 text-red-700" />
              Admin Panel &amp; Operator Username / Password Login
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Sign in with your username and password (plus optional 2FA Authenticator), or reset a forgotten password with your Recovery Key
              {envConfigured ? ' (server environment secrets active).' : '.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!pending2fa && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setSignedOutTab('login');
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    signedOutTab === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    if (loginUsername && !forgotUsername) {
                      setForgotUsername(loginUsername);
                    }
                    setSignedOutTab('forgot');
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    signedOutTab === 'forgot'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Forgot Password
                </button>
              </div>
            )}

            {onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close login modal"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {recoveryBanner}

        {successNote && (
          <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800">
            {successNote}
          </div>
        )}

        {/* Step 2: 2FA Verification Challenge */}
        {pending2fa ? (
          <form onSubmit={handleVerify2faSubmit} className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-slate-100 rounded-md text-slate-700 shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Two-Factor Authenticator Required for {pending2fa.displayName} ({pending2fa.username})
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Open Google Authenticator, Microsoft Authenticator, or Authy and enter your 6-digit code — or enter one of your 8-character backup codes (XXXX-XXXX).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  6-Digit Authenticator Code or Backup Code
                </label>
                <input
                  type="text"
                  inputMode="text"
                  autoComplete="one-time-code"
                  autoFocus
                  value={login2faCode}
                  onChange={(e) => setLogin2faCode(e.target.value)}
                  placeholder="123456 or A1B2-C3D4"
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    cancel2faChallenge();
                    setLogin2faCode('');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  Verify &amp; Sign In
                </button>
              </div>
            </div>

            {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}
          </form>
        ) : signedOutTab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin or operator username"
                  autoComplete="username"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      if (loginUsername) setForgotUsername(loginUsername);
                      setSignedOutTab('forgot');
                    }}
                    className="text-[11px] font-medium text-red-700 hover:text-red-900 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <PasswordInput
                  value={loginPassword}
                  onChange={setLoginPassword}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  Sign In to Dashboard
                </button>
              </div>
            </div>

            {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={jumpToOperatorsAfterLogin}
                  onChange={(e) => setJumpToOperatorsAfterLogin(e.target.checked)}
                  className="w-3.5 h-3.5 accent-red-700 rounded cursor-pointer"
                />
                Open <strong>Create Staff Operator Login</strong> tab immediately after Super Admin sign-in
              </label>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setSignedOutTab('forgot');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Super Admin Username &amp; Password
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-6">
            {displayErr && (
              <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-md text-xs font-medium text-red-700">
                {displayErr}
              </div>
            )}

            {/* Option 1: Reset Password via Single-Use Recovery Key */}
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Option 1 — Reset Password with One-Time Recovery Key
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Use your saved <span className="font-mono">OR-XXXX-XXXX-XXXX-XXXX</span> recovery key to set a new password for any local account.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Account Username
                  </label>
                  <input
                    type="text"
                    value={forgotUsername}
                    onChange={(e) => setForgotUsername(e.target.value)}
                    placeholder="admin or tech01"
                    autoComplete="username"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    One-Time Recovery Key
                  </label>
                  <input
                    type="text"
                    value={forgotRecoveryKey}
                    onChange={(e) => setForgotRecoveryKey(e.target.value)}
                    placeholder="OR-XXXX-XXXX-XXXX-XXXX"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    New Password (min 8 chars)
                  </label>
                  <PasswordInput
                    value={forgotNewPassword}
                    onChange={setForgotNewPassword}
                    placeholder="Enter new password"
                    autoComplete="new-password"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Confirm New Password
                  </label>
                  <PasswordInput
                    value={forgotConfirmPassword}
                    onChange={setForgotConfirmPassword}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-slate-500 max-w-xl">
                  Staff operators who lost their Recovery Key can ask a Super Admin to reset their password from{' '}
                  <strong>Staff Operator Logins</strong>.
                </p>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reset Password with Key
                </button>
              </div>
            </form>

            {/* Option 2: Reset Super Admin Username & Password via Owner Google Verification */}
            <form
              onSubmit={handleOwnerResetSubmit}
              className="pt-5 border-t border-slate-200 space-y-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-red-700" />
                  Option 2 — Reset Super Admin Username &amp; Password (Owner Google Verification)
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Forgot your Super Admin username, password, or Recovery Key? Verify your workspace owner Google account (
                  <span className="font-mono text-slate-800">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) to set a brand-new Super Admin username, password, and replacement Recovery Key immediately.
                  {envConfigured && (
                    <>
                      {' '}
                      Because <span className="font-mono">ADMIN_PASSWORD</span> is configured in{' '}
                      <strong>Settings &rarr; Secrets</strong>, pick a fresh username such as{' '}
                      <span className="font-mono">superadmin</span> below (or update/remove{' '}
                      <span className="font-mono">ADMIN_PASSWORD</span> in Settings &rarr; Secrets).
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    New Super Admin Username
                  </label>
                  <input
                    type="text"
                    value={resetAdminUsername}
                    onChange={(e) => setResetAdminUsername(e.target.value)}
                    placeholder="superadmin"
                    autoComplete="username"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={resetAdminDisplayName}
                    onChange={(e) => setResetAdminDisplayName(e.target.value)}
                    placeholder="Super Admin"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    New Password (min 8 chars)
                  </label>
                  <PasswordInput
                    value={resetAdminPassword}
                    onChange={setResetAdminPassword}
                    placeholder="Create new password"
                    autoComplete="new-password"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Confirm New Password
                  </label>
                  <PasswordInput
                    value={resetAdminConfirm}
                    onChange={setResetAdminConfirm}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setSignedOutTab('login');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify with Google &amp; Reset Super Admin
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    );
  }

  // Case 3: Signed in with Username & Password (Change Password, Optional 2FA Authenticator, & Staff Operator Management)
  return (
    <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            Signed In as {serverUser.displayName} ({serverUser.username})
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Active Role: <strong>{rolePolicies[serverUser.role]?.label ?? serverUser.role}</strong> · 2FA Authenticator:{' '}
            <strong className={serverUser.totpEnabled ? 'text-emerald-700' : 'text-slate-700'}>
              {serverUser.totpEnabled ? 'Enabled' : 'Optional (Off)'}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              resetMessages();
              void logoutPasswordSession();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out / Switch User
          </button>

          {onCloseModal && (
            <button
              type="button"
              onClick={onCloseModal}
              className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {recoveryBanner}
      {backupCodesBanner}

      {successNote && (
        <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800">
          {successNote}
        </div>
      )}

      {/* Inner Tabs for Signed-In Account Management */}
      <div className="px-6 pt-4 border-b border-slate-200 flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => {
            resetMessages();
            setSignedInTab('change');
          }}
          className={`pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            signedInTab === 'change'
              ? 'border-red-700 text-red-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Change Password &amp; Recovery Key
        </button>

        <button
          type="button"
          onClick={() => {
            resetMessages();
            setSignedInTab('2fa');
          }}
          className={`inline-flex items-center gap-1.5 pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            signedInTab === '2fa'
              ? 'border-red-700 text-red-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          Two-Factor Authenticator (2FA)
        </button>

        {serverUser.role === 'super_admin' && (
          <button
            type="button"
            onClick={() => {
              resetMessages();
              setSignedInTab('operators');
            }}
            className={`pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              signedInTab === 'operators'
                ? 'border-red-700 text-red-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Staff Operator Logins ({serverOperators.length})
          </button>
        )}
      </div>

      {/* Signed-In Tab 1: Change Password & Recovery Key */}
      {signedInTab === 'change' && (
        <div className="p-6 space-y-6">
          {serverUser.envManaged ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                Environment-Managed Super Admin Account
              </div>
              <p>
                This account is configured via server environment variables (
                <span className="font-mono">ADMIN_USERNAME</span> /{' '}
                <span className="font-mono">ADMIN_PASSWORD</span>). To change or reset its password, update{' '}
                <span className="font-mono">ADMIN_PASSWORD</span> in Settings &rarr; Secrets and restart the server. You can still enable optional Two-Factor Authenticator under the <strong>Two-Factor Authenticator (2FA)</strong> tab.
              </p>
            </div>
          ) : (
            <>
              <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Lock className="w-4 h-4 text-slate-500" />
                  Change Password for {serverUser.username}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Current Password
                    </label>
                    <PasswordInput
                      value={currentPassword}
                      onChange={setCurrentPassword}
                      placeholder="Current password"
                      autoComplete="current-password"
                      compact
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      New Password (min 8 chars)
                    </label>
                    <PasswordInput
                      value={newPassword}
                      onChange={setNewPassword}
                      placeholder="New password"
                      autoComplete="new-password"
                      compact
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Confirm New Password
                    </label>
                    <PasswordInput
                      value={confirmNewPassword}
                      onChange={setConfirmNewPassword}
                      placeholder="Repeat new password"
                      autoComplete="new-password"
                      compact
                      required
                    />
                  </div>

                  <div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                    >
                      Update Password
                    </button>
                  </div>
                </div>

                {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}
              </form>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Forgot Password Recovery Key
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Generate a fresh single-use Recovery Key if you misplaced your previous one. Store it safely offline.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRegenerateRecoveryKey()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Generate New Recovery Key
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Signed-In Tab 2: Optional Two-Factor Authenticator (TOTP QR & Backup Codes) */}
      {signedInTab === '2fa' && (
        <div className="p-6 space-y-5">
          {!serverUser.totpEnabled ? (
            !totpSetup ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-xl space-y-1">
                  <div className="text-sm font-semibold text-slate-900">
                    Optional Two-Factor Authenticator App (TOTP)
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Protect your login with a rotating 6-digit code from <strong>Google Authenticator</strong>,{' '}
                    <strong>Microsoft Authenticator</strong>, or <strong>Authy</strong>. This option is completely user-controlled — you can turn it on or off anytime.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart2faSetup()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Enable Authenticator App (2FA)
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-4 flex flex-col items-center p-4 bg-slate-50 border border-slate-200 rounded-md">
                  <img
                    src={totpSetup.qrDataUrl}
                    alt="Scan QR code with your Authenticator app"
                    className="w-44 h-44 bg-white p-2 rounded border border-slate-200"
                  />
                  <div className="text-[11px] text-slate-500 mt-2 text-center">
                    Scan with Google / Microsoft Authenticator
                  </div>
                </div>

                <form onSubmit={handleConfirmEnable2fa} className="md:col-span-8 space-y-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Step 1: Scan QR Code or Enter Setup Key Manually
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Can&apos;t scan the QR code? Choose &ldquo;Enter a setup key&rdquo; (Time-based / TOTP, 30s) in your authenticator app and paste this secret:
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code className="px-3 py-1.5 bg-slate-100 border border-slate-200 rounded font-mono text-xs font-semibold text-slate-900 select-all">
                        {totpSetup.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyValue(totpSetup.secret, setCopiedSecret)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                      >
                        {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedSecret ? 'Copied' : 'Copy Key'}
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div className="text-sm font-semibold text-slate-900">
                      Step 2: Enter the 6-Digit Code to Activate
                    </div>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="w-52">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          6-Digit Authenticator Code
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={setup2faCode}
                          onChange={(e) => setSetup2faCode(e.target.value)}
                          placeholder="000000"
                          className="w-full px-3 py-2 text-sm font-mono tracking-widest border border-slate-300 rounded-md"
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md cursor-pointer"
                      >
                        Verify &amp; Activate 2FA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          cancel2faSetup();
                          setSetup2faCode('');
                        }}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>

                  {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}
                </form>
              </div>
            )
          ) : (
            <div className="space-y-5">
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-md text-xs text-emerald-900">
                <strong>Two-Factor Authenticator is active for {serverUser.username}.</strong> Next time you sign in, you will enter your username &amp; password followed by a 6-digit code from your Authenticator app (or one of your backup codes).
              </div>

              <form onSubmit={handleDisable2faSubmit} className="space-y-3 pt-2 border-t border-slate-200">
                <div className="text-xs font-semibold text-slate-900">
                  Disable Two-Factor Authenticator
                </div>
                <p className="text-[11px] text-slate-500">
                  Verify your password and a current 6-digit authenticator code (or backup code) to turn off 2FA.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Current Password
                    </label>
                    <PasswordInput
                      value={disable2faPassword}
                      onChange={setDisable2faPassword}
                      placeholder="Current password"
                      autoComplete="current-password"
                      compact
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      6-Digit Code or Backup Code
                    </label>
                    <input
                      type="text"
                      value={disable2faCode}
                      onChange={(e) => setDisable2faCode(e.target.value)}
                      placeholder="123456 or XXXX-XXXX"
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                      required
                    />
                  </div>
                  <div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full px-4 py-2 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                    >
                      Disable 2FA
                    </button>
                  </div>
                </div>
                {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}
              </form>
            </div>
          )}
        </div>
      )}

      {/* Signed-In Tab 3: Super Admin Staff Operator Logins, Password Resets & 2FA Resets */}
      {signedInTab === 'operators' && serverUser.role === 'super_admin' && (
        <div className="p-6 space-y-6">
          <form onSubmit={handleAddOperatorSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <UserPlus className="w-4 h-4 text-slate-500" />
              Create Staff Username &amp; Password Login
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  value={opUsername}
                  onChange={(e) => setOpUsername(e.target.value)}
                  placeholder="tech01"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={opDisplayName}
                  onChange={(e) => setOpDisplayName(e.target.value)}
                  placeholder="Field Installer"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password (min 8 chars)
                </label>
                <PasswordInput
                  value={opPassword}
                  onChange={setOpPassword}
                  placeholder="Set password"
                  autoComplete="new-password"
                  compact
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Role Privilege
                </label>
                <select
                  value={opRole}
                  onChange={(e) => setOpRole(e.target.value as RoleId)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {ROLE_ORDER.map((rId) => (
                    <option key={rId} value={rId}>
                      {rolePolicies[rId].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Login
                </button>
              </div>
            </div>

            {displayErr && <p className="text-xs font-medium text-red-700">{displayErr}</p>}
          </form>

          {serverOperators.length > 0 && (
            <div className="pt-4 border-t border-slate-200 overflow-x-auto">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Active Username/Password Accounts ({serverOperators.length})
              </div>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Username</th>
                    <th className="py-2 px-4">Name</th>
                    <th className="py-2 px-4">Role</th>
                    <th className="py-2 px-4">2FA Status</th>
                    <th className="py-2 pl-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {serverOperators.map((op) => {
                    const isResetting = resetTargetUsername === op.username;
                    return (
                      <tr key={op.username}>
                        <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                          {op.username}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{op.displayName}</td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {rolePolicies[op.role]?.label ?? op.role}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={
                              op.totpEnabled
                                ? 'text-emerald-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {op.totpEnabled ? '2FA Enabled' : 'Off'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-4 text-right whitespace-nowrap">
                          {isResetting ? (
                            <form
                              onSubmit={(e) => void handleAdminResetOperatorSubmit(e, op.username)}
                              className="inline-flex flex-wrap items-center justify-end gap-2"
                            >
                              <div className="w-44 text-left">
                                <PasswordInput
                                  value={resetTargetPassword}
                                  onChange={setResetTargetPassword}
                                  placeholder="New password (8+)"
                                  autoComplete="new-password"
                                  compact
                                  required
                                />
                              </div>
                              <button
                                type="submit"
                                disabled={busy}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTargetUsername(null);
                                  setResetTargetPassword('');
                                }}
                                className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </form>
                          ) : (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  resetMessages();
                                  setResetTargetUsername(op.username);
                                  setResetTargetPassword('');
                                }}
                                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950 font-medium cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                Reset Password
                              </button>
                              {op.totpEnabled && (
                                <button
                                  type="button"
                                  onClick={() => void handleAdminReset2fa(op.username)}
                                  className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 font-medium cursor-pointer"
                                >
                                  <Smartphone className="w-3.5 h-3.5" />
                                  Reset 2FA
                                </button>
                              )}
                              {op.username === serverUser.username ? (
                                <span className="text-slate-400">Current Session</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void deleteServerOperator(op.username)}
                                  className="inline-flex items-center gap-1 text-red-700 hover:text-red-900 font-medium cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Remove
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
