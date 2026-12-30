import { DriveBackupItem } from '../types/ispHub';

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

export interface FullBackupPayload {
  schemaVersion: string;
  exportedAt: string;
  app: string;
  exportedBy: string;
  devices: unknown[];
  ispState: unknown;
  ispHubState: unknown;
}

function sanitizeHeaderValue(raw: string): string {
  return raw.replace(/[\r\n]+/g, ' ').trim();
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function parseGoogleError(res: Response, fallback: string): Promise<Error> {
  if (res.status === 401 || res.status === 403) {
    return new WorkspaceAuthError(
      'Google Drive/Gmail permission expired or needs reconnection. Click "Connect Google Drive & Gmail" to sign in again.',
      res.status
    );
  }
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body?.error?.message) {
      return new Error(body.error.message);
    }
  } catch {
    // Ignore JSON parse failure
  }
  return new Error(fallback);
}

export async function listDriveBackups(
  accessToken: string
): Promise<DriveBackupItem[]> {
  const q = encodeURIComponent(
    "appProperties has { key='optirouteBackup' and value='true' } and trashed = false"
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime,size,description)');
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=30&fields=${fields}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw await parseGoogleError(res, 'Could not list Google Drive backups.');
  }
  const data = (await res.json()) as {
    files?: Array<{
      id?: string;
      name?: string;
      modifiedTime?: string;
      size?: string;
      description?: string;
    }>;
  };
  return (data.files ?? [])
    .filter((f): f is { id: string; name: string; modifiedTime?: string; size?: string; description?: string } => Boolean(f.id && f.name))
    .map((f) => ({
      id: f.id,
      name: f.name,
      modifiedTime: f.modifiedTime ?? new Date().toISOString(),
      size: Number(f.size ?? 0),
      description: f.description,
    }));
}

export async function uploadDriveBackup(
  accessToken: string,
  payload: FullBackupPayload,
  options: {
    fileName: string;
    description: string;
    existingFileId?: string | null;
  }
): Promise<DriveBackupItem> {
  const safeName = options.fileName.trim().slice(0, 120) || `optiroute-backup-${Date.now()}.json`;
  const metadata: Record<string, unknown> = {
    name: safeName,
    description: options.description.slice(0, 240),
    mimeType: 'application/json',
    appProperties: {
      optirouteBackup: 'true',
      schemaVersion: payload.schemaVersion,
    },
  };

  const boundary = `optiroute_boundary_${Date.now().toString(36)}`;
  const jsonBody = JSON.stringify(payload, null, 2);
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonBody,
    `--${boundary}--`,
  ].join('\r\n');

  const isUpdate = Boolean(options.existingFileId);
  const url = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(options.existingFileId!)}?uploadType=multipart&fields=id,name,modifiedTime,size,description`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size,description';

  const res = await fetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    throw await parseGoogleError(
      res,
      isUpdate ? 'Could not update Google Drive backup.' : 'Could not upload backup to Google Drive.'
    );
  }
  const f = (await res.json()) as {
    id: string;
    name: string;
    modifiedTime?: string;
    size?: string;
    description?: string;
  };
  return {
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime ?? new Date().toISOString(),
    size: Number(f.size ?? jsonBody.length),
    description: f.description,
  };
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string
): Promise<FullBackupPayload> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw await parseGoogleError(res, 'Could not download backup from Google Drive.');
  }
  const parsed = (await res.json()) as Partial<FullBackupPayload>;
  if (!parsed || !Array.isArray(parsed.devices)) {
    throw new Error('The selected Drive file is not a valid OptiRoute Console backup.');
  }
  return {
    schemaVersion: String(parsed.schemaVersion ?? '1.0'),
    exportedAt: String(parsed.exportedAt ?? new Date().toISOString()),
    app: String(parsed.app ?? 'OptiRoute Console'),
    exportedBy: String(parsed.exportedBy ?? 'unknown'),
    devices: parsed.devices,
    ispState: parsed.ispState,
    ispHubState: parsed.ispHubState,
  };
}

export async function deleteDriveBackup(
  accessToken: string,
  fileId: string
): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    throw await parseGoogleError(res, 'Could not delete Google Drive backup.');
  }
}

export async function sendGmailEmail(
  accessToken: string,
  input: {
    to: string;
    subject: string;
    bodyText: string;
  }
): Promise<{ id: string }> {
  const cleanTo = sanitizeHeaderValue(input.to);
  if (!cleanTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanTo)) {
    throw new Error('Enter a valid recipient email address.');
  }
  const cleanSubject = sanitizeHeaderValue(input.subject) || 'OptiRoute ISP Notification';
  const encodedSubject = `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(cleanSubject)))}?=`;

  const rfc2822 = [
    `To: ${cleanTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    input.bodyText.replace(/\r?\n/g, '\r\n'),
  ].join('\r\n');

  const raw = utf8ToBase64Url(rfc2822);

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );
  if (!res.ok) {
    throw await parseGoogleError(res, 'Could not send email via Gmail.');
  }
  const data = (await res.json()) as { id?: string };
  return { id: data.id ?? 'sent' };
}
