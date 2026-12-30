import { useCallback, useEffect, useState } from 'react';
import { RoleId } from '../types/rbac';

export interface ServerAuthUser {
  username: string;
  displayName: string;
  role: RoleId;
  envManaged?: boolean;
  totpEnabled?: boolean;
}

export interface ServerOperatorItem {
  username: string;
  displayName: string;
  role: RoleId;
  active: boolean;
  totpEnabled?: boolean;
  createdAt: string;
}

export interface IssuedRecoveryKey {
  username: string;
  key: string;
  reason: string;
}

export interface Pending2faState {
  challengeToken: string;
  username: string;
  displayName: string;
}

export interface TotpSetupData {
  secret: string;
  otpauthUri: string;
  qrDataUrl: string;
  issuer: string;
  accountName: string;
}

export interface IssuedBackupCodes {
  username: string;
  codes: string[];
}

export function useServerAdminAuth() {
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  // Bearer token, 2FA challenge, recovery keys & backup codes stay strictly in React memory
  const [bearerToken, setBearerToken] = useState<string | null>(null);
  const [serverUser, setServerUser] = useState<ServerAuthUser | null>(null);
  const [serverOperators, setServerOperators] = useState<ServerOperatorItem[]>([]);
  const [issuedRecoveryKey, setIssuedRecoveryKey] = useState<IssuedRecoveryKey | null>(null);
  const [pending2fa, setPending2fa] = useState<Pending2faState | null>(null);
  const [totpSetup, setTotpSetup] = useState<TotpSetupData | null>(null);
  const [issuedBackupCodes, setIssuedBackupCodes] = useState<IssuedBackupCodes | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);
  const clearIssuedRecoveryKey = useCallback(() => setIssuedRecoveryKey(null), []);
  const clearIssuedBackupCodes = useCallback(() => setIssuedBackupCodes(null), []);
  const cancel2faChallenge = useCallback(() => {
    setPending2fa(null);
    setError(null);
  }, []);
  const cancel2faSetup = useCallback(() => {
    setTotpSetup(null);
    setError(null);
  }, []);

  const fetchOperators = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/admin-auth/operators', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { operators?: ServerOperatorItem[] };
      if (Array.isArray(data.operators)) {
        setServerOperators(data.operators);
      }
    } catch {
      // Ignore transient network failures
    }
  }, []);

  const refreshStatus = useCallback(
    async (tokenOverride?: string | null) => {
      const token = tokenOverride !== undefined ? tokenOverride : bearerToken;
      try {
        const res = await fetch('/api/admin-auth/status', {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          setBackendAvailable(false);
          setLoading(false);
          return;
        }
        const data = (await res.json()) as {
          initialized: boolean;
          envConfigured: boolean;
          authenticated: boolean;
          user: ServerAuthUser | null;
        };
        setBackendAvailable(true);
        setInitialized(Boolean(data.initialized));
        setEnvConfigured(Boolean(data.envConfigured));
        if (data.authenticated && data.user) {
          setServerUser(data.user);
          if (data.user.role === 'super_admin' && token) {
            void fetchOperators(token);
          }
        } else {
          setServerUser(null);
          setServerOperators([]);
        }
      } catch {
        setBackendAvailable(false);
      } finally {
        setLoading(false);
      }
    },
    [bearerToken, fetchOperators]
  );

  useEffect(() => {
    void refreshStatus(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setupAdminAccount(input: {
    username: string;
    password: string;
    displayName: string;
    initialOperator?: {
      username: string;
      password: string;
      displayName: string;
      role: RoleId;
    };
  }): Promise<{ ok: boolean; operatorUsername?: string; operatorRecoveryKey?: string }> {
    setError(null);
    try {
      const res = await fetch('/api/admin-auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: ServerAuthUser;
        recoveryKey?: string;
        initialOperator?: {
          username: string;
          displayName: string;
          role: RoleId;
          recoveryKey: string;
        };
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Could not create Admin account.');
        return { ok: false };
      }
      setBearerToken(data.token);
      setServerUser(data.user);
      setInitialized(true);
      if (data.recoveryKey) {
        setIssuedRecoveryKey({
          username: data.user.username,
          key: data.recoveryKey,
          reason: data.initialOperator
            ? `Initial Super Admin setup (Operator "${data.initialOperator.username}" also created)`
            : 'Initial Super Admin account setup',
        });
      }
      await fetchOperators(data.token);
      return {
        ok: true,
        operatorUsername: data.initialOperator?.username,
        operatorRecoveryKey: data.initialOperator?.recoveryKey,
      };
    } catch {
      setError('Unable to reach local auth server.');
      return { ok: false };
    }
  }

  async function loginWithPassword(
    username: string,
    password: string
  ): Promise<'authenticated' | '2fa_required' | 'failed'> {
    setError(null);
    try {
      const res = await fetch('/api/admin-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await res.json()) as {
        requires2fa?: boolean;
        challengeToken?: string;
        username?: string;
        displayName?: string;
        token?: string;
        user?: ServerAuthUser;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Invalid username or password.');
        return 'failed';
      }
      if (data.requires2fa && data.challengeToken && data.username) {
        setPending2fa({
          challengeToken: data.challengeToken,
          username: data.username,
          displayName: data.displayName || data.username,
        });
        return '2fa_required';
      }
      if (!data.token || !data.user) {
        setError(data.error || 'Invalid username or password.');
        return 'failed';
      }
      setPending2fa(null);
      setBearerToken(data.token);
      setServerUser(data.user);
      if (data.user.role === 'super_admin') {
        await fetchOperators(data.token);
      } else {
        setServerOperators([]);
      }
      return 'authenticated';
    } catch {
      setError('Unable to reach local auth server.');
      return 'failed';
    }
  }

  async function verify2faLogin(code: string): Promise<boolean> {
    setError(null);
    if (!pending2fa) {
      setError('No active two-factor verification challenge.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/login/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: pending2fa.challengeToken,
          code,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: ServerAuthUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Invalid authenticator code.');
        if (res.status === 401 && data.error?.toLowerCase().includes('again')) {
          setPending2fa(null);
        }
        return false;
      }
      setPending2fa(null);
      setBearerToken(data.token);
      setServerUser(data.user);
      if (data.user.role === 'super_admin') {
        await fetchOperators(data.token);
      } else {
        setServerOperators([]);
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function logoutPasswordSession(): Promise<void> {
    setError(null);
    const currentToken = bearerToken;
    setBearerToken(null);
    setServerUser(null);
    setServerOperators([]);
    setIssuedRecoveryKey(null);
    setPending2fa(null);
    setTotpSetup(null);
    setIssuedBackupCodes(null);
    if (currentToken) {
      try {
        await fetch('/api/admin-auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  }

  async function changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Sign in first to change your password.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not change password.');
        return false;
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function start2faSetup(): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Sign in first to enable Two-Factor Authentication.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/2fa/setup', {
        method: 'POST',
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      const data = (await res.json()) as Partial<TotpSetupData> & { error?: string };
      if (
        !res.ok ||
        !data.secret ||
        !data.qrDataUrl ||
        !data.qrDataUrl.startsWith('data:image/png;base64,')
      ) {
        setError(data.error || 'Could not start Two-Factor Authentication setup.');
        return false;
      }
      setTotpSetup({
        secret: data.secret,
        otpauthUri: data.otpauthUri || '',
        qrDataUrl: data.qrDataUrl,
        issuer: data.issuer || 'OptiRoute Console',
        accountName: data.accountName || serverUser?.username || 'user',
      });
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function confirmEnable2fa(code: string): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Sign in first to enable Two-Factor Authentication.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/2fa/enable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        totpEnabled?: boolean;
        backupCodes?: string[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not verify authenticator code.');
        return false;
      }
      setTotpSetup(null);
      setServerUser((prev) => (prev ? { ...prev, totpEnabled: true } : prev));
      if (Array.isArray(data.backupCodes) && data.backupCodes.length > 0 && serverUser) {
        setIssuedBackupCodes({
          username: serverUser.username,
          codes: data.backupCodes,
        });
      }
      if (serverUser?.role === 'super_admin') {
        await fetchOperators(bearerToken);
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function disable2fa(currentPassword: string, code: string): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Sign in first to disable Two-Factor Authentication.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/2fa/disable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({ currentPassword, code }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not disable Two-Factor Authentication.');
        return false;
      }
      setTotpSetup(null);
      setIssuedBackupCodes(null);
      setServerUser((prev) => (prev ? { ...prev, totpEnabled: false } : prev));
      if (serverUser?.role === 'super_admin') {
        await fetchOperators(bearerToken);
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function forgotPasswordReset(
    username: string,
    recoveryKey: string,
    newPassword: string
  ): Promise<boolean> {
    setError(null);
    try {
      const res = await fetch('/api/admin-auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, recoveryKey, newPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        username?: string;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not reset password.');
        return false;
      }
      if (data.recoveryKey && data.username) {
        setIssuedRecoveryKey({
          username: data.username,
          key: data.recoveryKey,
          reason: 'Replacement single-use key after password reset',
        });
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function resetSuperAdminViaGoogle(input: {
    firebaseIdToken: string;
    username: string;
    password: string;
    displayName?: string;
  }): Promise<boolean> {
    setError(null);
    try {
      const res = await fetch('/api/admin-auth/reset-superadmin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        user?: ServerAuthUser;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Could not reset Super Admin credentials.');
        return false;
      }
      setPending2fa(null);
      setTotpSetup(null);
      setIssuedBackupCodes(null);
      setBearerToken(data.token);
      setServerUser(data.user);
      setInitialized(true);
      if (data.recoveryKey) {
        setIssuedRecoveryKey({
          username: data.user.username,
          key: data.recoveryKey,
          reason: 'Super Admin username & password reset via Owner Google Verification',
        });
      }
      await fetchOperators(data.token);
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function regenerateRecoveryKey(): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Sign in first to generate a recovery key.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/recovery-key/regenerate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        username?: string;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok || !data.recoveryKey || !data.username) {
        setError(data.error || 'Could not generate a new recovery key.');
        return false;
      }
      setIssuedRecoveryKey({
        username: data.username,
        key: data.recoveryKey,
        reason: 'Regenerated personal recovery key (replaces previous key)',
      });
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function createServerOperator(input: {
    username: string;
    password: string;
    displayName: string;
    role: RoleId;
  }): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Please sign in as Super Admin first.');
      return false;
    }
    try {
      const res = await fetch('/api/admin-auth/operators', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as {
        operator?: ServerOperatorItem;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not create operator login.');
        return false;
      }
      if (data.recoveryKey && data.operator) {
        setIssuedRecoveryKey({
          username: data.operator.username,
          key: data.recoveryKey,
          reason: `One-time recovery key for new operator "${data.operator.username}"`,
        });
      }
      await fetchOperators(bearerToken);
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function adminResetOperatorPassword(
    username: string,
    newPassword: string
  ): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Please sign in as Super Admin first.');
      return false;
    }
    try {
      const res = await fetch(
        `/api/admin-auth/operators/${encodeURIComponent(username)}/reset-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify({ newPassword }),
        }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        username?: string;
        recoveryKey?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Could not reset operator password.');
        return false;
      }
      if (data.recoveryKey && data.username) {
        setIssuedRecoveryKey({
          username: data.username,
          key: data.recoveryKey,
          reason: `New recovery key issued after Admin reset for "${data.username}"`,
        });
      }
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function adminResetOperator2fa(username: string): Promise<boolean> {
    setError(null);
    if (!bearerToken) {
      setError('Please sign in as Super Admin first.');
      return false;
    }
    try {
      const res = await fetch(
        `/api/admin-auth/operators/${encodeURIComponent(username)}/reset-2fa`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${bearerToken}` },
        }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || 'Could not reset operator 2FA.');
        return false;
      }
      if (serverUser && serverUser.username === username) {
        setServerUser({ ...serverUser, totpEnabled: false });
      }
      await fetchOperators(bearerToken);
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  async function deleteServerOperator(username: string): Promise<boolean> {
    setError(null);
    if (!bearerToken) return false;
    try {
      const res = await fetch(
        `/api/admin-auth/operators/${encodeURIComponent(username)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${bearerToken}` },
        }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || 'Could not remove operator.');
        return false;
      }
      await fetchOperators(bearerToken);
      return true;
    } catch {
      setError('Unable to reach local auth server.');
      return false;
    }
  }

  return {
    backendAvailable,
    loading,
    initialized,
    envConfigured,
    bearerToken,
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
  };
}

export type ServerAdminAuthApi = ReturnType<typeof useServerAdminAuth>;
