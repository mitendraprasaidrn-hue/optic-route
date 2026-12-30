import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Hash,
  Lock,
  MessageSquare,
  Phone,
  Send,
  Tag,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { auth } from '../firebase';
import { ResellerBranchRecord } from '../types/ispHub';

interface ChatMessage {
  id: string;
  clientMsgId: string;
  channelId: string;
  senderActor: string;
  senderName: string;
  senderRole: string;
  branchLabel: string;
  body: string;
  tagType?: 'ticket' | 'onu' | 'ext' | 'branch';
  tagValue?: string;
  createdAt: string;
}

interface PresenceUser {
  actor: string;
  displayName: string;
  role: string;
}

interface EmployeeLite {
  id: string;
  name: string;
  role: string;
  department: string;
  phone: string;
}

interface IspEmployeeChatProps {
  branches: ResellerBranchRecord[];
  serverBearerToken: string | null;
  onOpenLogin: () => void;
}

const DEFAULT_ROOMS = [
  { id: 'hq-noc', label: 'hq-noc', desc: 'Core NOC & shift handover' },
  { id: 'field-dispatch', label: 'field-dispatch', desc: 'Fiber teams, splicing & FAT jobs' },
  { id: 'branch-connect', label: 'branch-connect', desc: 'HQ to branch coordination' },
  { id: 'tr069-voip', label: 'tr069-voip', desc: 'ACS, ONTs & IP phone support' },
  { id: 'incidents', label: 'incidents', desc: 'Fiber cuts & LOS outage escalations' },
];

function slugifyId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'general';
}

function loadEmployeesLite(): EmployeeLite[] {
  try {
    const raw = localStorage.getItem('optiroute_isp_employees_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 20).map((e, i) => ({
      id: String(e.id ?? `emp-${i}`),
      name: String(e.fullName ?? e.name ?? `Employee ${i + 1}`),
      role: String(e.role ?? e.designation ?? 'Staff'),
      department: String(e.department ?? 'Operations'),
      phone: String(e.phone ?? ''),
    }));
  } catch {
    return [];
  }
}

export function IspEmployeeChat({
  branches,
  serverBearerToken,
  onOpenLogin,
}: IspEmployeeChatProps) {
  const [activeChannelId, setActiveChannelId] = useState('hq-noc');
  const [messagesByChannel, setMessagesByChannel] = useState<Record<string, ChatMessage[]>>({});
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [selfIdentity, setSelfIdentity] = useState<PresenceUser | null>(null);
  const [connState, setConnState] = useState<'connecting' | 'live' | 'offline' | 'unauth'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [branchLabel, setBranchLabel] = useState(branches[0]?.name ?? 'HQ NOC');
  const [tagType, setTagType] = useState<'none' | 'ticket' | 'onu' | 'ext'>('none');
  const [tagValue, setTagValue] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const employees = useMemo(() => loadEmployeesLite(), []);

  const branchRooms = useMemo(
    () =>
      branches.slice(0, 6).map((b) => ({
        id: `branch:${slugifyId(b.code || b.name)}`,
        label: b.name,
        desc: `${b.cityZone || 'Branch'} · ${b.contactPhone || 'Internal'}`,
      })),
    [branches]
  );

  const directRooms = useMemo(
    () =>
      employees.map((emp) => ({
        id: `dm:${slugifyId(emp.id)}`,
        label: emp.name,
        desc: `${emp.role} · ${emp.department}`,
        phone: emp.phone,
      })),
    [employees]
  );

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string> | null> => {
    if (serverBearerToken) {
      return { Authorization: `Bearer ${serverBearerToken}` };
    }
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

  const appendMessageIdempotent = useCallback((msg: ChatMessage) => {
    setMessagesByChannel((prev) => {
      const existing = prev[msg.channelId] ?? [];
      if (existing.some((m) => m.id === msg.id || m.clientMsgId === msg.clientMsgId)) {
        return prev;
      }
      return {
        ...prev,
        [msg.channelId]: [...existing, msg].slice(-200),
      };
    });
  }, []);

  // Load initial server state & connect live SSE stream over fetch() ReadableStream
  // (keeps auth tokens strictly in HTTP headers, never in URL query strings)
  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: number | null = null;
    const abortCtrl = new AbortController();

    async function connect() {
      const headers = await getAuthHeaders();
      if (!headers) {
        if (!cancelled) {
          setConnState('unauth');
          setErrorMsg(null);
        }
        return;
      }

      if (!cancelled) setConnState('connecting');

      try {
        const stateRes = await fetch('/api/chat/state', {
          headers,
          cache: 'no-store',
          signal: abortCtrl.signal,
        });
        if (stateRes.status === 401 || stateRes.status === 403) {
          if (!cancelled) setConnState('unauth');
          return;
        }
        if (stateRes.ok) {
          const data = (await stateRes.json()) as {
            self?: PresenceUser;
            presence?: PresenceUser[];
            messagesByChannel?: Record<string, ChatMessage[]>;
          };
          if (!cancelled) {
            if (data.self) setSelfIdentity(data.self);
            if (Array.isArray(data.presence)) setPresence(data.presence);
            if (data.messagesByChannel) setMessagesByChannel(data.messagesByChannel);
            setErrorMsg(null);
          }
        }

        const streamRes = await fetch('/api/chat/stream', {
          headers,
          cache: 'no-store',
          signal: abortCtrl.signal,
        });
        if (!streamRes.ok || !streamRes.body) {
          throw new Error(`HTTP ${streamRes.status}`);
        }
        if (!cancelled) setConnState('live');

        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(':')) continue;
            let eventName = 'message';
            let dataLine = '';
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              if (line.startsWith('data:')) dataLine += line.slice(5).trim();
            }
            if (!dataLine) continue;
            try {
              const parsed = JSON.parse(dataLine);
              if (eventName === 'message:created' && parsed?.channelId) {
                appendMessageIdempotent(parsed as ChatMessage);
              } else if (eventName === 'presence:update' && Array.isArray(parsed)) {
                setPresence(parsed as PresenceUser[]);
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        if (!cancelled) {
          setConnState('offline');
          reconnectTimer = window.setTimeout(() => {
            if (!cancelled) void connect();
          }, 4000);
        }
      }
    }

    void connect();

    return () => {
      cancelled = true;
      abortCtrl.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    };
  }, [appendMessageIdempotent, getAuthHeaders]);

  const activeMessages = messagesByChannel[activeChannelId] ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeChannelId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    const headers = await getAuthHeaders();
    if (!headers) {
      setConnState('unauth');
      return;
    }

    setSending(true);
    setErrorMsg(null);
    const clientMsgId = `cm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channelId: activeChannelId,
          clientMsgId,
          branchLabel,
          body: text,
          ...(tagType !== 'none' && tagValue.trim()
            ? { tagType, tagValue: tagValue.trim() }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send message.');
        return;
      }
      if (data.message) {
        appendMessageIdempotent(data.message);
      }
      setDraft('');
      setTagValue('');
      setTagType('none');
    } catch {
      setErrorMsg('Network error reaching chat server.');
    } finally {
      setSending(false);
    }
  }

  const activeRoomMeta =
    DEFAULT_ROOMS.find((r) => r.id === activeChannelId) ??
    branchRooms.find((r) => r.id === activeChannelId) ??
    directRooms.find((r) => r.id === activeChannelId) ?? {
      id: activeChannelId,
      label: activeChannelId,
      desc: 'Team channel',
    };

  if (connState === 'unauth') {
    return (
      <div className="max-w-xl mx-auto mt-12 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">Sign In for Live Employee &amp; Branch Chat</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Team messaging uses authenticated, real-time server rooms across branches and staff. Sign in with your Admin/Operator login or verified Google account to join the live stream.
        </p>
        <button
          type="button"
          onClick={onOpenLogin}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
        >
          Open Admin &amp; Staff Sign-In
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-[1440px] mx-auto">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-emerald-700" />
            Employee &amp; Branch Live Chat
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Real-time server-synced rooms for HQ NOC, field technicians, regional branches, TR-069/VoIP escalation, and direct staff threads.
          </p>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-medium ${
              connState === 'live'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {connState === 'live' ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {connState === 'live' ? 'Live Connected' : 'Reconnecting...'}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700">
            <Users className="w-3.5 h-3.5 text-slate-500" />
            {presence.length} online
          </span>
        </div>
      </div>

      {/* Main 3-Pane Chat Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[580px]">
        {/* Channels Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-3 space-y-4 overflow-y-auto max-h-[640px]">
          <div>
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Operations Channels
            </div>
            <div className="space-y-0.5">
              {DEFAULT_ROOMS.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setActiveChannelId(room.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    activeChannelId === room.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate font-medium">
                    <Hash className="w-3.5 h-3.5 opacity-70 shrink-0" />
                    {room.label}
                  </span>
                  {(messagesByChannel[room.id]?.length ?? 0) > 0 && (
                    <span className={`text-[10px] font-mono ${activeChannelId === room.id ? 'text-emerald-300' : 'text-slate-500'}`}>
                      {messagesByChannel[room.id].length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Branch Connections
            </div>
            <div className="space-y-0.5">
              {branchRooms.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setActiveChannelId(room.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-center gap-1.5 truncate cursor-pointer ${
                    activeChannelId === room.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  <span className="truncate">{room.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Direct Employee Chat
            </div>
            {directRooms.length === 0 ? (
              <div className="px-2 text-[11px] text-slate-500">
                Add staff in Employees &amp; Nepal Payroll to show direct threads.
              </div>
            ) : (
              <div className="space-y-0.5">
                {directRooms.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setActiveChannelId(emp.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      activeChannelId === emp.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate font-medium">{emp.label}</span>
                    {emp.phone && (
                      <a
                        href={`tel:${emp.phone.replace(/[^0-9+]/g, '')}`}
                        onClick={(e) => e.stopPropagation()}
                        title={`Call ${emp.phone}`}
                        className="opacity-70 hover:opacity-100 shrink-0"
                      >
                        <Phone className="w-3 h-3" />
                      </a>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Live Message Thread */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden max-h-[640px]">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-slate-500" />
                {activeRoomMeta.label}
              </div>
              <div className="text-[11px] text-slate-500">{activeRoomMeta.desc}</div>
            </div>
            <select
              value={branchLabel}
              onChange={(e) => setBranchLabel(e.target.value)}
              className="px-2.5 py-1 text-[11px] border border-slate-300 rounded bg-white text-slate-700"
              title="Sending from branch"
            >
              <option value="HQ NOC">HQ NOC</option>
              {branches.map((b) => (
                <option key={b.id} value={b.name}>{b.name}</option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
            {activeMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 py-16">
                <MessageSquare className="w-7 h-7 text-slate-300 mb-2" />
                <div className="font-medium text-slate-700">No messages in #{activeRoomMeta.label} yet</div>
                <div className="mt-0.5">Send a live message to notify connected engineers and branches.</div>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isSelf = selfIdentity && msg.senderActor === selfIdentity.actor;
                return (
                  <div key={msg.id} className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 mb-1 px-1">
                      <span className="font-semibold text-slate-700">{msg.senderName}</span>
                      <span>{msg.branchLabel}</span>
                      <span className="font-mono">{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                        isSelf
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-900 border-slate-200'
                      }`}
                    >
                      {msg.tagType && msg.tagValue && (
                        <div className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold mb-1 px-1.5 py-0.5 rounded ${isSelf ? 'bg-white/15 text-emerald-300' : 'bg-sky-50 text-sky-800 border border-sky-200'}`}>
                          <Tag className="w-2.5 h-2.5" />
                          {msg.tagType.toUpperCase()}: {msg.tagValue}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">{msg.body}</div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {errorMsg && (
            <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-[11px] text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={(e) => void handleSend(e)} className="p-3 bg-white border-t border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <select
                value={tagType}
                onChange={(e) => setTagType(e.target.value as 'none' | 'ticket' | 'onu' | 'ext')}
                className="px-2 py-1 border border-slate-300 rounded bg-white text-slate-700"
              >
                <option value="none">No Tag</option>
                <option value="ticket">Tag Ticket #</option>
                <option value="onu">Tag ONU SN</option>
                <option value="ext">Tag IP Ext</option>
              </select>
              {tagType !== 'none' && (
                <input
                  value={tagValue}
                  onChange={(e) => setTagValue(e.target.value)}
                  placeholder={tagType === 'ticket' ? 'INC-1042' : tagType === 'onu' ? 'HWTC4A89B101' : 'Ext 201'}
                  className="px-2.5 py-1 border border-slate-300 rounded font-mono w-40"
                />
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={1000}
                placeholder={`Message #${activeRoomMeta.label}...`}
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-500"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white rounded-md cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </div>
          </form>
        </section>

        {/* Online Presence Panel */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-4 max-h-[640px] overflow-y-auto">
          <div>
            <div className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-700" />
              Active Online Staff ({presence.length})
            </div>
            {presence.length === 0 ? (
              <div className="text-[11px] text-slate-500">Connecting presence stream...</div>
            ) : (
              <ul className="space-y-2">
                {presence.map((u) => (
                  <li key={u.actor} className="flex items-center gap-2.5 text-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{u.displayName}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{u.role}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-600 leading-relaxed space-y-1.5">
            <div className="font-semibold text-slate-900">Real-Time Architecture</div>
            <p>
              Messages broadcast instantly through <code className="font-mono">/api/chat/stream</code> with duplicate-safe delivery IDs. All requests use authenticated HTTP headers (zero tokens in URLs).
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
