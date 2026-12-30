import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudUpload,
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  subscribeWorkspaceToken,
} from '../firebase';
import { NetworkDevice } from '../types/network';
import { IspSuiteState } from '../types/isp';
import { DriveBackupItem, IspHubState } from '../types/ispHub';
import {
  deleteDriveBackup,
  downloadDriveBackup,
  FullBackupPayload,
  listDriveBackups,
  uploadDriveBackup,
  WorkspaceAuthError,
} from '../utils/googleWorkspaceClient';
import { downloadTextFile, nowTimestampString } from '../data/initialIspData';

interface IspBackupSyncCenterProps {
  devices: NetworkDevice[];
  ispState: IspSuiteState;
  ispHubState: IspHubState;
  actorName: string;
  canManageBackups: boolean;
  onRestoreBackup: (payload: FullBackupPayload) => void;
  onUpdateDriveMeta: (patch: {
    lastDriveBackupAt: string;
    lastDriveBackupFileId: string;
    lastDriveBackupFileName: string;
    autoRemindHours?: number;
  }) => void;
}

type ConfirmAction =
  | { kind: 'upload-new' }
  | { kind: 'overwrite'; item: DriveBackupItem }
  | { kind: 'restore'; item: DriveBackupItem }
  | { kind: 'delete'; item: DriveBackupItem }
  | { kind: 'restore-local'; payload: FullBackupPayload; fileName: string };

export function IspBackupSyncCenter({
  devices,
  ispState,
  ispHubState,
  actorName,
  canManageBackups,
  onRestoreBackup,
  onUpdateDriveMeta,
}: IspBackupSyncCenterProps) {
  const [token, setToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [connecting, setConnecting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [backups, setBackups] = useState<DriveBackupItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [backupName, setBackupName] = useState(() => {
    const day = new Date().toISOString().slice(0, 10);
    return `optiroute-isp-backup-${day}.json`;
  });
  const [backupNote, setBackupNote] = useState(
    'Full ISP snapshot: all brands, devices, plans, subscribers, billing, RADIUS & privileges'
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return subscribeWorkspaceToken((next) => setToken(next));
  }, []);

  const fetchBackups = useCallback(async (accessToken: string) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const files = await listDriveBackups(accessToken);
      setBackups(files);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Failed to list Google Drive backups.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void fetchBackups(token);
    }
  }, [token, fetchBackups]);

  function buildPayload(): FullBackupPayload {
    return {
      schemaVersion: '2.0',
      exportedAt: new Date().toISOString(),
      app: 'OptiRoute Console',
      exportedBy: actorName,
      devices,
      ispState,
      ispHubState,
    };
  }

  async function handleConnectGoogle() {
    setConnecting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await connectGoogleWorkspace();
      setToken(res.accessToken);
      setStatusMsg(`Connected Google Drive for ${res.user.email ?? 'your account'}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Google Drive connection was cancelled or blocked.'
      );
    } finally {
      setConnecting(false);
    }
  }

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    const action = confirmAction;
    setConfirmAction(null);
    setErrorMsg(null);
    setStatusMsg(null);

    if (action.kind === 'restore-local') {
      onRestoreBackup(action.payload);
      setStatusMsg(`Restored local backup "${action.fileName}" into OptiRoute Console.`);
      return;
    }

    if (!token) {
      setErrorMsg('Connect Google Drive first to run this operation.');
      return;
    }

    try {
      if (action.kind === 'upload-new') {
        setBusyAction('Uploading backup to Google Drive...');
        const saved = await uploadDriveBackup(token, buildPayload(), {
          fileName: backupName,
          description: backupNote,
        });
        onUpdateDriveMeta({
          lastDriveBackupAt: nowTimestampString(),
          lastDriveBackupFileId: saved.id,
          lastDriveBackupFileName: saved.name,
        });
        setStatusMsg(`Uploaded "${saved.name}" to Google Drive.`);
        await fetchBackups(token);
      } else if (action.kind === 'overwrite') {
        setBusyAction(`Syncing "${action.item.name}"...`);
        const saved = await uploadDriveBackup(token, buildPayload(), {
          fileName: action.item.name,
          description: backupNote,
          existingFileId: action.item.id,
        });
        onUpdateDriveMeta({
          lastDriveBackupAt: nowTimestampString(),
          lastDriveBackupFileId: saved.id,
          lastDriveBackupFileName: saved.name,
        });
        setStatusMsg(`Updated "${saved.name}" in Google Drive.`);
        await fetchBackups(token);
      } else if (action.kind === 'restore') {
        setBusyAction(`Restoring "${action.item.name}"...`);
        const payload = await downloadDriveBackup(token, action.item.id);
        onRestoreBackup(payload);
        setStatusMsg(`Restored "${action.item.name}" (${payload.devices.length} device(s)).`);
      } else if (action.kind === 'delete') {
        setBusyAction(`Deleting "${action.item.name}"...`);
        await deleteDriveBackup(token, action.item.id);
        setBackups((prev) => prev.filter((b) => b.id !== action.item.id));
        setStatusMsg(`Deleted "${action.item.name}" from Google Drive.`);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setToken(null);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Google Drive operation failed.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDownloadDriveFile(item: DriveBackupItem) {
    if (!token) return;
    setBusyAction(`Downloading "${item.name}"...`);
    setErrorMsg(null);
    try {
      const payload = await downloadDriveBackup(token, item.id);
      downloadTextFile(
        item.name,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8'
      );
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setToken(null);
      setErrorMsg(err instanceof Error ? err.message : 'Could not download backup.');
    } finally {
      setBusyAction(null);
    }
  }

  function handleExportLocalJson() {
    const payload = buildPayload();
    downloadTextFile(
      backupName.trim() || `optiroute-isp-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setStatusMsg('Downloaded full ISP JSON backup file to your computer.');
  }

  function handleLocalFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '')) as Partial<FullBackupPayload>;
        if (!parsed || !Array.isArray(parsed.devices)) {
          setErrorMsg('Invalid backup JSON file. Expected an OptiRoute Console snapshot.');
          return;
        }
        setConfirmAction({
          kind: 'restore-local',
          fileName: file.name,
          payload: {
            schemaVersion: String(parsed.schemaVersion ?? '1.0'),
            exportedAt: String(parsed.exportedAt ?? new Date().toISOString()),
            app: String(parsed.app ?? 'OptiRoute Console'),
            exportedBy: String(parsed.exportedBy ?? 'local'),
            devices: parsed.devices,
            ispState: parsed.ispState,
            ispHubState: parsed.ispHubState,
          },
        });
      } catch {
        setErrorMsg('Could not parse the selected JSON file.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Google Drive Backup &amp; Sync
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Back up, sync, download, and restore all multi-brand devices, VLANs, ONTs, firewall scripts, subscribers, Nepali billing records, NAS/RADIUS configs, and user privileges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportLocalJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Local JSON
          </button>

          <button
            type="button"
            disabled={!canManageBackups}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Local JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleLocalFilePicked}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => void handleConnectGoogle()}
            disabled={connecting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5" />
            {connecting
              ? 'Connecting...'
              : token
                ? 'Reconnect Google Drive'
                : 'Connect Google Drive & Gmail'}
          </button>
        </div>
      </div>

      {/* Snapshot Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Fleet Devices</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {devices.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Subscribers &amp; Plans</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {ispState.subscribers.length} / {ispState.plans.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Branches / NAS</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {ispHubState.branches.length} / {ispHubState.nasEntries.length}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Drive Status</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            {token ? 'Connected (Live)' : 'Not Connected'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Last Cloud Sync</div>
          <div className="mt-1 text-xs font-mono text-slate-700 tabular-nums">
            {ispHubState.lastDriveBackupAt ?? 'Never'}
          </div>
        </div>
      </div>

      {!canManageBackups && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Your current role does not have backup write/restore permission. You can still export a local JSON snapshot if needed.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-600 hover:text-red-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-3">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {busyAction && (
        <div className="p-3 bg-slate-900 text-white rounded-lg text-xs flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {busyAction}
        </div>
      )}

      {/* Upload / Sync Form */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Create or Sync Cloud Snapshot
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Saves only OptiRoute Console backup files to your Google Drive using per-file access.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span>Remind every</span>
            <select
              value={ispHubState.autoRemindHours}
              onChange={(e) =>
                onUpdateDriveMeta({
                  lastDriveBackupAt: ispHubState.lastDriveBackupAt ?? '',
                  lastDriveBackupFileId: ispHubState.lastDriveBackupFileId ?? '',
                  lastDriveBackupFileName: ispHubState.lastDriveBackupFileName ?? '',
                  autoRemindHours: Number(e.target.value) || 24,
                })
              }
              className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
            >
              <option value={6}>6 hours</option>
              <option value={12}>12 hours</option>
              <option value={24}>24 hours</option>
              <option value={72}>3 days</option>
              <option value={168}>7 days</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Backup File Name</span>
            <input
              value={backupName}
              onChange={(e) => setBackupName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Snapshot Notes</span>
            <input
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!token || !canManageBackups || Boolean(busyAction)}
            onClick={() => setConfirmAction({ kind: 'upload-new' })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            Upload New Backup to Google Drive
          </button>

          {!token && (
            <span className="text-xs text-slate-500">
              Click <strong>Connect Google Drive &amp; Gmail</strong> above to unlock live cloud backup and sync.
            </span>
          )}
        </div>
      </section>

      {/* Google Drive Backups Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Saved Google Drive Snapshots
          </h2>
          <button
            type="button"
            disabled={!token || loadingList}
            onClick={() => token && void fetchBackups(token)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            Refresh List
          </button>
        </div>

        {!token ? (
          <div className="p-8 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-900">
              Connect Google Drive to view your cloud backups
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Once connected, every backup created from OptiRoute Console will appear here so you can sync, restore, download, or remove snapshots anytime.
            </p>
          </div>
        ) : loadingList ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Loading backup files from Google Drive...
          </div>
        ) : backups.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No OptiRoute backups found in Google Drive yet. Click <strong>Upload New Backup to Google Drive</strong> above to save your first snapshot.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">File Name</th>
                  <th className="px-4 py-2.5 font-medium">Notes</th>
                  <th className="px-4 py-2.5 font-medium">Last Modified</th>
                  <th className="px-4 py-2.5 font-medium text-right">Size</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {backups.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {item.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[260px] truncate">
                      {item.description || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                      {new Date(item.modifiedTime).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 text-right whitespace-nowrap tabular-nums">
                      {(item.size / 1024).toFixed(1)} KB
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!canManageBackups || Boolean(busyAction)}
                          onClick={() => setConfirmAction({ kind: 'overwrite', item })}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded disabled:opacity-40 cursor-pointer"
                        >
                          Sync Update
                        </button>
                        <button
                          type="button"
                          disabled={!canManageBackups || Boolean(busyAction)}
                          onClick={() => setConfirmAction({ kind: 'restore', item })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-800 border border-emerald-300 hover:bg-emerald-50 rounded disabled:opacity-40 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => void handleDownloadDriveFile(item)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 hover:bg-slate-100 rounded disabled:opacity-40 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canManageBackups || Boolean(busyAction)}
                          onClick={() => setConfirmAction({ kind: 'delete', item })}
                          className="px-2.5 py-1 text-[11px] font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded disabled:opacity-40 cursor-pointer"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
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

      {/* Mandatory Explicit Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              {confirmAction.kind === 'upload-new'
                ? 'Upload New Google Drive Backup?'
                : confirmAction.kind === 'overwrite'
                  ? 'Overwrite Existing Drive Backup?'
                  : confirmAction.kind === 'delete'
                    ? 'Delete Backup from Google Drive?'
                    : 'Restore Full ISP Configuration?'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmAction.kind === 'upload-new' &&
                `This will create "${backupName}" in your Google Drive containing ${devices.length} device(s), ${ispState.subscribers.length} subscriber(s), ${ispState.plans.length} plan(s), billing records, RADIUS/NAS configs, and user privileges.`}
              {confirmAction.kind === 'overwrite' &&
                `This will replace the contents of "${confirmAction.item.name}" in your Google Drive with the current console state.`}
              {confirmAction.kind === 'delete' &&
                `This will permanently delete "${confirmAction.item.name}" from your Google Drive. This cannot be undone.`}
              {confirmAction.kind === 'restore' &&
                `This will replace your current console devices, subscribers, plans, tickets, billing ledger, and RADIUS settings with "${confirmAction.item.name}".`}
              {confirmAction.kind === 'restore-local' &&
                `This will replace your current console data with local file "${confirmAction.fileName}" (${confirmAction.payload.devices.length} device(s)).`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 text-xs font-medium text-white rounded-md cursor-pointer ${
                  confirmAction.kind === 'delete'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-slate-900 hover:bg-slate-800'
                }`}
              >
                {confirmAction.kind === 'delete'
                  ? 'Confirm Delete'
                  : confirmAction.kind === 'restore' || confirmAction.kind === 'restore-local'
                    ? 'Confirm Restore'
                    : 'Confirm Upload'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
