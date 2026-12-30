import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  getDefaultPortalConfigs,
  isPortalId,
  PORTAL_IDS,
  PORTAL_MAP,
  PortalId,
  PortalLoginConfig,
  sanitizePortalConfig,
} from '../constants/portals';

const STORAGE_KEY = 'optiroute_portal_configs_v1';

function loadCachedConfigs(): Record<PortalId, PortalLoginConfig> {
  const defaults = getDefaultPortalConfigs();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, Partial<PortalLoginConfig>>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    for (const id of PORTAL_IDS) {
      if (parsed[id]) {
        defaults[id] = sanitizePortalConfig(parsed[id], id);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return defaults;
}

function saveCachedConfigs(configs: Record<PortalId, PortalLoginConfig>): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // Ignore quota errors
  }
}

interface UsePortalConfigsOptions {
  serverBearerToken: string | null;
  isCloudAdmin: boolean;
}

export function usePortalConfigs({
  serverBearerToken,
  isCloudAdmin,
}: UsePortalConfigsOptions) {
  const [configs, setConfigs] = useState<Record<PortalId, PortalLoginConfig>>(loadCachedConfigs);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    saveCachedConfigs(configs);
  }, [configs]);

  const refreshConfigs = useCallback(async () => {
    setLoading(true);
    const merged = loadCachedConfigs();

    // 1. Load public configs from Express server (works for local Ubuntu & self-hosted installs)
    try {
      const res = await fetch('/api/portal-configs');
      if (res.ok) {
        const data = (await res.json()) as {
          configs?: Record<string, Partial<PortalLoginConfig>>;
        };
        if (data.configs && typeof data.configs === 'object') {
          for (const [key, val] of Object.entries(data.configs)) {
            if (isPortalId(key)) {
              merged[key] = sanitizePortalConfig(val, key);
            }
          }
        }
      }
    } catch {
      // Server may be temporarily unreachable in static preview
    }

    // 2. Load public configs from Firestore (satisfies bounded query allowlist)
    try {
      const q = query(
        collection(db, 'portal_configs'),
        where('portalId', 'in', PORTAL_IDS),
        limit(20)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const id = docSnap.id;
        if (isPortalId(id)) {
          const data = docSnap.data() as Partial<PortalLoginConfig>;
          merged[id] = sanitizePortalConfig(
            {
              ...data,
              updatedAt:
                typeof data.updatedAt === 'string'
                  ? data.updatedAt
                  : new Date().toISOString(),
            },
            id
          );
        }
      });
    } catch {
      // Keep local/server cache when offline or before rules finish propagating
    }

    setConfigs(merged);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refreshConfigs();
  }, [refreshConfigs]);

  const buildAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (serverBearerToken) {
      headers.Authorization = `Bearer ${serverBearerToken}`;
    } else if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers['X-Firebase-Id-Token'] = idToken;
      } catch {
        // Ignore token fetch errors
      }
    }
    return headers;
  }, [serverBearerToken]);

  const savePortalConfig = useCallback(
    async (
      portalId: PortalId,
      draft: Partial<PortalLoginConfig>
    ): Promise<{ ok: boolean; message: string }> => {
      setSaving(true);
      setSyncError(null);
      const sanitized = sanitizePortalConfig(draft, portalId);
      const withTime: PortalLoginConfig = {
        ...sanitized,
        updatedAt: new Date().toISOString(),
        updatedByUid: auth.currentUser?.uid || 'admin',
      };

      // Update UI & localStorage immediately
      setConfigs((prev) => ({ ...prev, [portalId]: withTime }));

      let cloudOk = false;
      let serverOk = false;
      const errors: string[] = [];

      // Persist to Firestore when signed in as Google Cloud Super Admin
      if (isCloudAdmin && auth.currentUser?.uid) {
        try {
          await setDoc(doc(db, 'portal_configs', portalId), {
            portalId: sanitized.portalId,
            enabled: sanitized.enabled,
            brandName: sanitized.brandName,
            tagline: sanitized.tagline,
            heading: sanitized.heading,
            subtitle: sanitized.subtitle,
            buttonLabel: sanitized.buttonLabel,
            supportText: sanitized.supportText,
            footerNote: sanitized.footerNote,
            logoUrl: sanitized.logoUrl,
            bgImageUrl: sanitized.bgImageUrl,
            primaryColor: sanitized.primaryColor,
            accentColor: sanitized.accentColor,
            surfaceColor: sanitized.surfaceColor,
            themeMode: sanitized.themeMode,
            cardStyle: sanitized.cardStyle,
            showGoogleAuth: sanitized.showGoogleAuth,
            showPasswordAuth: sanitized.showPasswordAuth,
            showPortalLinks: sanitized.showPortalLinks,
            updatedAt: serverTimestamp(),
            updatedByUid: auth.currentUser.uid,
          });
          cloudOk = true;
        } catch (err) {
          errors.push('Cloud sync failed');
          try {
            handleFirestoreError(err, OperationType.WRITE, `portal_configs/${portalId}`);
          } catch {
            // Logged structured error already
          }
        }
      }

      // Persist to Express server API (supports local username/password Super Admin too)
      if (serverBearerToken || isCloudAdmin) {
        try {
          const headers = await buildAuthHeaders();
          const res = await fetch(`/api/portal-configs/${encodeURIComponent(portalId)}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify(sanitized),
          });
          if (res.ok) {
            serverOk = true;
          } else {
            const payload = (await res.json().catch(() => ({}))) as { error?: string };
            if (payload.error) errors.push(payload.error);
          }
        } catch {
          errors.push('Server save unreachable');
        }
      }

      setSaving(false);

      if (cloudOk || serverOk) {
        const whereSaved =
          cloudOk && serverOk
            ? 'Cloud & Server'
            : cloudOk
              ? 'Firebase Cloud'
              : 'Server';
        return {
          ok: true,
          message: `Saved login customization for ${PORTAL_MAP[portalId].name} (${whereSaved}).`,
        };
      }

      if (errors.length > 0) {
        const msg = errors.join(' · ');
        setSyncError(msg);
        return {
          ok: false,
          message: `Updated locally only — ${msg}.`,
        };
      }

      return {
        ok: true,
        message: `Saved login customization for ${PORTAL_MAP[portalId].name} on this browser.`,
      };
    },
    [buildAuthHeaders, isCloudAdmin, serverBearerToken]
  );

  const applyThemeToAll = useCallback(
    async (
      theme: Pick<
        PortalLoginConfig,
        | 'primaryColor'
        | 'accentColor'
        | 'surfaceColor'
        | 'themeMode'
        | 'cardStyle'
        | 'logoUrl'
        | 'supportText'
        | 'showPortalLinks'
      >
    ): Promise<{ ok: boolean; message: string }> => {
      let okCount = 0;
      for (const id of PORTAL_IDS) {
        const current = configs[id] ?? PORTAL_MAP[id].defaultLoginConfig;
        const result = await savePortalConfig(id, {
          ...current,
          primaryColor: theme.primaryColor,
          accentColor: theme.accentColor,
          surfaceColor: theme.surfaceColor,
          themeMode: theme.themeMode,
          cardStyle: theme.cardStyle,
          logoUrl: theme.logoUrl,
          supportText: theme.supportText || current.supportText,
          showPortalLinks: theme.showPortalLinks,
        });
        if (result.ok) okCount += 1;
      }
      return {
        ok: okCount === PORTAL_IDS.length,
        message: `Applied shared theme & logo across ${okCount}/${PORTAL_IDS.length} portals.`,
      };
    },
    [configs, savePortalConfig]
  );

  const resetPortalConfig = useCallback(
    async (portalId: PortalId): Promise<{ ok: boolean; message: string }> => {
      const fallback = { ...PORTAL_MAP[portalId].defaultLoginConfig };
      setConfigs((prev) => ({ ...prev, [portalId]: fallback }));
      setSyncError(null);

      if (isCloudAdmin && auth.currentUser?.uid) {
        try {
          await deleteDoc(doc(db, 'portal_configs', portalId));
        } catch {
          // Ignore missing doc
        }
      }
      if (serverBearerToken || isCloudAdmin) {
        try {
          const headers = await buildAuthHeaders();
          await fetch(`/api/portal-configs/${encodeURIComponent(portalId)}`, {
            method: 'DELETE',
            headers,
          });
        } catch {
          // Ignore
        }
      }
      return {
        ok: true,
        message: `Restored default login page for ${PORTAL_MAP[portalId].name}.`,
      };
    },
    [buildAuthHeaders, isCloudAdmin, serverBearerToken]
  );

  return {
    configs,
    loading,
    saving,
    syncError,
    refreshConfigs,
    savePortalConfig,
    applyThemeToAll,
    resetPortalConfig,
  };
}
