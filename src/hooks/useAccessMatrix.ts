import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { ROLE_ORDER, RoleId } from '../types/rbac';
import {
  AccessModuleId,
  AllRolesMatrix,
  CrudAction,
  CrudPermissions,
  getDefaultRoleMatrix,
  normalizeUserKey,
  resolveEffectiveModuleAccess,
  RoleModuleMatrix,
  sanitizeRoleMatrix,
  UserAccessOverride,
} from '../constants/privileges';

const STORAGE_KEY = 'optiroute_access_matrix_v1';

interface CachedMatrix {
  roles: AllRolesMatrix;
  userOverrides: Record<string, UserAccessOverride>;
}

function hydrateRoles(raw: unknown): AllRolesMatrix {
  const defaults = getDefaultRoleMatrix();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, Partial<Record<string, Partial<CrudPermissions>>>>;
  const out = {} as AllRolesMatrix;
  for (const rId of ROLE_ORDER) {
    out[rId] = sanitizeRoleMatrix(obj[rId], rId);
  }
  return out;
}

function loadCachedMatrix(): CachedMatrix {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { roles: getDefaultRoleMatrix(), userOverrides: {} };
    }
    const parsed = JSON.parse(raw) as {
      roles?: unknown;
      userOverrides?: Record<string, UserAccessOverride>;
    };
    return {
      roles: hydrateRoles(parsed.roles),
      userOverrides:
        parsed.userOverrides && typeof parsed.userOverrides === 'object'
          ? parsed.userOverrides
          : {},
    };
  } catch {
    return { roles: getDefaultRoleMatrix(), userOverrides: {} };
  }
}

interface UseAccessMatrixOptions {
  serverBearerToken: string | null;
  isCloudAdmin: boolean;
  isAuthenticated: boolean;
}

export function useAccessMatrix({
  serverBearerToken,
  isCloudAdmin,
  isAuthenticated,
}: UseAccessMatrixOptions) {
  const [rolesMatrix, setRolesMatrix] = useState<AllRolesMatrix>(() => loadCachedMatrix().roles);
  const [userOverrides, setUserOverrides] = useState<Record<string, UserAccessOverride>>(
    () => loadCachedMatrix().userOverrides
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ roles: rolesMatrix, userOverrides })
      );
    } catch {
      // Ignore quota errors
    }
  }, [rolesMatrix, userOverrides]);

  const buildAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (serverBearerToken) {
      headers.Authorization = `Bearer ${serverBearerToken}`;
    } else if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers['X-Firebase-Id-Token'] = idToken;
      } catch {
        // Ignore
      }
    }
    return headers;
  }, [serverBearerToken]);

  const loadRemoteMatrix = useCallback(async () => {
    if (!isAuthenticated) return;

    // 1. Load from Express API if available
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/access-matrix', { headers });
      if (res.ok) {
        const data = (await res.json()) as {
          matrix?: {
            roles?: unknown;
            userOverrides?: Record<string, UserAccessOverride>;
          };
        };
        if (data.matrix?.roles) {
          setRolesMatrix(hydrateRoles(data.matrix.roles));
        }
        if (data.matrix?.userOverrides && typeof data.matrix.userOverrides === 'object') {
          setUserOverrides(data.matrix.userOverrides);
        }
      }
    } catch {
      // Ignore offline/static preview
    }

    // 2. Load from Firestore when signed in with verified Firebase account
    if (auth.currentUser?.emailVerified) {
      try {
        const rolesSnap = await getDoc(doc(db, 'access_matrices', 'roles'));
        if (rolesSnap.exists()) {
          const payloadJson = rolesSnap.data()?.payloadJson;
          if (typeof payloadJson === 'string') {
            setRolesMatrix(hydrateRoles(JSON.parse(payloadJson)));
          }
        }
      } catch {
        // Ignore if not yet created or permission denied
      }
      try {
        const usersSnap = await getDoc(doc(db, 'access_matrices', 'users'));
        if (usersSnap.exists()) {
          const payloadJson = usersSnap.data()?.payloadJson;
          if (typeof payloadJson === 'string') {
            const parsed = JSON.parse(payloadJson);
            if (parsed && typeof parsed === 'object') {
              setUserOverrides(parsed as Record<string, UserAccessOverride>);
            }
          }
        }
      } catch {
        // Ignore if not yet created
      }
    }
  }, [buildAuthHeaders, isAuthenticated]);

  useEffect(() => {
    void loadRemoteMatrix();
  }, [loadRemoteMatrix]);

  const saveMatrix = useCallback(
    async (
      nextRoles: AllRolesMatrix,
      nextUsers: Record<string, UserAccessOverride>
    ): Promise<{ ok: boolean; message: string }> => {
      setSaving(true);
      setStatusMessage(null);

      // Ensure super_admin never locks itself out of Admin Panel
      const safeRoles = hydrateRoles(nextRoles);
      setRolesMatrix(safeRoles);
      setUserOverrides(nextUsers);

      let cloudOk = false;
      let serverOk = false;

      const rolesJson = JSON.stringify(safeRoles);
      const usersJson = JSON.stringify(nextUsers);

      if (isCloudAdmin && auth.currentUser?.uid) {
        try {
          if (rolesJson.length <= 24000) {
            await setDoc(doc(db, 'access_matrices', 'roles'), {
              matrixId: 'roles',
              payloadJson: rolesJson,
              updatedAt: serverTimestamp(),
              updatedByUid: auth.currentUser.uid,
            });
          }
          if (usersJson.length <= 24000) {
            await setDoc(doc(db, 'access_matrices', 'users'), {
              matrixId: 'users',
              payloadJson: usersJson,
              updatedAt: serverTimestamp(),
              updatedByUid: auth.currentUser.uid,
            });
          }
          cloudOk = true;
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, 'access_matrices');
          } catch {
            // Already logged
          }
        }
      }

      if (serverBearerToken || isCloudAdmin) {
        try {
          const headers = await buildAuthHeaders();
          const res = await fetch('/api/access-matrix', {
            method: 'PUT',
            headers,
            body: JSON.stringify({ roles: safeRoles, userOverrides: nextUsers }),
          });
          if (res.ok) serverOk = true;
        } catch {
          // Ignore network failures
        }
      }

      setSaving(false);
      const msg =
        cloudOk && serverOk
          ? 'Saved View/Add/Edit/Delete privileges to Firebase Cloud & Server.'
          : cloudOk
            ? 'Saved View/Add/Edit/Delete privileges to Firebase Cloud.'
            : serverOk
              ? 'Saved View/Add/Edit/Delete privileges to Server.'
              : 'Saved View/Add/Edit/Delete privileges locally in this browser.';
      setStatusMessage(msg);
      return { ok: true, message: msg };
    },
    [buildAuthHeaders, isCloudAdmin, serverBearerToken]
  );

  const toggleRoleAction = useCallback(
    async (roleId: RoleId, moduleId: AccessModuleId, action: CrudAction) => {
      if (roleId === 'super_admin' && moduleId === 'admin' && (action === 'view' || action === 'edit')) {
        return;
      }
      const current = rolesMatrix[roleId][moduleId];
      const nextVal = !current[action];
      const nextPerm: CrudPermissions = { ...current, [action]: nextVal };
      // If granting Add/Edit/Delete, auto-enable View so user can reach the module;
      // if revoking View, clear Add/Edit/Delete to prevent invisible mutations.
      if (action === 'view' && !nextVal) {
        nextPerm.add = false;
        nextPerm.edit = false;
        nextPerm.delete = false;
      } else if (action !== 'view' && nextVal) {
        nextPerm.view = true;
      }
      const nextRoles: AllRolesMatrix = {
        ...rolesMatrix,
        [roleId]: {
          ...rolesMatrix[roleId],
          [moduleId]: nextPerm,
        },
      };
      await saveMatrix(nextRoles, userOverrides);
    },
    [rolesMatrix, saveMatrix, userOverrides]
  );

  const setRoleRowPermissions = useCallback(
    async (roleId: RoleId, moduleId: AccessModuleId, perm: CrudPermissions) => {
      const nextPerm = { ...perm };
      if (roleId === 'super_admin' && moduleId === 'admin') {
        nextPerm.view = true;
        nextPerm.edit = true;
      }
      const nextRoles: AllRolesMatrix = {
        ...rolesMatrix,
        [roleId]: {
          ...rolesMatrix[roleId],
          [moduleId]: nextPerm,
        },
      };
      await saveMatrix(nextRoles, userOverrides);
    },
    [rolesMatrix, saveMatrix, userOverrides]
  );

  const applyRolePreset = useCallback(
    async (roleId: RoleId, nextModuleMatrix: RoleModuleMatrix) => {
      const sanitized = sanitizeRoleMatrix(nextModuleMatrix, roleId);
      const nextRoles: AllRolesMatrix = { ...rolesMatrix, [roleId]: sanitized };
      await saveMatrix(nextRoles, userOverrides);
    },
    [rolesMatrix, saveMatrix, userOverrides]
  );

  const saveUserOverride = useCallback(
    async (override: UserAccessOverride) => {
      const key = normalizeUserKey(override.userKey);
      if (!key) return;
      const nextUsers: Record<string, UserAccessOverride> = {
        ...userOverrides,
        [key]: { ...override, userKey: key, updatedAt: new Date().toISOString() },
      };
      await saveMatrix(rolesMatrix, nextUsers);
    },
    [rolesMatrix, saveMatrix, userOverrides]
  );

  const removeUserOverride = useCallback(
    async (userKey: string) => {
      const key = normalizeUserKey(userKey);
      const nextUsers = { ...userOverrides };
      delete nextUsers[key];
      await saveMatrix(rolesMatrix, nextUsers);
    },
    [rolesMatrix, saveMatrix, userOverrides]
  );

  const resetAllDefaults = useCallback(async () => {
    await saveMatrix(getDefaultRoleMatrix(), {});
  }, [saveMatrix]);

  const getEffectiveAccess = useCallback(
    (
      roleId: RoleId,
      userKeys: Array<string | null | undefined>,
      moduleId: AccessModuleId
    ): CrudPermissions => {
      return resolveEffectiveModuleAccess(rolesMatrix, userOverrides, roleId, userKeys, moduleId);
    },
    [rolesMatrix, userOverrides]
  );

  return {
    rolesMatrix,
    userOverrides,
    saving,
    statusMessage,
    toggleRoleAction,
    setRoleRowPermissions,
    applyRolePreset,
    saveUserOverride,
    removeUserOverride,
    resetAllDefaults,
    getEffectiveAccess,
  };
}
