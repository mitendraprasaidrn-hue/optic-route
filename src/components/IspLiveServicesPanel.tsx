import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Video,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  getRadiusBrandProfile,
  RADIUS_BRAND_PROFILES,
  type RadiusVendorId,
} from '../constants/freeradiusBrands';

interface IntegrationStatusPayload {
  freeradius: {
    configured: boolean;
    host: string | null;
    authPort: number;
    acctPort: number;
    message: string;
  };
  mediamtx: {
    configured: boolean;
    online: boolean;
    latencyMs?: number;
    activePaths: number;
    paths: Array<{ name: string; ready: boolean; hlsUrl: string }>;
    message: string;
  };
  genieacs: {
    configured: boolean;
    online: boolean;
    latencyMs?: number;
    deviceCount: number;
    devices: Array<{ id: string; lastInform: string | null }>;
    message: string;
  };
}

interface RadiusOverviewPayload {
  configured: boolean;
  online: boolean;
  latencyMs?: number;
  message: string;
  counts: {
    users: number;
    activeSessions: number;
    suspended: number;
    nasClients: number;
  };
  users: Array<{
    username: string;
    vendor: string;
    rateLimit: string;
    framedIp: string;
    framedPool: string;
    simultaneousUse: number | null;
    suspended: boolean;
    activeSessions: number;
  }>;
  sessions: Array<{
    username: string;
    nasIp: string;
    framedIp: string;
    callerMac: string;
    startedAt: string | null;
    inputBytes: number;
    outputBytes: number;
  }>;
  nasClients: Array<{
    id: number;
    nasname: string;
    shortname: string;
    type: string;
  }>;
}

interface IspLiveServicesPanelProps {
  serverBearerToken?: string | null;
  onOpenLogin?: () => void;
}

const RADIUS_ENV_SNIPPET = `RADIUS_HOST=127.0.0.1
RADIUS_AUTH_PORT=1812
RADIUS_ACCT_PORT=1813
RADIUS_DB_HOST=127.0.0.1
RADIUS_DB_PORT=3306
RADIUS_DB_NAME=radius
RADIUS_DB_USER=radius
RADIUS_DB_PASSWORD=<FROM_generated-credentials.env>`;

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0.0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function IspLiveServicesPanel({
  serverBearerToken,
  onOpenLogin,
}: IspLiveServicesPanelProps) {
  const [data, setData] = useState<IntegrationStatusPayload | null>(null);
  const [radiusData, setRadiusData] = useState<RadiusOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [radiusLoading, setRadiusLoading] = useState(false);
  const [authNeeded, setAuthNeeded] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [radiusMsg, setRadiusMsg] = useState('');
  const [rebootingId, setRebootingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // All-Brand FreeRADIUS NAS CLI selector (works even before MariaDB is connected)
  const [cliBrand, setCliBrand] = useState<RadiusVendorId>('mikrotik');
  const activeCliProfile = getRadiusBrandProfile(cliBrand);

  // Live FreeRADIUS subscriber form (session-only password, never stored in localStorage)
  const [newVendor, setNewVendor] = useState<RadiusVendorId>('mikrotik');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newRateLimit, setNewRateLimit] = useState('100M/100M');
  const [newFramedIp, setNewFramedIp] = useState('');
  const [newFramedPool, setNewFramedPool] = useState('');
  const [newSimUse, setNewSimUse] = useState('1');
  const [savingUser, setSavingUser] = useState(false);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);

  const activeFormProfile = getRadiusBrandProfile(newVendor);

  const getHeaders = useCallback(async (): Promise<Record<string, string> | null> => {
    if (serverBearerToken) return { Authorization: `Bearer ${serverBearerToken}` };
    if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) return { 'X-Firebase-Id-Token': token };
      } catch {
        return null;
      }
    }
    return null;
  }, [serverBearerToken]);

  const loadRadiusOverview = useCallback(async () => {
    const headers = await getHeaders();
    if (!headers) return;
    setRadiusLoading(true);
    try {
      const res = await fetch('/api/integrations/freeradius/overview', {
        headers,
        cache: 'no-store',
      });
      if (res.ok || res.status === 502) {
        setRadiusData((await res.json()) as RadiusOverviewPayload);
      }
    } catch {
      setRadiusMsg('Could not reach /api/integrations/freeradius/overview.');
    } finally {
      setRadiusLoading(false);
    }
  }, [getHeaders]);

  const checkServices = useCallback(async () => {
    const headers = await getHeaders();
    if (!headers) {
      setAuthNeeded(true);
      setData(null);
      setRadiusData(null);
      return;
    }
    setAuthNeeded(false);
    setLoading(true);
    setActionMsg('');
    try {
      const res = await fetch('/api/integrations/status', { headers, cache: 'no-store' });
      if (res.status === 401) {
        setAuthNeeded(true);
        setData(null);
        setRadiusData(null);
        return;
      }
      if (res.ok) {
        setData((await res.json()) as IntegrationStatusPayload);
      }
    } catch {
      setActionMsg('Could not reach /api/integrations/status.');
    } finally {
      setLoading(false);
    }
    await loadRadiusOverview();
  }, [getHeaders, loadRadiusOverview]);

  useEffect(() => {
    void checkServices();
  }, [checkServices]);

  async function handleRebootOnt(deviceId: string) {
    const headers = await getHeaders();
    if (!headers) return;
    setRebootingId(deviceId);
    setActionMsg('');
    try {
      const res = await fetch('/api/integrations/genieacs/reboot', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId }),
      });
      const json = await res.json();
      setActionMsg(res.ok ? json.message || 'Reboot queued.' : json.error || 'Reboot failed.');
    } catch {
      setActionMsg('Network error sending GenieACS reboot.');
    } finally {
      setRebootingId(null);
    }
  }

  async function handleSaveRadiusUser(e: FormEvent) {
    e.preventDefault();
    const headers = await getHeaders();
    if (!headers) return;
    setSavingUser(true);
    setRadiusMsg('');
    try {
      const res = await fetch('/api/integrations/freeradius/users', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUser.trim(),
          password: newPass,
          vendor: newVendor,
          rateLimit: newRateLimit.trim(),
          framedIp: newFramedIp.trim(),
          framedPool: newFramedPool.trim(),
          simultaneousUse: newSimUse.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setRadiusMsg(json.message || 'Subscriber saved.');
        setNewUser('');
        setNewPass('');
        setNewFramedIp('');
        await loadRadiusOverview();
      } else {
        setRadiusMsg(json.error || 'Could not save subscriber.');
      }
    } catch {
      setRadiusMsg('Network error saving FreeRADIUS subscriber.');
    } finally {
      setSavingUser(false);
    }
  }

  async function handleToggleSuspend(username: string, suspend: boolean) {
    const headers = await getHeaders();
    if (!headers) return;
    setBusyUser(username);
    setRadiusMsg('');
    try {
      const res = await fetch('/api/integrations/freeradius/users/status', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, suspended: suspend }),
      });
      const json = await res.json();
      setRadiusMsg(res.ok ? json.message || 'Updated.' : json.error || 'Update failed.');
      if (res.ok) await loadRadiusOverview();
    } catch {
      setRadiusMsg('Network error updating subscriber.');
    } finally {
      setBusyUser(null);
    }
  }

  async function handleDeleteRadiusUser(username: string) {
    const headers = await getHeaders();
    if (!headers) return;
    setBusyUser(username);
    setRadiusMsg('');
    try {
      const res = await fetch(
        `/api/integrations/freeradius/users/${encodeURIComponent(username)}`,
        { method: 'DELETE', headers }
      );
      const json = await res.json();
      setRadiusMsg(res.ok ? json.message || 'Deleted.' : json.error || 'Delete failed.');
      setConfirmDeleteUser(null);
      if (res.ok) await loadRadiusOverview();
    } catch {
      setRadiusMsg('Network error deleting subscriber.');
    } finally {
      setBusyUser(null);
    }
  }

  async function copyUrl(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-700" />
            Live Ubuntu ISP Services — All-Brand FreeRADIUS, MediaMTX CCTV &amp; GenieACS
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Direct server-side status &amp; multi-vendor FreeRADIUS MariaDB management (MikroTik, Huawei, Juniper, Cisco, Nokia, ZTE, Ubiquiti, pfSense, Ruijie, H3C/BDCOM &amp; Generic RFC)
          </p>
        </div>
        <div className="flex items-center gap-2">
          {authNeeded && onOpenLogin && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Sign In to Check
            </button>
          )}
          <button
            type="button"
            onClick={() => void checkServices()}
            disabled={loading || radiusLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-50 text-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || radiusLoading ? 'animate-spin' : ''}`} />
            {loading || radiusLoading ? 'Checking...' : 'Check Live Services'}
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {authNeeded ? (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
            Sign in with an Admin or Operator account to query and manage live FreeRADIUS, MediaMTX CCTV, and GenieACS TR-069 on your server.
          </div>
        ) : !data ? (
          <div className="text-xs text-slate-500">
            Click <strong>Check Live Services</strong> to test connected Ubuntu ISP services.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              {/* FreeRADIUS */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-amber-600" />
                    FreeRADIUS (All Brands)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      radiusData?.online
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : data.freeradius.configured
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {radiusData?.online
                      ? `DB Live · ${radiusData.counts.users}`
                      : data.freeradius.configured
                        ? 'Configured'
                        : 'Not Set'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{data.freeradius.message}</p>
                <div className="font-mono text-[10px] text-slate-500">
                  UDP {data.freeradius.authPort} (Auth) · {data.freeradius.acctPort} (Acct) · 3799 (CoA)
                </div>
              </div>

              {/* MediaMTX CCTV */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Video className="w-4 h-4 text-rose-700" />
                    MediaMTX (CCTV HLS)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      data.mediamtx.online
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : data.mediamtx.configured
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {data.mediamtx.online
                      ? `Live · ${data.mediamtx.activePaths}`
                      : data.mediamtx.configured
                        ? 'Offline'
                        : 'Not Set'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{data.mediamtx.message}</p>
                {data.mediamtx.paths.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto pt-1 border-t border-slate-100">
                    {data.mediamtx.paths.map((p) => (
                      <div key={p.name} className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="truncate text-slate-800">
                          {p.ready ? '●' : '○'} {p.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyUrl(`mtx-${p.name}`, p.hlsUrl)}
                          className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 cursor-pointer shrink-0"
                        >
                          {copiedKey === `mtx-${p.name}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          HLS
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* GenieACS TR-069 */}
              <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-sky-700" />
                    GenieACS (TR-069)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      data.genieacs.online
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : data.genieacs.configured
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {data.genieacs.online
                      ? `${data.genieacs.deviceCount} ONTs`
                      : data.genieacs.configured
                        ? 'Offline'
                        : 'Not Set'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{data.genieacs.message}</p>
                {data.genieacs.devices.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto pt-1 border-t border-slate-100">
                    {data.genieacs.devices.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-[10px] font-mono">
                        <span className="truncate text-slate-800">{d.id}</span>
                        <button
                          type="button"
                          disabled={rebootingId === d.id}
                          onClick={() => void handleRebootOnt(d.id)}
                          className="inline-flex items-center gap-1 text-rose-700 hover:text-rose-900 disabled:opacity-50 cursor-pointer shrink-0"
                          title="Send TR-069 reboot task via GenieACS NBI"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reboot
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Live FreeRADIUS MariaDB Manager */}
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
              <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-semibold text-slate-900">
                    Live FreeRADIUS Subscriber &amp; Session Manager (All BNG / NAS Brands)
                  </span>
                </div>
                {radiusData && (
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                      radiusData.online
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : radiusData.configured
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {radiusData.online
                      ? `Online (${radiusData.latencyMs ?? 0}ms)`
                      : radiusData.configured
                        ? 'DB Unreachable'
                        : 'Not Configured'}
                  </span>
                )}
              </div>

              <div className="p-4 space-y-4 text-xs">
                {!radiusData?.online ? (
                  <div className="space-y-3">
                    <p className="text-slate-600 leading-relaxed">
                      {radiusData?.message ||
                        'Configure FreeRADIUS MariaDB credentials in your server .env to read live PPPoE sessions and add, suspend, or remove subscribers across any router brand.'}
                    </p>
                    <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-950">
                      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800">
                        <span className="text-[10px] font-mono text-slate-400">
                          /opt/optiroute/.env (run freeradius-optiroute-setup.sh first)
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyUrl('radius-env', RADIUS_ENV_SNIPPET)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-200 hover:text-white cursor-pointer"
                        >
                          {copiedKey === 'radius-env' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-3 text-[11px] font-mono text-emerald-200 overflow-x-auto leading-relaxed">
                        {RADIUS_ENV_SNIPPET}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Live Counts */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <div className="text-[10px] uppercase font-semibold text-slate-500">Users</div>
                        <div className="text-lg font-bold text-slate-900">{radiusData.counts.users}</div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <div className="text-[10px] uppercase font-semibold text-slate-500">Active Sessions</div>
                        <div className="text-lg font-bold text-emerald-700">{radiusData.counts.activeSessions}</div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <div className="text-[10px] uppercase font-semibold text-slate-500">Suspended</div>
                        <div className="text-lg font-bold text-amber-700">{radiusData.counts.suspended}</div>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-3">
                        <div className="text-[10px] uppercase font-semibold text-slate-500">SQL NAS Clients</div>
                        <div className="text-lg font-bold text-sky-700">{radiusData.counts.nasClients}</div>
                      </div>
                    </div>

                    {/* All-Brand Add / Update Subscriber Form */}
                    <form
                      onSubmit={(e) => void handleSaveRadiusUser(e)}
                      className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">NAS / Router Brand</span>
                          <select
                            value={newVendor}
                            onChange={(e) => {
                              const next = e.target.value as RadiusVendorId;
                              setNewVendor(next);
                              const prof = getRadiusBrandProfile(next);
                              if (prof.mode === 'policy') setNewRateLimit('POL-100M');
                              else if (newRateLimit === 'POL-100M') setNewRateLimit('100M/100M');
                            }}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-slate-500"
                          >
                            {RADIUS_BRAND_PROFILES.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.label} ({b.models})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">PPPoE / IPoE Username</span>
                          <input
                            value={newUser}
                            onChange={(e) => setNewUser(e.target.value)}
                            placeholder="e.g. home_ktm_101"
                            required
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500 font-mono"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">Password (session-only)</span>
                          <input
                            type="password"
                            value={newPass}
                            onChange={(e) => setNewPass(e.target.value)}
                            placeholder="Min 4 chars"
                            required
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">{activeFormProfile.inputLabel}</span>
                          <input
                            value={newRateLimit}
                            onChange={(e) => setNewRateLimit(e.target.value)}
                            placeholder={activeFormProfile.placeholder}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500 font-mono"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">Static IP (optional)</span>
                          <input
                            value={newFramedIp}
                            onChange={(e) => setNewFramedIp(e.target.value)}
                            placeholder="e.g. 100.64.1.25"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500 font-mono"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">IP Pool (optional)</span>
                          <input
                            value={newFramedPool}
                            onChange={(e) => setNewFramedPool(e.target.value)}
                            placeholder="e.g. pool-pppoe"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500 font-mono"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">Max Sessions</span>
                          <input
                            value={newSimUse}
                            onChange={(e) => setNewSimUse(e.target.value)}
                            placeholder="1"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500 font-mono"
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={savingUser}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50 cursor-pointer h-[32px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {savingUser ? 'Saving...' : `Save (${activeFormProfile.label})`}
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Writes FreeRADIUS attribute(s): {activeFormProfile.attributes} (+ optional Framed-IP-Address / Framed-Pool / Simultaneous-Use)
                      </p>
                    </form>

                    {/* Subscriber Table */}
                    <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Username</th>
                            <th className="px-3 py-2 font-semibold">Brand</th>
                            <th className="px-3 py-2 font-semibold">Speed / Policy</th>
                            <th className="px-3 py-2 font-semibold">Static IP / Pool</th>
                            <th className="px-3 py-2 font-semibold">Status</th>
                            <th className="px-3 py-2 font-semibold">Sess.</th>
                            <th className="px-3 py-2 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {radiusData.users.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="px-3 py-4 text-center text-slate-500">
                                No subscribers in radcheck yet. Add your first user above.
                              </td>
                            </tr>
                          ) : (
                            radiusData.users.map((u) => (
                              <tr key={u.username}>
                                <td className="px-3 py-2 font-mono font-medium text-slate-900">{u.username}</td>
                                <td className="px-3 py-2 uppercase text-[10px] font-semibold text-slate-600">
                                  {u.vendor || 'generic'}
                                </td>
                                <td className="px-3 py-2 font-mono text-slate-700">{u.rateLimit || '—'}</td>
                                <td className="px-3 py-2 font-mono text-slate-500">
                                  {u.framedIp || u.framedPool || '—'}
                                </td>
                                <td className="px-3 py-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                      u.suspended
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                  >
                                    {u.suspended ? 'Suspended' : 'Active'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 font-mono text-slate-700">
                                  {u.activeSessions}
                                  {u.simultaneousUse ? `/${u.simultaneousUse}` : ''}
                                </td>
                                <td className="px-3 py-2 text-right space-x-2 whitespace-nowrap">
                                  <button
                                    type="button"
                                    disabled={busyUser === u.username}
                                    onClick={() => void handleToggleSuspend(u.username, !u.suspended)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer disabled:opacity-50"
                                  >
                                    {u.suspended ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        Activate
                                      </>
                                    ) : (
                                      <>
                                        <Ban className="w-3 h-3 text-amber-600" />
                                        Suspend
                                      </>
                                    )}
                                  </button>
                                  {confirmDeleteUser === u.username ? (
                                    <button
                                      type="button"
                                      disabled={busyUser === u.username}
                                      onClick={() => void handleDeleteRadiusUser(u.username)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                                    >
                                      Confirm Delete
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUser(u.username)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Delete
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Active Accounting Sessions (radacct) */}
                    {radiusData.sessions.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                        <div className="px-3 py-2 border-b border-slate-200 text-[11px] font-semibold text-slate-700">
                          Active PPPoE / IPoE Sessions (radacct)
                        </div>
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <tr>
                              <th className="px-3 py-1.5 font-semibold">Username</th>
                              <th className="px-3 py-1.5 font-semibold">Assigned IP</th>
                              <th className="px-3 py-1.5 font-semibold">NAS IP</th>
                              <th className="px-3 py-1.5 font-semibold">Caller MAC</th>
                              <th className="px-3 py-1.5 font-semibold">Rx / Tx</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-mono">
                            {radiusData.sessions.map((s, idx) => (
                              <tr key={`${s.username}-${s.framedIp}-${idx}`}>
                                <td className="px-3 py-1.5 text-slate-900">{s.username}</td>
                                <td className="px-3 py-1.5 text-emerald-700">{s.framedIp || '—'}</td>
                                <td className="px-3 py-1.5 text-slate-600">{s.nasIp || '—'}</td>
                                <td className="px-3 py-1.5 text-slate-500">{s.callerMac || '—'}</td>
                                <td className="px-3 py-1.5 text-slate-700">
                                  {formatMb(s.inputBytes)} / {formatMb(s.outputBytes)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}

                {radiusMsg && (
                  <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800">
                    {radiusMsg}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* All-Brand FreeRADIUS NAS Connection CLI Helper (always available) */}
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40">
          <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Connect Any Brand Router / BNG to FreeRADIUS (11 Brand Presets)
              </div>
              <div className="text-[11px] text-slate-500">
                Pick your brand to copy exact AAA, Auth (1812), Acct (1813) &amp; CoA (3799) CLI commands
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copyUrl(`cli-${cliBrand}`, activeCliProfile.cliTemplate)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 cursor-pointer"
            >
              {copiedKey === `cli-${cliBrand}` ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === `cli-${cliBrand}` ? 'Copied CLI' : `Copy ${activeCliProfile.label} CLI`}
            </button>
          </div>
          <div className="p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {RADIUS_BRAND_PROFILES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setCliBrand(b.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer transition-colors ${
                    cliBrand === b.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-slate-900">{activeCliProfile.label}</strong> · {activeCliProfile.models}
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                Reply attrs: {activeCliProfile.attributes}
              </span>
            </div>
            <pre className="p-3 rounded-lg bg-slate-950 text-emerald-200 text-[11px] font-mono overflow-x-auto leading-relaxed">
              {activeCliProfile.cliTemplate}
            </pre>
          </div>
        </div>

        {actionMsg && (
          <div className="p-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800">
            {actionMsg}
          </div>
        )}
      </div>
    </section>
  );
}
