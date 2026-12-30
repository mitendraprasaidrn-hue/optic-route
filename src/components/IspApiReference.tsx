import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, ExternalLink, KeyRound, Search, Server, Webhook } from 'lucide-react';
import { downloadTextFile } from '../data/initialIspData';

interface ApiEndpointDoc {
  id: string;
  group: string;
  method: 'GET' | 'POST';
  path: string;
  status: 'Live Server Route' | 'Future Blueprint';
  summary: string;
  auth: string;
  sampleBody?: Record<string, unknown>;
  sampleResponse: Record<string, unknown>;
}

const API_ENDPOINTS: ApiEndpointDoc[] = [
  { id: 'auth-status', group: 'Auth & Admin', method: 'GET', path: '/api/admin-auth/status', status: 'Live Server Route', summary: 'Check server authentication state, admin session, and 2FA status.', auth: 'Public / Bearer Session Token', sampleResponse: { initialized: true, envConfigured: false, authenticated: false, user: null } },
  { id: 'auth-login', group: 'Auth & Admin', method: 'POST', path: '/api/admin-auth/login', status: 'Live Server Route', summary: 'Authenticate staff console or mobile technician app and receive a session bearer token.', auth: 'Username + Password (+ TOTP step)', sampleBody: { username: 'noc_admin', password: '<USER_PASSWORD>' }, sampleResponse: { token: '<SESSION_BEARER_TOKEN>', user: { username: 'noc_admin', role: 'super_admin', totpEnabled: false } } },
  { id: 'notif-status', group: 'Auth & Admin', method: 'GET', path: '/api/notifications/status', status: 'Live Server Route', summary: 'Check whether SMS, WhatsApp, and AI assistant integrations are configured on the server.', auth: 'Public (Boolean flags only)', sampleResponse: { smsConfigured: false, smsProvider: 'Not configured', whatsappConfigured: false, whatsappProvider: 'Not configured', geminiConfigured: true } },
  { id: 'nepal-pay-config', group: 'Nepal Payments', method: 'GET', path: '/api/payments/nepal/status', status: 'Live Server Route', summary: 'Return configuration status and mode for eSewa, Khalti, Fonepay, IME Pay, and ConnectIPS.', auth: 'Public (No secrets exposed)', sampleResponse: { esewa: { configured: false, mode: 'sandbox' }, khalti: { configured: false, mode: 'sandbox' }, fonepay: { configured: false, mode: 'sandbox' } } },
  { id: 'nepal-pay-esewa', group: 'Nepal Payments', method: 'POST', path: '/api/payments/nepal/esewa/initiate', status: 'Live Server Route', summary: 'Sign an eSewa ePay v2 checkout payload with HMAC-SHA256 on the server.', auth: 'Bearer Token / Firebase ID Token', sampleBody: { amount: 1500, taxAmount: 0, serviceCharge: 0, transactionUuid: 'OPT-SUB101-88210' }, sampleResponse: { gateway: 'eSewa', mode: 'sandbox', transactionUuid: 'OPT-SUB101-88210', actionUrl: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form' } },
  { id: 'nepal-pay-khalti', group: 'Nepal Payments', method: 'POST', path: '/api/payments/nepal/khalti/initiate', status: 'Live Server Route', summary: 'Create a hosted Khalti ePayment v2 checkout URL and pidx token.', auth: 'Bearer Token / Firebase ID Token', sampleBody: { amountNpr: 1500, purchaseOrderId: 'OPT-SUB101-88211', purchaseOrderName: 'Fiber Renewal' }, sampleResponse: { gateway: 'Khalti', mode: 'sandbox', pidx: 'bZQLD9wRVj...', paymentUrl: 'https://test-pay.khalti.com/...' } },
  { id: 'nepal-pay-fonepay', group: 'Nepal Payments', method: 'POST', path: '/api/payments/nepal/fonepay/sign', status: 'Live Server Route', summary: 'Generate an HMAC-SHA512 signed Fonepay merchant payment form request.', auth: 'Bearer Token / Firebase ID Token', sampleBody: { amount: 1500, prn: 'FP-10023', remarks1: 'SUB101', remarks2: '1mo Fiber' }, sampleResponse: { gateway: 'Fonepay', mode: 'sandbox', prn: 'FP-10023' } },
  { id: 'chat-state', group: 'Auth & Admin', method: 'GET', path: '/api/chat/state', status: 'Live Server Route', summary: 'Fetch live employee & branch chat presence and recent channel messages.', auth: 'Bearer Token / Firebase ID Token', sampleResponse: { self: { actor: 'admin', displayName: 'Super Admin', role: 'super_admin' }, presence: [], messagesByChannel: {} } },
  { id: 'chat-send', group: 'Auth & Admin', method: 'POST', path: '/api/chat/messages', status: 'Live Server Route', summary: 'Post a duplicate-safe message to an operations, branch, or direct employee chat room.', auth: 'Bearer Token / Firebase ID Token', sampleBody: { channelId: 'hq-noc', clientMsgId: 'cm-1001', branchLabel: 'HQ NOC', body: 'FAT-14 optical check cleared.' }, sampleResponse: { ok: true, message: { id: 'cm-...', channelId: 'hq-noc' } } },
  { id: 'chat-stream', group: 'Auth & Admin', method: 'GET', path: '/api/chat/stream', status: 'Live Server Route', summary: 'Real-time SSE event stream (message:created, presence:update) using authenticated HTTP headers.', auth: 'Bearer Token / Firebase ID Token', sampleResponse: { event: 'presence:update', data: [] } },
  { id: 'subs-list', group: 'Subscribers & PPPoE', method: 'GET', path: '/api/v1/subscribers?status=online', status: 'Future Blueprint', summary: 'Paginated subscriber list with live PPPoE/IPoE online status, IP, MAC, and BS expiry.', auth: 'Bearer <API_TOKEN>', sampleResponse: { total: 1248, online: 1102, items: [{ pppoeUsername: 'ram.shrestha', pppoeOnline: true, expiryBs: '2083-10-01' }] } },
  { id: 'subs-kick', group: 'Subscribers & PPPoE', method: 'POST', path: '/api/v1/subscribers/:id/coa-disconnect', status: 'Future Blueprint', summary: 'Send RADIUS CoA / Disconnect-Request (UDP 3799) to immediately drop and re-auth a session.', auth: 'Bearer <API_TOKEN>', sampleBody: { nasShortname: 'KTM-CCR2116', reason: 'Renewal' }, sampleResponse: { ok: true, coaAck: 'Disconnect-ACK' } },
  { id: 'nas-sync', group: 'PPPoE / IPoE NAS', method: 'POST', path: '/api/v1/nas/:id/push-profile', status: 'Future Blueprint', summary: 'Sync PPPoE server pools, IPoE DHCP Option 82 profiles, and FreeRADIUS clients.conf.', auth: 'Bearer <API_TOKEN>', sampleBody: { serverMode: 'Dual (PPPoE + IPoE)', ipoeAuthMode: 'DHCP Option 82' }, sampleResponse: { ok: true, syncedRules: 14 } },
  { id: 'iptv-stb', group: 'IPTV & STB', method: 'POST', path: '/api/v1/iptv/stbs/provision', status: 'Future Blueprint', summary: 'Activate, suspend, or switch bouquet packages for an Android TV / IPTV STB by MAC.', auth: 'Bearer <API_TOKEN>', sampleBody: { macAddress: 'AA:BB:CC:10:21:01', packageId: 'pkg-sports', vlanId: 300 }, sampleResponse: { ok: true, stbStatus: 'Online' } },
  { id: 'optical-ingest', group: 'Monitoring & Optical', method: 'POST', path: '/api/v1/telemetry/optical', status: 'Future Blueprint', summary: 'Ingest SNMP/OMCI optical power (Tx/Rx dBm), ping latency, and packet loss.', auth: 'Bearer <COLLECTOR_TOKEN>', sampleBody: { deviceId: 'olt-huawei-01', rxDbm: -20.4, latencyMs: 2.1 }, sampleResponse: { ok: true, opticalHealth: 'Optimal' } },
  { id: 'field-gps', group: 'Field Staff & Webhooks', method: 'POST', path: '/api/v1/field/location-checkin', status: 'Future Blueprint', summary: 'Mobile technician app GPS check-in endpoint for live coordinates and ticket status.', auth: 'Bearer <MOBILE_APP_TOKEN>', sampleBody: { employeeId: 'emp-04', lat: 27.7172, lng: 85.324, status: 'On Job' }, sampleResponse: { ok: true } },
];

export function IspApiReference() {
  const [group, setGroup] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(API_ENDPOINTS[0].id);
  const [lang, setLang] = useState<'curl' | 'js' | 'python' | 'flutter'>('curl');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://your-optiroute-server.example.com';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return API_ENDPOINTS.filter((ep) => (group === 'All' || ep.group === group) && (!q || ep.path.toLowerCase().includes(q) || ep.summary.toLowerCase().includes(q)));
  }, [group, search]);
  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? API_ENDPOINTS[0];

  const snippet = useMemo(() => {
    const url = `${baseUrl}${selected.path}`;
    const hasBody = selected.method !== 'GET' && selected.sampleBody;
    const bodyStr = JSON.stringify(selected.sampleBody ?? {}, null, 2);
    if (lang === 'js') return `const res = await fetch("${url}", {\n  method: "${selected.method}",\n  headers: { "Authorization": "Bearer <YOUR_API_TOKEN>", "Content-Type": "application/json" }${hasBody ? `,\n  body: JSON.stringify(${bodyStr})` : ''}\n});\nconsole.log(await res.json());`;
    if (lang === 'python') return `import requests\nresp = requests.${selected.method.toLowerCase()}("${url}", headers={"Authorization": "Bearer <YOUR_API_TOKEN>"}${hasBody ? `, json=${bodyStr}` : ''})\nprint(resp.json())`;
    if (lang === 'flutter') return `final res = await http.${selected.method.toLowerCase()}(\n  Uri.parse('${url}'),\n  headers: {'Authorization': 'Bearer <YOUR_API_TOKEN>', 'Content-Type': 'application/json'}${hasBody ? `,\n  body: jsonEncode(${JSON.stringify(selected.sampleBody)})` : ''}\n);`;
    return `curl -X ${selected.method} "${url}" \\\n  -H "Authorization: Bearer <YOUR_API_TOKEN>" \\\n  -H "Content-Type: application/json"${hasBody ? ` \\\n  -d '${JSON.stringify(selected.sampleBody)}'` : ''}`;
  }, [baseUrl, lang, selected]);

  async function copy(id: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopiedId(id); window.setTimeout(() => setCopiedId(null), 1500); } catch { /* ignore */ }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"><Code2 className="w-3.5 h-3.5 text-red-700" />Future App &amp; Ecosystem Integration</div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">API Reference &amp; App Connection Blueprint</h1>
          <p className="text-sm text-slate-600 mt-1">Reference contract for connecting mobile apps, technician GPS apps, FreeRADIUS/NAS collectors, IPTV middleware, and Nepal payment webhooks.</p>
        </div>
        <button type="button" onClick={() => downloadTextFile('optiroute-isp-openapi.json', JSON.stringify({ openapi: '3.0.3', info: { title: 'OptiRoute ISP API', version: '1.0.0' }, servers: [{ url: baseUrl }], paths: Object.fromEntries(API_ENDPOINTS.map((e) => [e.path, { [e.method.toLowerCase()]: { tags: [e.group], summary: e.summary } }])) }, null, 2))} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"><Download className="w-3.5 h-3.5" />Download OpenAPI 3.0 JSON</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Server className="w-3.5 h-3.5 text-emerald-600" />Active Base URL</div><div className="mt-1.5 font-mono text-xs text-slate-900 break-all">{baseUrl}</div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><KeyRound className="w-3.5 h-3.5 text-blue-600" />Authentication</div><div className="mt-1.5 font-mono text-xs text-slate-900">Authorization: Bearer &lt;TOKEN&gt;</div></div>
        <div className="bg-white border border-slate-200 rounded-xl p-4"><div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Webhook className="w-3.5 h-3.5 text-red-700" />Webhook Integrity</div><div className="mt-1.5 font-mono text-xs text-slate-900">X-OptiRoute-Signature: sha256=&lt;HMAC&gt;</div></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Auth & Admin', 'Subscribers & PPPoE', 'Nepal Payments', 'PPPoE / IPoE NAS', 'IPTV & STB', 'Monitoring & Optical', 'Field Staff & Webhooks'].map((g) => (
            <button key={g} type="button" onClick={() => setGroup(g)} className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${group === g ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'}`}>{g}</button>
          ))}
        </div>
        <div className="relative"><Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter endpoints..." className="pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white w-56" /></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 max-h-[580px] overflow-y-auto">
          {filtered.map((ep) => {
            const active = ep.id === selected.id;
            return (
              <button key={ep.id} type="button" onClick={() => setSelectedId(ep.id)} className={`w-full text-left p-4 transition-colors cursor-pointer ${active ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'}`}>
                <div className="flex items-center justify-between gap-2 mb-1.5"><span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${active ? 'bg-white/10 text-white border-white/25' : ep.method === 'GET' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-blue-50 text-blue-800 border-blue-200'}`}>{ep.method}</span><span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${ep.status === 'Live Server Route' ? active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-800' : active ? 'bg-slate-700 text-slate-200' : 'bg-slate-100 text-slate-600'}`}>{ep.status}</span></div>
                <div className="font-mono text-xs font-semibold break-all">{ep.path}</div>
                <div className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>{ep.summary}</div>
              </button>
            );
          })}
        </div>
        <div className="lg:col-span-7 space-y-4">
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className={`px-2 py-0.5 rounded border text-xs font-mono font-bold ${selected.method === 'GET' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-blue-50 text-blue-800 border-blue-200'}`}>{selected.method}</span><code className="text-xs font-mono font-semibold text-slate-900 break-all">{selected.path}</code></div><span className="text-[11px] text-slate-500">{selected.group}</span></div>
            <p className="text-xs text-slate-600">{selected.summary}</p>
            <div className="rounded-xl overflow-hidden border border-slate-800">
              <div className="bg-slate-900 px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">{([['curl', 'cURL'], ['js', 'JavaScript'], ['python', 'Python'], ['flutter', 'Flutter']] as const).map(([id, label]) => <button key={id} type="button" onClick={() => setLang(id)} className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${lang === id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>{label}</button>)}</div>
                <button type="button" onClick={() => void copy('api-snippet', snippet)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-200 hover:text-white cursor-pointer">{copiedId === 'api-snippet' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}{copiedId === 'api-snippet' ? 'Copied' : 'Copy'}</button>
              </div>
              <pre className="p-4 bg-slate-950 text-emerald-300 text-xs font-mono overflow-x-auto leading-relaxed">{snippet}</pre>
            </div>
            <div><div className="text-[11px] font-semibold text-slate-700 mb-1.5">Sample JSON Response (200 OK)</div><pre className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-800 overflow-x-auto">{JSON.stringify(selected.sampleResponse, null, 2)}</pre></div>
          </section>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5"><ExternalLink className="w-3.5 h-3.5 shrink-0" />Routes tagged <strong className="text-emerald-700">Live Server Route</strong> are active in <code className="font-mono">server.ts</code>.</p>
        </div>
      </div>
    </div>
  );
}
