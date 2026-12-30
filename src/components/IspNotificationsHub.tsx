import { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Mail,
  MessageSquare,
  Plus,
  Send,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  auth,
  connectGoogleWorkspace,
  getWorkspaceAccessToken,
  subscribeWorkspaceToken,
} from '../firebase';
import { NetworkDevice } from '../types/network';
import { IspSuiteState, formatMoney } from '../types/isp';
import {
  GatewayStatus,
  NotificationCategory,
  NotificationChannel,
  NotificationLogEntry,
  NotificationTemplate,
  ResellerBranchRecord,
} from '../types/ispHub';
import { sendGmailEmail, WorkspaceAuthError } from '../utils/googleWorkspaceClient';
import { nowTimestampString } from '../data/initialIspData';

interface IspNotificationsHubProps {
  devices: NetworkDevice[];
  activeDevice: NetworkDevice;
  ispState: IspSuiteState;
  branches: ResellerBranchRecord[];
  templates: NotificationTemplate[];
  logs: NotificationLogEntry[];
  serverBearerToken: string | null;
  canSendNotifications: boolean;
  initialDraft?: { channel: NotificationChannel; subject: string; body: string } | null;
  onClearInitialDraft?: () => void;
  onAddLog: (entry: NotificationLogEntry) => void;
  onAddTemplate: (tpl: NotificationTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

const CATEGORIES: NotificationCategory[] = [
  'Fiber Cut / LOS',
  'Payment Reminder',
  'Account Suspended',
  'Account Reactivated',
  'Maintenance Window',
  'Ticket Update',
  'Optical Warning',
  'Welcome / PPPoE',
  'Reseller Balance',
  'Firewall / DDoS',
];

export function IspNotificationsHub({
  devices,
  activeDevice,
  ispState,
  branches,
  templates,
  logs,
  serverBearerToken,
  canSendNotifications,
  initialDraft,
  onClearInitialDraft,
  onAddLog,
  onAddTemplate,
  onDeleteTemplate,
}: IspNotificationsHubProps) {
  const [channel, setChannel] = useState<NotificationChannel>(initialDraft?.channel ?? 'sms');
  const [category, setCategory] = useState<NotificationCategory>('Fiber Cut / LOS');
  const [recipientType, setRecipientType] = useState<'subscriber' | 'branch' | 'custom'>('subscriber');
  const [selectedSubId, setSelectedSubId] = useState(ispState.subscribers[0]?.id ?? '');
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id ?? '');
  const [selectedDeviceId, setSelectedDeviceId] = useState(activeDevice.id);
  const [recipientInput, setRecipientInput] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [subject, setSubject] = useState(initialDraft?.subject ?? '');
  const [body, setBody] = useState(initialDraft?.body ?? '');
  const [googleToken, setGoogleToken] = useState<string | null>(() => getWorkspaceAccessToken());
  const [gateway, setGateway] = useState<GatewayStatus>({
    smsConfigured: false,
    smsProvider: 'Checking...',
    whatsappConfigured: false,
    whatsappProvider: 'Checking...',
    geminiConfigured: false,
    gmailConnected: false,
    driveConnected: false,
  });
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmGmailOpen, setConfirmGmailOpen] = useState(false);
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [tplName, setTplName] = useState('');
  const [subView, setSubView] = useState<'compose' | 'templates' | 'history'>('compose');

  useEffect(() => {
    return subscribeWorkspaceToken((t) => setGoogleToken(t));
  }, []);

  useEffect(() => {
    if (initialDraft) {
      setChannel(initialDraft.channel);
      setSubject(initialDraft.subject);
      setBody(initialDraft.body);
      setSubView('compose');
      onClearInitialDraft?.();
    }
  }, [initialDraft, onClearInitialDraft]);

  useEffect(() => {
    let active = true;
    fetch('/api/notifications/status')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setGateway((prev) => ({
          ...prev,
          smsConfigured: Boolean(d.smsConfigured),
          smsProvider: String(d.smsProvider ?? 'Not configured'),
          whatsappConfigured: Boolean(d.whatsappConfigured),
          whatsappProvider: String(d.whatsappProvider ?? 'Not configured'),
          geminiConfigured: Boolean(d.geminiConfigured),
        }));
      })
      .catch(() => {
        if (!active) return;
        setGateway((prev) => ({
          ...prev,
          smsProvider: 'Unavailable',
          whatsappProvider: 'Unavailable',
        }));
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedSub = useMemo(
    () => ispState.subscribers.find((s) => s.id === selectedSubId) ?? null,
    [ispState.subscribers, selectedSubId]
  );
  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId]
  );
  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? activeDevice,
    [devices, selectedDeviceId, activeDevice]
  );

  // Auto-fill recipient when changing dropdowns
  useEffect(() => {
    if (recipientType === 'subscriber' && selectedSub) {
      setRecipientName(selectedSub.fullName);
      setRecipientInput(channel === 'email' ? selectedSub.email : selectedSub.phone);
    } else if (recipientType === 'branch' && selectedBranch) {
      setRecipientName(selectedBranch.name);
      setRecipientInput(
        channel === 'email' ? selectedBranch.contactEmail : selectedBranch.contactPhone
      );
    }
  }, [recipientType, selectedSub, selectedBranch, channel]);

  function interpolateTemplate(text: string): string {
    const plan = ispState.plans.find((p) => p.id === selectedSub?.planId);
    const fee = selectedSub ? formatMoney(selectedSub.monthlyFee, selectedSub.currency || ispState.currency) : '';
    const branchAmt = selectedBranch ? formatMoney(selectedBranch.walletBalance, selectedBranch.currency) : '';
    return text
      .replaceAll('{{isp}}', ispState.ispName)
      .replaceAll('{{device}}', `${selectedDevice.vendor} ${selectedDevice.hostname}`)
      .replaceAll('{{zone}}', selectedSub?.zone || selectedBranch?.cityZone || 'Core POP')
      .replaceAll('{{subscriber}}', selectedSub?.fullName || recipientName || 'Customer')
      .replaceAll('{{username}}', selectedSub?.username || 'pppoe_user')
      .replaceAll('{{plan}}', plan?.name || 'Fiber Plan')
      .replaceAll('{{amount}}', recipientType === 'branch' ? branchAmt : fee)
      .replaceAll('{{date}}', selectedSub?.nextBillingDate || new Date().toISOString().slice(0, 10))
      .replaceAll('{{phone}}', ispState.settings?.supportHotline || ispState.settings?.phone || '')
      .replaceAll('{{ticket}}', ispState.tickets[0]?.ticketNumber || 'INC-OPEN')
      .replaceAll('{{rx}}', '-27.4 dBm')
      .replaceAll('{{branch}}', selectedBranch?.name || 'Branch');
  }

  function applyTemplate(tpl: NotificationTemplate) {
    setChannel(tpl.channel);
    setCategory(tpl.category);
    setSubject(interpolateTemplate(tpl.subject));
    setBody(interpolateTemplate(tpl.body));
    setSubView('compose');
  }

  async function buildAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (serverBearerToken) {
      headers.Authorization = `Bearer ${serverBearerToken}`;
    } else if (auth.currentUser) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        if (idToken) headers['X-Firebase-Id-Token'] = idToken;
      } catch {
        // Proceed without Firebase token; server will return 401 cleanly
      }
    }
    return headers;
  }

  async function handleSendSms() {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/notifications/sms/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({ to: recipientInput, message: body }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        provider?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'SMS delivery failed.');
        onAddLog({
          id: `ntf-${Date.now()}`,
          channel: 'sms',
          recipient: recipientInput,
          recipientName: recipientName || 'Recipient',
          deviceRef: selectedDevice.hostname,
          category,
          subject,
          body,
          status: 'Failed',
          provider: gateway.smsProvider,
          detail: data.error || 'HTTP error',
          timestamp: nowTimestampString(),
        });
        return;
      }
      setSuccessMsg(`SMS sent via ${data.provider || gateway.smsProvider} to ${recipientInput}.`);
      onAddLog({
        id: `ntf-${Date.now()}`,
        channel: 'sms',
        recipient: recipientInput,
        recipientName: recipientName || 'Recipient',
        deviceRef: selectedDevice.hostname,
        category,
        subject,
        body,
        status: 'Sent',
        provider: data.provider || gateway.smsProvider,
        detail: 'Accepted by SMS gateway',
        timestamp: nowTimestampString(),
      });
    } catch {
      setErrorMsg('Network error reaching SMS proxy route.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendWhatsAppApi() {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await fetch('/api/notifications/whatsapp/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({ to: recipientInput, message: body }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        provider?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'WhatsApp API delivery failed.');
        onAddLog({
          id: `ntf-${Date.now()}`,
          channel: 'whatsapp',
          recipient: recipientInput,
          recipientName: recipientName || 'Recipient',
          deviceRef: selectedDevice.hostname,
          category,
          subject,
          body,
          status: 'Failed',
          provider: gateway.whatsappProvider,
          detail: data.error || 'HTTP error',
          timestamp: nowTimestampString(),
        });
        return;
      }
      setSuccessMsg(`WhatsApp sent via ${data.provider || gateway.whatsappProvider}.`);
      onAddLog({
        id: `ntf-${Date.now()}`,
        channel: 'whatsapp',
        recipient: recipientInput,
        recipientName: recipientName || 'Recipient',
        deviceRef: selectedDevice.hostname,
        category,
        subject,
        body,
        status: 'Sent',
        provider: data.provider || gateway.whatsappProvider,
        detail: 'Accepted by WhatsApp API',
        timestamp: nowTimestampString(),
      });
    } catch {
      setErrorMsg('Network error reaching WhatsApp proxy route.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectGmail() {
    setErrorMsg(null);
    try {
      const res = await connectGoogleWorkspace();
      setGoogleToken(res.accessToken);
      setSuccessMsg(`Gmail connected for ${res.user.email ?? 'your account'}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not connect Gmail.');
    }
  }

  async function handleConfirmedGmailSend() {
    setConfirmGmailOpen(false);
    if (!googleToken) {
      setErrorMsg('Connect Google Drive & Gmail first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await sendGmailEmail(googleToken, {
        to: recipientInput,
        subject: subject || `${ispState.ispName} — ${category}`,
        bodyText: body,
      });
      setSuccessMsg(`Email sent through Gmail to ${recipientInput}.`);
      onAddLog({
        id: `ntf-${Date.now()}`,
        channel: 'email',
        recipient: recipientInput,
        recipientName: recipientName || 'Recipient',
        deviceRef: selectedDevice.hostname,
        category,
        subject,
        body,
        status: 'Sent',
        provider: 'Gmail API',
        detail: `Message ID ${res.id}`,
        timestamp: nowTimestampString(),
      });
    } catch (err) {
      if (err instanceof WorkspaceAuthError) setGoogleToken(null);
      const msg = err instanceof Error ? err.message : 'Gmail send failed.';
      setErrorMsg(msg);
      onAddLog({
        id: `ntf-${Date.now()}`,
        channel: 'email',
        recipient: recipientInput,
        recipientName: recipientName || 'Recipient',
        deviceRef: selectedDevice.hostname,
        category,
        subject,
        body,
        status: 'Failed',
        provider: 'Gmail API',
        detail: msg,
        timestamp: nowTimestampString(),
      });
    } finally {
      setBusy(false);
    }
  }

  function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!tplName.trim() || !body.trim()) return;
    onAddTemplate({
      id: `tpl-${Date.now()}`,
      name: tplName.trim(),
      category,
      channel,
      subject: subject.trim() || tplName.trim(),
      body: body.trim(),
    });
    setTplName('');
    setShowTemplateForm(false);
    setSuccessMsg('Saved notification template.');
  }

  const whatsappDigits = recipientInput.replace(/[^0-9]/g, '');
  const whatsappLinkHref =
    whatsappDigits.length >= 7
      ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(body || '')}`
      : null;

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            SMS, WhatsApp &amp; Email Notifications
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Dispatch outage alerts, optical warnings, payment reminders, PPPoE welcomes, and reseller balance notices for every brand and device.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              ['compose', 'Compose & Send'],
              ['templates', `Templates (${templates.length})`],
              ['history', `Dispatch Log (${logs.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubView(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                subView === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Gateway Readiness Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-lg bg-white divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">SMS API Gateway</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {gateway.smsConfigured ? gateway.smsProvider : 'Setup in Secrets'}
            </div>
          </div>
          <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
        </div>
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">WhatsApp Notifications</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {gateway.whatsappConfigured ? gateway.whatsappProvider : 'Cloud API / wa.me Ready'}
            </div>
          </div>
          <MessageSquare className="w-4 h-4 text-slate-400 shrink-0" />
        </div>
        <div className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Email (Gmail)</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {googleToken ? 'Gmail Connected' : 'Connect Google'}
            </div>
          </div>
          {!googleToken ? (
            <button
              type="button"
              onClick={() => void handleConnectGmail()}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded whitespace-nowrap cursor-pointer"
            >
              Connect
            </button>
          ) : (
            <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
        </div>
      </div>

      {!canSendNotifications && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Your current role does not have permission to send ISP notifications. Ask a Super Admin to enable &ldquo;SMS / WhatsApp / Email&rdquo;.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center justify-between gap-3">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {subView === 'compose' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['sms', 'whatsapp', 'email'] as NotificationChannel[]).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border whitespace-nowrap cursor-pointer ${
                    channel === ch
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {ch === 'sms' && <Smartphone className="w-3.5 h-3.5" />}
                  {ch === 'whatsapp' && <MessageSquare className="w-3.5 h-3.5" />}
                  {ch === 'email' && <Mail className="w-3.5 h-3.5" />}
                  {ch === 'sms' ? 'SMS API' : ch === 'whatsapp' ? 'WhatsApp' : 'Email (Gmail)'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Recipient Group</span>
                <select
                  value={recipientType}
                  onChange={(e) => setRecipientType(e.target.value as 'subscriber' | 'branch' | 'custom')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value="subscriber">Subscriber / Client</option>
                  <option value="branch">Branch / Reseller</option>
                  <option value="custom">Custom Recipient</option>
                </select>
              </label>

              {recipientType === 'subscriber' && (
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Select Subscriber</span>
                  <select
                    value={selectedSubId}
                    onChange={(e) => setSelectedSubId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {ispState.subscribers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.accountCode})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {recipientType === 'branch' && (
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Select Branch / Reseller</span>
                  <select
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="space-y-1">
                <span className="font-medium text-slate-700">Linked Device (All Brands)</span>
                <select
                  value={selectedDeviceId}
                  onChange={(e) => setSelectedDeviceId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.vendor} · {d.hostname}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">
                  {channel === 'email' ? 'Recipient Email' : 'Recipient Phone (with country code)'}
                </span>
                <input
                  value={recipientInput}
                  onChange={(e) => setRecipientInput(e.target.value)}
                  placeholder={channel === 'email' ? 'customer@example.com' : '+9779841000142'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Alert Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {channel === 'email' && (
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-700">Email Subject</span>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Fiber Maintenance Notice — MA5800-X7-CORE"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </label>
            )}

            <label className="block space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700">Message Body</span>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {body.length} chars
                </span>
              </div>
              <textarea
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write message or pick a template from the right panel..."
                className="w-full px-3 py-2 border border-slate-300 rounded-md resize-y"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowTemplateForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Save as Template
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {channel === 'whatsapp' && whatsappLinkHref && (
                  <a
                    href={whatsappLinkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onAddLog({
                        id: `ntf-${Date.now()}`,
                        channel: 'whatsapp',
                        recipient: recipientInput,
                        recipientName: recipientName || 'Recipient',
                        deviceRef: selectedDevice.hostname,
                        category,
                        subject,
                        body,
                        status: 'Opened WhatsApp',
                        provider: 'WhatsApp Web / App Link',
                        detail: 'Opened wa.me composer',
                        timestamp: nowTimestampString(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 rounded-md whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open WhatsApp Web
                  </a>
                )}

                {channel === 'sms' && (
                  <button
                    type="button"
                    disabled={busy || !canSendNotifications || !recipientInput.trim() || !body.trim()}
                    onClick={() => void handleSendSms()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busy ? 'Sending...' : 'Send SMS via API'}
                  </button>
                )}

                {channel === 'whatsapp' && (
                  <button
                    type="button"
                    disabled={busy || !canSendNotifications || !recipientInput.trim() || !body.trim()}
                    onClick={() => void handleSendWhatsAppApi()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {busy ? 'Sending...' : 'Send via WhatsApp API'}
                  </button>
                )}

                {channel === 'email' && (
                  <button
                    type="button"
                    disabled={busy || !canSendNotifications || !googleToken || !recipientInput.trim() || !body.trim()}
                    onClick={() => setConfirmGmailOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Send Email via Gmail
                  </button>
                )}
              </div>
            </div>

            {showTemplateForm && (
              <form
                onSubmit={handleSaveTemplate}
                className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs"
              >
                <input
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Template name (e.g., Monsoon Fiber Alert)"
                  className="flex-1 min-w-[200px] px-3 py-2 border border-slate-300 rounded-md"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  Save Template
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Quick ISP Templates</h2>
            <p className="text-xs text-slate-500">
              Click any template to auto-fill with live subscriber, branch, plan, NPR price, and device details.
            </p>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="w-full text-left p-3 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {tpl.name}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-slate-500 shrink-0">
                      {tpl.channel}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                    {tpl.body}
                  </div>
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {subView === 'templates' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium">Preview</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {templates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{tpl.name}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{tpl.category}</td>
                    <td className="px-4 py-3 font-mono uppercase text-slate-600">{tpl.channel}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-md truncate">{tpl.body}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded cursor-pointer"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${tpl.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subView === 'history' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No notifications dispatched yet. Send an SMS, WhatsApp, or Gmail alert from Compose &amp; Send.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Time</th>
                    <th className="px-4 py-2.5 font-medium">Channel</th>
                    <th className="px-4 py-2.5 font-medium">Recipient</th>
                    <th className="px-4 py-2.5 font-medium">Device</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Provider / Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                        {entry.timestamp}
                      </td>
                      <td className="px-4 py-3 font-mono uppercase text-slate-700">{entry.channel}</td>
                      <td className="px-4 py-3 text-slate-900 whitespace-nowrap">
                        <div>{entry.recipientName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{entry.recipient}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">{entry.deviceRef}</td>
                      <td
                        className={`px-4 py-3 font-semibold whitespace-nowrap ${
                          entry.status === 'Sent'
                            ? 'text-emerald-700'
                            : entry.status === 'Opened WhatsApp'
                              ? 'text-slate-700'
                              : 'text-red-700'
                        }`}
                      >
                        {entry.status}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                        {entry.provider} · {entry.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Explicit Confirmation Modal before sending email via Gmail */}
      {confirmGmailOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setConfirmGmailOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900">
              Send Email via Your Gmail Account?
            </h3>
            <div className="text-xs text-slate-600 space-y-1.5">
              <div>
                <strong>To:</strong> <span className="font-mono">{recipientInput}</span>
              </div>
              <div>
                <strong>Subject:</strong> {subject || `${ispState.ispName} — ${category}`}
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-slate-700 whitespace-pre-wrap max-h-36 overflow-y-auto">
                {body}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmGmailOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmedGmailSend()}
                className="px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
              >
                Confirm Send Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
