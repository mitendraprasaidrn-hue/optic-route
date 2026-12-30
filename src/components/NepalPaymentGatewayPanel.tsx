import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { auth } from '../firebase';
import {
  IspBillingSettings,
  PaymentMethod,
  PaymentTransaction,
  ServicePlan,
  SubscriberRecord,
  formatMoney,
} from '../types/isp';
import { nowTimestampString } from '../data/initialIspData';

interface GatewayInfo {
  configured: boolean;
  mode: string;
  envVars: string[];
}

export interface NepalGatewayStatus {
  esewa: GatewayInfo;
  khalti: GatewayInfo;
  fonepay: GatewayInfo;
  imepay: GatewayInfo;
  connectips: GatewayInfo;
  callbackBase: string;
}

interface NepalPaymentGatewayPanelProps {
  settings: IspBillingSettings;
  plans: ServicePlan[];
  subscribers: SubscriberRecord[];
  actorName: string;
  serverBearerToken: string | null;
  computeTaxBreakdown: (grossAmount: number, discount: number) => {
    subtotal: number;
    tscAmount: number;
    vatAmount: number;
    total: number;
  };
  nextInvoiceNo: () => string;
  onUpdateSubscriber: (sub: SubscriberRecord) => void;
  onRecordPayment: (payment: PaymentTransaction) => void;
  onOpenSettings: () => void;
}

const GATEWAY_LABELS: Record<keyof Omit<NepalGatewayStatus, 'callbackBase'>, { name: string; desc: string }> = {
  esewa: { name: 'eSewa ePay v2', desc: 'HMAC-SHA256 signed checkout & server transaction status lookup' },
  khalti: { name: 'Khalti ePayment v2', desc: 'Hosted payment URL initiation & pidx server lookup verification' },
  fonepay: { name: 'Fonepay', desc: 'HMAC-SHA512 signed merchant payment request for Nepal banks & wallets' },
  imepay: { name: 'IME Pay', desc: 'Merchant wallet reference & server environment credentials' },
  connectips: { name: 'ConnectIPS', desc: 'NCHL inter-bank payment credentials & invoice reference' },
};

export function NepalPaymentGatewayPanel({
  settings,
  plans,
  subscribers,
  actorName,
  serverBearerToken,
  computeTaxBreakdown,
  nextInvoiceNo,
  onUpdateSubscriber,
  onRecordPayment,
  onOpenSettings,
}: NepalPaymentGatewayPanelProps) {
  const [status, setStatus] = useState<NepalGatewayStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Initiate checkout state
  const [initGateway, setInitGateway] = useState<'esewa' | 'khalti' | 'fonepay'>('esewa');
  const [initSubId, setInitSubId] = useState(subscribers[0]?.id ?? '');
  const [initMonths, setInitMonths] = useState(1);
  const [initBusy, setInitBusy] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [initResult, setInitResult] = useState<{
    gateway: string;
    mode: string;
    reference: string;
    paymentUrl?: string | null;
    actionUrl?: string;
    fields?: Record<string, string>;
  } | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Verify transaction state
  const [verifyGateway, setVerifyGateway] = useState<'esewa' | 'khalti'>('esewa');
  const [verifySubId, setVerifySubId] = useState(subscribers[0]?.id ?? '');
  const [verifyRef, setVerifyRef] = useState('');
  const [verifyAmount, setVerifyAmount] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<{
    gateway: string;
    verified: boolean;
    status: string;
    refId: string;
    amountNpr: number;
  } | null>(null);
  const [recordedMsg, setRecordedMsg] = useState<string | null>(null);

  const curCode = settings.currencyCode || 'NPR';
  const curSymbol = settings.currencySymbol || 'Rs.';

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/payments/nepal/status');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as NepalGatewayStatus;
      setStatus(data);
    } catch {
      setStatusError('Could not reach the payment gateway status endpoint.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  async function buildAuthHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (serverBearerToken) {
      headers.Authorization = `Bearer ${serverBearerToken}`;
    } else if (auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) headers['X-Firebase-Id-Token'] = token;
      } catch {
        // Proceed; server will respond with 401 if unauthenticated
      }
    }
    return headers;
  }

  const selectedInitSub = subscribers.find((s) => s.id === initSubId) ?? subscribers[0] ?? null;
  const selectedInitTax = selectedInitSub
    ? computeTaxBreakdown(selectedInitSub.monthlyFee * Math.max(1, initMonths), 0)
    : null;

  async function handleInitiate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInitSub || !selectedInitTax) return;
    setInitBusy(true);
    setInitError(null);
    setInitResult(null);

    try {
      const headers = await buildAuthHeaders();
      const orderId = `OPT-${selectedInitSub.accountCode.replace(/[^a-zA-Z0-9_-]/g, '')}-${Date.now().toString().slice(-6)}`;
      let res: Response;

      if (initGateway === 'esewa') {
        res = await fetch('/api/payments/nepal/esewa/initiate', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            amount: selectedInitTax.subtotal,
            taxAmount: Number((selectedInitTax.tscAmount + selectedInitTax.vatAmount).toFixed(2)),
            serviceCharge: 0,
            transactionUuid: orderId,
          }),
        });
      } else if (initGateway === 'khalti') {
        res = await fetch('/api/payments/nepal/khalti/initiate', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            amountNpr: selectedInitTax.total,
            purchaseOrderId: orderId,
            purchaseOrderName: `${selectedInitSub.accountCode} ${initMonths}mo Internet`,
            customerName: selectedInitSub.fullName,
            customerEmail: selectedInitSub.email,
            customerPhone: selectedInitSub.phone,
          }),
        });
      } else {
        res = await fetch('/api/payments/nepal/fonepay/sign', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            amount: selectedInitTax.total,
            prn: orderId,
            remarks1: selectedInitSub.accountCode,
            remarks2: `${initMonths}mo ISP Plan`,
          }),
        });
      }

      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setInitError(typeof data.error === 'string' ? data.error : `Gateway returned HTTP ${res.status}.`);
        return;
      }

      const ref =
        initGateway === 'esewa'
          ? String(data.transactionUuid ?? orderId)
          : initGateway === 'khalti'
            ? String(data.pidx ?? orderId)
            : String(data.prn ?? orderId);

      setInitResult({
        gateway: String(data.gateway ?? initGateway),
        mode: String(data.mode ?? 'sandbox'),
        reference: ref,
        paymentUrl: typeof data.paymentUrl === 'string' ? data.paymentUrl : null,
        actionUrl: typeof data.actionUrl === 'string' ? data.actionUrl : undefined,
        fields:
          data.fields && typeof data.fields === 'object'
            ? (data.fields as Record<string, string>)
            : undefined,
      });

      if (initGateway === 'esewa' || initGateway === 'khalti') {
        setVerifyGateway(initGateway);
        setVerifySubId(selectedInitSub.id);
        setVerifyRef(ref);
        setVerifyAmount(selectedInitTax.total.toFixed(2));
      }
    } catch {
      setInitError('Could not connect to server payment route.');
    } finally {
      setInitBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyResult(null);
    setRecordedMsg(null);

    try {
      const headers = await buildAuthHeaders();
      const endpoint =
        verifyGateway === 'esewa'
          ? '/api/payments/nepal/esewa/verify'
          : '/api/payments/nepal/khalti/verify';
      const body =
        verifyGateway === 'esewa'
          ? { transactionUuid: verifyRef.trim(), totalAmount: Number(verifyAmount) }
          : { pidx: verifyRef.trim() };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setVerifyError(typeof data.error === 'string' ? data.error : `Lookup failed (HTTP ${res.status}).`);
        return;
      }

      setVerifyResult({
        gateway: String(data.gateway ?? verifyGateway),
        verified: Boolean(data.verified),
        status: String(data.status ?? 'Unknown'),
        refId: String(data.refId ?? data.transactionId ?? verifyRef.trim()),
        amountNpr: Number(data.totalAmount ?? data.totalAmountNpr ?? verifyAmount) || 0,
      });
    } catch {
      setVerifyError('Could not reach payment verification endpoint.');
    } finally {
      setVerifyBusy(false);
    }
  }

  function handleRecordVerifiedPayment() {
    if (!verifyResult || !verifyResult.verified) return;
    const sub = subscribers.find((s) => s.id === verifySubId) ?? subscribers[0];
    if (!sub) return;
    const plan = plans.find((p) => p.id === sub.planId);
    const gross = verifyResult.amountNpr || sub.monthlyFee;
    const tax = computeTaxBreakdown(gross, 0);
    const method: PaymentMethod = verifyGateway === 'esewa' ? 'eSewa' : 'Khalti';

    const daysToAdd = plan?.validityDays || settings.defaultCycleDays || 30;
    const base = new Date(sub.nextBillingDate);
    const start = Number.isNaN(base.getTime()) || base.getTime() < Date.now() ? new Date() : base;
    const next = new Date(start.getTime() + daysToAdd * 86400 * 1000);
    const todayStr = new Date().toISOString().slice(0, 10);

    onUpdateSubscriber({
      ...sub,
      status: 'Active',
      lastPaymentDate: todayStr,
      nextBillingDate: next.toISOString().slice(0, 10),
    });

    const tx: PaymentTransaction = {
      id: `pay-${Date.now()}`,
      invoiceNumber: nextInvoiceNo(),
      subscriberId: sub.id,
      accountCode: sub.accountCode,
      subscriberName: sub.fullName,
      branchId: sub.branchId,
      branchName: sub.branchName,
      type: 'Recharge',
      planName: plan?.name || 'Internet Plan',
      durationMonths: 1,
      subtotal: tax.subtotal,
      discount: 0,
      tscAmount: tax.tscAmount,
      vatAmount: tax.vatAmount,
      totalAmount: tax.total,
      currency: curCode,
      method,
      reference: verifyResult.refId,
      actor: actorName,
      timestamp: nowTimestampString(),
      notes: `Verified via ${verifyResult.gateway} (${verifyResult.status})`,
    };
    onRecordPayment(tx);
    setRecordedMsg(`Recorded verified ${method} payment (${tx.invoiceNumber}) for ${sub.fullName}.`);
  }

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      // Fallback ignored in restricted frames
    }
  }

  const gatewayKeys = Object.keys(GATEWAY_LABELS) as Array<keyof typeof GATEWAY_LABELS>;

  return (
    <div className="space-y-5">
      {/* Header & Gateway Connection Status Grid */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Nepal Payment Gateways (Server-Verified)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect eSewa, Khalti, Fonepay, IME Pay, and ConnectIPS securely. Merchant secret keys stay exclusively on your server in <strong>Settings &rarr; Secrets</strong> or <code className="font-mono">.env</code> — never in browser code.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Edit Merchant Refs
            </button>
            <button
              type="button"
              onClick={() => void fetchStatus()}
              disabled={loadingStatus}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
          </div>
        </div>

        {statusError && (
          <div className="p-3 rounded-md border border-red-200 bg-red-50 text-xs text-red-700">
            {statusError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {gatewayKeys.map((key) => {
            const meta = GATEWAY_LABELS[key];
            const info = status?.[key];
            const connected = Boolean(info?.configured);
            return (
              <div
                key={key}
                className="p-4 rounded-md border border-slate-200 bg-slate-50/50 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">{meta.name}</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        connected
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {connected ? `Connected (${info?.mode})` : 'Secrets Needed'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{meta.desc}</p>
                </div>
                {info && (
                  <div className="pt-2 border-t border-slate-200 text-[10px] font-mono text-slate-600 break-words">
                    {info.envVars.join(' · ')}
                  </div>
                )}
              </div>
            );
          })}

          <div className="p-4 rounded-md border border-slate-200 bg-white space-y-1.5">
            <div className="text-xs font-semibold text-slate-900">Invoice Merchant Refs</div>
            <div className="text-[11px] text-slate-600 space-y-0.5 font-mono">
              <div>eSewa: {settings.esewaMerchantRef || 'Not set'}</div>
              <div>Khalti: {settings.khaltiMerchantRef || 'Not set'}</div>
              <div>Fonepay: {settings.fonepayMerchantRef || 'Not set'}</div>
              <div>IME Pay: {settings.imePayMerchantRef || 'Not set'}</div>
            </div>
            {status?.callbackBase && (
              <div className="pt-1.5 border-t border-slate-100 text-[10px] text-slate-500 font-mono truncate" title={status.callbackBase}>
                Callback: {status.callbackBase}/?payment=...
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Two-Column Interactive Workspace: Initiate Checkout + Verify Transaction */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Initiate Signed Payment Request */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Create Signed Payment Request
            </h3>
          </div>

          <form onSubmit={(e) => void handleInitiate(e)} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['esewa', 'khalti', 'fonepay'] as const).map((gw) => (
                <button
                  key={gw}
                  type="button"
                  onClick={() => {
                    setInitGateway(gw);
                    setInitError(null);
                    setInitResult(null);
                  }}
                  className={`py-2 px-3 rounded-md border font-medium cursor-pointer ${
                    initGateway === gw
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {gw === 'esewa' ? 'eSewa v2' : gw === 'khalti' ? 'Khalti v2' : 'Fonepay'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Subscriber</span>
                <select
                  value={initSubId || subscribers[0]?.id || ''}
                  onChange={(e) => setInitSubId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {subscribers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({formatMoney(s.monthlyFee, curCode, curSymbol)}/mo)
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Months</span>
                <select
                  value={initMonths}
                  onChange={(e) => setInitMonths(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value={1}>1 Month</option>
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={12}>12 Months</option>
                </select>
              </label>
            </div>

            {selectedInitTax && (
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200 font-mono flex flex-wrap justify-between gap-2">
                <span>Subtotal: {formatMoney(selectedInitTax.subtotal, curCode, curSymbol)}</span>
                <span className="font-bold text-slate-900">
                  Total: {formatMoney(selectedInitTax.total, curCode, curSymbol)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={initBusy || !selectedInitSub}
              className="w-full py-2.5 px-4 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 rounded-md cursor-pointer"
            >
              {initBusy ? 'Signing on Server...' : `Generate ${initGateway.toUpperCase()} Payment Request`}
            </button>
          </form>

          {initError && (
            <div className="p-3 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900">
              {initError}
            </div>
          )}

          {initResult && (
            <div className="p-3.5 rounded-md border border-emerald-200 bg-emerald-50/70 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-950">
                  Signed {initResult.gateway} Request Ready ({initResult.mode})
                </span>
                <span className="font-mono text-[11px] text-emerald-800">{initResult.reference}</span>
              </div>
              {initResult.paymentUrl && initResult.paymentUrl.startsWith('https://') && (
                <a
                  href={initResult.paymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 text-white font-medium hover:bg-emerald-800"
                >
                  Open {initResult.gateway} Checkout
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {initResult.fields && (
                <div className="space-y-1.5">
                  <pre className="p-2.5 rounded bg-slate-950 text-slate-100 text-[10px] font-mono overflow-x-auto max-h-40">
                    {JSON.stringify({ actionUrl: initResult.actionUrl, fields: initResult.fields }, null, 2)}
                  </pre>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(JSON.stringify({ actionUrl: initResult.actionUrl, fields: initResult.fields }, null, 2))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedPayload ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    {copiedPayload ? 'Copied' : 'Copy Signed Payload'}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Verify Transaction & Auto-Record to Ledger */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-800" />
            <h3 className="text-sm font-semibold text-slate-900">
              Verify Payment &amp; Auto-Credit Subscriber
            </h3>
          </div>

          <form onSubmit={(e) => void handleVerify(e)} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              {(['esewa', 'khalti'] as const).map((gw) => (
                <button
                  key={gw}
                  type="button"
                  onClick={() => {
                    setVerifyGateway(gw);
                    setVerifyError(null);
                    setVerifyResult(null);
                  }}
                  className={`py-2 px-3 rounded-md border font-medium cursor-pointer ${
                    verifyGateway === gw
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {gw === 'esewa' ? 'Verify eSewa' : 'Verify Khalti'}
                </button>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Subscriber to Renew</span>
              <select
                value={verifySubId || subscribers[0]?.id || ''}
                onChange={(e) => setVerifySubId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {subscribers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.accountCode})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">
                  {verifyGateway === 'esewa' ? 'Transaction UUID *' : 'Khalti pidx Token *'}
                </span>
                <input
                  required
                  value={verifyRef}
                  onChange={(e) => setVerifyRef(e.target.value)}
                  placeholder={verifyGateway === 'esewa' ? 'OPT-SUB01-...' : 'pidx from Khalti'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              {verifyGateway === 'esewa' && (
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Total Paid ({curCode}) *</span>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="1"
                    value={verifyAmount}
                    onChange={(e) => setVerifyAmount(e.target.value)}
                    placeholder="e.g., 1500"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                  />
                </label>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyBusy || !verifyRef.trim()}
              className="w-full py-2.5 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md cursor-pointer"
            >
              {verifyBusy ? 'Checking Gateway...' : 'Check Payment Status'}
            </button>
          </form>

          {verifyError && (
            <div className="p-3 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900">
              {verifyError}
            </div>
          )}

          {verifyResult && (
            <div
              className={`p-3.5 rounded-md border text-xs space-y-2 ${
                verifyResult.verified
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <div className="font-semibold">
                {verifyResult.gateway} Status: {verifyResult.status}
              </div>
              <div className="font-mono text-[11px]">
                Ref: {verifyResult.refId} · Amount: {formatMoney(verifyResult.amountNpr, curCode, curSymbol)}
              </div>
              {verifyResult.verified && (
                <button
                  type="button"
                  onClick={handleRecordVerifiedPayment}
                  className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-medium cursor-pointer"
                >
                  Record Verified Payment &amp; Renew
                </button>
              )}
            </div>
          )}

          {recordedMsg && (
            <div className="p-3 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-900">
              {recordedMsg}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
