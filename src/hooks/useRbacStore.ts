import { useCallback, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clearWorkspaceAccessToken,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  setWorkspaceAccessToken,
} from '../firebase';
import {
  AuditLogRecord,
  DEFAULT_ROLE_POLICIES,
  OperatorAccount,
  PermissionKey,
  RoleId,
  RolePolicy,
} from '../types/rbac';

const LOCAL_AUDIT_KEY = 'optiroute_local_audit_v1';
const LOCAL_POLICIES_KEY = 'optiroute_local_policies_v1';
const LOCAL_OPERATORS_KEY = 'optiroute_local_operators_v1';

const INITIAL_LOCAL_OPERATORS: OperatorAccount[] = [
  {
    id: 'local-super-admin',
    uid: 'local-super-admin',
    displayName: 'Primary Network Admin',
    email: BOOTSTRAPPED_ADMIN_EMAIL,
    role: 'super_admin',
    status: 'active',
    department: 'Core NOC',
    createdAtText: '2026-12-09',
  },
  {
    id: 'local-net-eng',
    uid: 'local-net-eng',
    displayName: 'NOC Engineer',
    email: 'engineer@optiroute.local',
    role: 'network_engineer',
    status: 'active',
    department: 'IP & GPON Engineering',
    createdAtText: '2026-12-09',
  },
  {
    id: 'local-field-tech',
    uid: 'local-field-tech',
    displayName: 'FTTH Field Tech',
    email: 'fieldtech@optiroute.local',
    role: 'field_technician',
    status: 'active',
    department: 'Customer Installations',
    createdAtText: '2026-12-09',
  },
  {
    id: 'local-viewer',
    uid: 'local-viewer',
    displayName: 'Audit Viewer',
    email: 'viewer@optiroute.local',
    role: 'viewer',
    status: 'active',
    department: 'Operations Support',
    createdAtText: '2026-12-09',
  },
];

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatFirestoreTime(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toLocaleString();
  }
  if (typeof val === 'string') return val;
  return new Date().toLocaleTimeString();
}

export function useRbacStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [assignedRole, setAssignedRole] = useState<RoleId>('super_admin');
  const [previewRole, setPreviewRole] = useState<RoleId | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [rolePolicies, setRolePolicies] = useState<Record<RoleId, RolePolicy>>(() =>
    loadLocal(LOCAL_POLICIES_KEY, DEFAULT_ROLE_POLICIES)
  );
  const [operators, setOperators] = useState<OperatorAccount[]>(() =>
    loadLocal(LOCAL_OPERATORS_KEY, INITIAL_LOCAL_OPERATORS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(() =>
    loadLocal(LOCAL_AUDIT_KEY, [])
  );

  // Persist local fallback copies when not signed into cloud
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_POLICIES_KEY, JSON.stringify(rolePolicies));
        localStorage.setItem(LOCAL_OPERATORS_KEY, JSON.stringify(operators));
        localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(auditLogs.slice(0, 50)));
      } catch {
        // Ignore quota errors
      }
    }
  }, [user, rolePolicies, operators, auditLogs]);

  const loadCloudData = useCallback(async (currentUser: User) => {
    if (!currentUser.emailVerified) {
      setAuthError('Your Google account email must be verified to access cloud RBAC storage.');
      return;
    }

    setLoadingCloud(true);
    setAuthError(null);
    try {
      const uid = currentUser.uid;
      const email = currentUser.email ?? '';
      const isBootstrapped = email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      let adminStatus = isBootstrapped;
      if (!adminStatus) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', uid));
          adminStatus = adminSnap.exists();
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `admins/${uid}`);
        }
      }
      setIsCloudAdmin(adminStatus);

      // Ensure operator record exists for current user
      const opRef = doc(db, 'operators', uid);
      let myRole: RoleId = adminStatus ? 'super_admin' : 'viewer';
      try {
        const opSnap = await getDoc(opRef);
        if (opSnap.exists()) {
          const data = opSnap.data();
          const storedRole = data.role as RoleId;
          myRole = adminStatus ? 'super_admin' : storedRole;
        } else {
          await setDoc(opRef, {
            id: uid,
            uid,
            displayName: (currentUser.displayName || email.split('@')[0] || 'Operator').slice(0, 80),
            email: email.slice(0, 120),
            role: adminStatus ? 'super_admin' : 'viewer',
            status: 'active',
            department: adminStatus ? 'Core NOC' : 'Network Operations',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `operators/${uid}`);
      }
      setAssignedRole(myRole);

      // Load Role Policies (merge over defaults)
      try {
        const policiesSnap = await getDocs(query(collection(db, 'role_policies'), limit(10)));
        if (!policiesSnap.empty) {
          const merged: Record<RoleId, RolePolicy> = { ...DEFAULT_ROLE_POLICIES };
          policiesSnap.forEach((docSnap) => {
            const d = docSnap.data() as RolePolicy;
            if (d.roleId && merged[d.roleId]) {
              merged[d.roleId] = { ...merged[d.roleId], ...d };
            }
          });
          setRolePolicies(merged);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'role_policies');
      }

      // Load Operators (Admin sees all; non-admin queries own doc)
      try {
        const opQuery = adminStatus
          ? query(collection(db, 'operators'), limit(50))
          : query(collection(db, 'operators'), where('uid', '==', uid), limit(5));
        const opsSnap = await getDocs(opQuery);
        const loadedOps: OperatorAccount[] = opsSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: String(data.uid ?? ''),
            displayName: String(data.displayName ?? ''),
            email: String(data.email ?? ''),
            role: (data.role as RoleId) ?? 'viewer',
            status: (data.status as 'active' | 'suspended') ?? 'active',
            department: typeof data.department === 'string' ? data.department : '',
            createdAtText: formatFirestoreTime(data.createdAt),
          };
        });
        setOperators(loadedOps);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'operators');
      }

      // Load Audit Logs (Admin sees latest 40; non-admin sees own logs)
      try {
        const logsQuery = adminStatus
          ? query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(40))
          : query(collection(db, 'audit_logs'), where('actorUid', '==', uid), limit(25));
        const logsSnap = await getDocs(logsQuery);
        const loadedLogs: AuditLogRecord[] = logsSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              actorUid: String(data.actorUid ?? ''),
              actorEmail: String(data.actorEmail ?? ''),
              actorRole: (data.actorRole as RoleId) ?? 'viewer',
              deviceId: String(data.deviceId ?? ''),
              deviceName: String(data.deviceName ?? ''),
              action: String(data.action ?? ''),
              summary: String(data.summary ?? ''),
              timestampText: formatFirestoreTime(data.createdAt),
              _sortMs:
                data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0,
            };
          })
          .sort((a, b) => b._sortMs - a._sortMs)
          .map(({ _sortMs: _ignored, ...rest }) => rest);
        setAuditLogs(loadedLogs);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'audit_logs');
      }
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setPreviewRole(null);
      if (nextUser) {
        void loadCloudData(nextUser);
      } else {
        clearWorkspaceAccessToken();
        setIsCloudAdmin(false);
        setAssignedRole('super_admin');
        setRolePolicies(loadLocal(LOCAL_POLICIES_KEY, DEFAULT_ROLE_POLICIES));
        setOperators(loadLocal(LOCAL_OPERATORS_KEY, INITIAL_LOCAL_OPERATORS));
        setAuditLogs(loadLocal(LOCAL_AUDIT_KEY, []));
      }
    });
    return unsub;
  }, [loadCloudData]);

  const effectiveRole: RoleId = previewRole ?? assignedRole;
  const activePolicy: RolePolicy =
    rolePolicies[effectiveRole] ?? DEFAULT_ROLE_POLICIES[effectiveRole];

  const canManageAdminPanel = !user ? true : isCloudAdmin || assignedRole === 'super_admin';

  async function signInWithGoogle() {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setWorkspaceAccessToken(credential.accessToken);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAuthError(msg);
    }
  }

  async function signOutUser() {
    setAuthError(null);
    setPreviewRole(null);
    clearWorkspaceAccessToken();
    await signOut(auth);
  }

  const recordAudit = useCallback(
    async (deviceId: string, deviceName: string, action: string, summary: string) => {
      const cleanDeviceId = deviceId.slice(0, 100);
      const cleanDeviceName = deviceName.slice(0, 100);
      const cleanAction = action.slice(0, 120);
      const cleanSummary = summary.slice(0, 400);
      const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const localEntry: AuditLogRecord = {
        id: logId,
        actorUid: user?.uid ?? 'local-operator',
        actorEmail: user?.email ?? 'local-admin@optiroute.local',
        actorRole: effectiveRole,
        deviceId: cleanDeviceId,
        deviceName: cleanDeviceName,
        action: cleanAction,
        summary: cleanSummary,
        timestampText: new Date().toLocaleTimeString(),
      };

      setAuditLogs((prev) => [localEntry, ...prev].slice(0, 50));

      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'audit_logs', logId), {
            actorUid: user.uid,
            actorEmail: (user.email ?? 'operator@local').slice(0, 120),
            actorRole: effectiveRole,
            deviceId: cleanDeviceId,
            deviceName: cleanDeviceName,
            action: cleanAction,
            summary: cleanSummary,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
        }
      }
    },
    [user, effectiveRole]
  );

  async function toggleRolePermission(roleId: RoleId, key: PermissionKey) {
    if (!canManageAdminPanel) return;
    if (roleId === 'super_admin' && key === 'canManageRoles') return;

    const current = rolePolicies[roleId];
    const updated: RolePolicy = {
      ...current,
      [key]: !current[key],
      updatedByUid: user?.uid ?? 'local-super-admin',
    };

    setRolePolicies((prev) => ({ ...prev, [roleId]: updated }));

    if (user && user.emailVerified && isCloudAdmin) {
      try {
        await setDoc(doc(db, 'role_policies', roleId), {
          roleId: updated.roleId,
          label: updated.label.slice(0, 60),
          description: updated.description.slice(0, 240),
          canConnectDevices: updated.canConnectDevices,
          canConfigureVlans: updated.canConfigureVlans,
          canManageOnts: updated.canManageOnts,
          canEditSwitchPorts: updated.canEditSwitchPorts,
          canEditProfiles: updated.canEditProfiles,
          canRunRawCli: updated.canRunRawCli,
          canSaveFlash: updated.canSaveFlash,
          canManageRoles: updated.canManageRoles,
          updatedAt: serverTimestamp(),
          updatedByUid: user.uid,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `role_policies/${roleId}`);
      }
    }

    await recordAudit(
      'rbac-system',
      'Admin Panel',
      'Update Role Privilege',
      `Set ${key} = ${String(updated[key])} on role ${updated.label}.`
    );
  }

  async function addOperator(input: {
    displayName: string;
    email: string;
    role: RoleId;
    department: string;
  }) {
    if (!canManageAdminPanel) return;
    const cleanId = `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanName = input.displayName.trim().slice(0, 80);
    const cleanEmail = input.email.trim().toLowerCase().slice(0, 120);
    const cleanDept = input.department.trim().slice(0, 80);

    const newOp: OperatorAccount = {
      id: cleanId,
      uid: cleanId,
      displayName: cleanName,
      email: cleanEmail,
      role: input.role,
      status: 'active',
      department: cleanDept,
      createdAtText: new Date().toLocaleDateString(),
    };

    setOperators((prev) => [newOp, ...prev]);

    if (user && user.emailVerified && isCloudAdmin) {
      try {
        await setDoc(doc(db, 'operators', cleanId), {
          id: cleanId,
          uid: cleanId,
          displayName: cleanName,
          email: cleanEmail,
          role: input.role,
          status: 'active',
          department: cleanDept,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `operators/${cleanId}`);
      }
    }

    await recordAudit(
      'rbac-system',
      'Admin Panel',
      'Add Operator',
      `Added operator ${cleanName} (${cleanEmail}) with role ${rolePolicies[input.role].label}.`
    );
  }

  async function updateOperatorRoleOrStatus(
    opId: string,
    patch: { role?: RoleId; status?: 'active' | 'suspended' }
  ) {
    if (!canManageAdminPanel) return;
    const target = operators.find((o) => o.id === opId);
    if (!target) return;

    const updated: OperatorAccount = {
      ...target,
      ...patch,
    };

    setOperators((prev) => prev.map((o) => (o.id === opId ? updated : o)));

    if (user && user.emailVerified && isCloudAdmin) {
      try {
        await updateDoc(doc(db, 'operators', opId), {
          ...(patch.role ? { role: patch.role } : {}),
          ...(patch.status ? { status: patch.status } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `operators/${opId}`);
      }
    }

    await recordAudit(
      'rbac-system',
      'Admin Panel',
      'Update Operator',
      `Updated ${target.displayName}: role=${updated.role}, status=${updated.status}.`
    );
  }

  async function removeOperator(opId: string) {
    if (!canManageAdminPanel) return;
    const target = operators.find((o) => o.id === opId);
    if (!target || target.uid === user?.uid) return;

    setOperators((prev) => prev.filter((o) => o.id !== opId));

    if (user && user.emailVerified && isCloudAdmin) {
      try {
        await deleteDoc(doc(db, 'operators', opId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `operators/${opId}`);
      }
    }

    await recordAudit(
      'rbac-system',
      'Admin Panel',
      'Remove Operator',
      `Removed operator ${target.displayName} (${target.email}).`
    );
  }

  return {
    authReady,
    user,
    authError,
    loadingCloud,
    isCloudAdmin,
    assignedRole,
    effectiveRole,
    previewRole,
    setPreviewRole,
    activePolicy,
    canManageAdminPanel,
    rolePolicies,
    operators,
    auditLogs,
    signInWithGoogle,
    signOutUser,
    toggleRolePermission,
    addOperator,
    updateOperatorRoleOrStatus,
    removeOperator,
    recordAudit,
  };
}
