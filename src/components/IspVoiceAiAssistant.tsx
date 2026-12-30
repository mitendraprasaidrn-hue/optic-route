import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Mic,
  MicOff,
  Send,
  Terminal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth } from '../firebase';
import { NetworkDevice } from '../types/network';
import { IspSuiteState } from '../types/isp';
import { NotificationChannel, VoiceCommandHistoryItem } from '../types/ispHub';
import { nowTimestampString } from '../data/initialIspData';

interface IspVoiceAiAssistantProps {
  devices: NetworkDevice[];
  activeDevice: NetworkDevice;
  ispState: IspSuiteState;
  roleLabel: string;
  serverBearerToken: string | null;
  history: VoiceCommandHistoryItem[];
  canUseVoiceAi: boolean;
  canPushCli: boolean;
  onAddHistory: (item: VoiceCommandHistoryItem) => void;
  onClearHistory: () => void;
  onNavigateTab: (tab: string) => void;
  onPushScriptToDevice: (title: string, commands: string[]) => void;
  onOpenNotificationDraft: (draft: {
    channel: NotificationChannel;
    subject: string;
    body: string;
  }) => void;
  onCreateTicketFromDraft: (draft: {
    title: string;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    category: string;
    description: string;
  }) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const QUICK_COMMANDS = [
  'Open Branch RADIUS and NAS settings',
  'Generate MikroTik PPPoE firewall anti-DDoS script',
  'Create Huawei OLT VLAN 250 uplink script',
  'Draft an SMS alert for fiber cut LOS outage',
  'Summarize subscriber billing status and overdue accounts',
  'Open OTDR optical fiber break finder',
];

export function IspVoiceAiAssistant({
  devices,
  activeDevice,
  ispState,
  roleLabel,
  serverBearerToken,
  history,
  canUseVoiceAi,
  canPushCli,
  onAddHistory,
  onClearHistory,
  onNavigateTab,
  onPushScriptToDevice,
  onOpenNotificationDraft,
  onCreateTicketFromDraft,
}: IspVoiceAiAssistantProps) {
  const [inputText, setInputText] = useState('');
  const [listening, setListening] = useState(false);
  const [speakEnabled, setSpeakEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function speakText(text: string) {
    if (!speakEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis unavailability
    }
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMsg('Browser voice recognition is not supported here. Type your command below instead.');
      return;
    }
    setErrorMsg(null);
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
      if (spoken) {
        setInputText(spoken);
        void submitCommand(spoken);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setErrorMsg('Could not capture voice audio. Check microphone permission or type below.');
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function submitCommand(raw: string) {
    const command = raw.trim();
    if (!command || busy || !canUseVoiceAi) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (serverBearerToken) {
        headers.Authorization = `Bearer ${serverBearerToken}`;
      } else if (auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          if (idToken) headers['X-Firebase-Id-Token'] = idToken;
        } catch {
          // Handled by server 401
        }
      }

      const res = await fetch('/api/ai/voice-command', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          transcript: command,
          roleLabel,
          activeDevice: {
            name: activeDevice.name,
            hostname: activeDevice.hostname,
            vendor: activeDevice.vendor,
            type: activeDevice.type,
            cliDialect: activeDevice.cliDialect,
            ipAddress: activeDevice.ipAddress,
            unsavedChanges: activeDevice.unsavedChanges,
            ontCount: activeDevice.onts.length,
            losOntCount: activeDevice.onts.filter((o) => o.status === 'LOS').length,
          },
          fleetSummary: {
            totalDevices: devices.length,
            brands: Array.from(new Set(devices.map((d) => d.vendor))),
            totalUnsaved: devices.reduce((sum, d) => sum + d.unsavedChanges, 0),
          },
          ispSummary: {
            ispName: ispState.ispName,
            currency: ispState.currency,
            plans: ispState.plans.length,
            subscribers: ispState.subscribers.length,
            activeSubscribers: ispState.subscribers.filter((s) => s.status === 'Active').length,
            suspendedSubscribers: ispState.subscribers.filter((s) => s.status === 'Suspended').length,
            dueSoonSubscribers: ispState.subscribers.filter((s) => s.status === 'Due Soon').length,
            openTickets: ispState.tickets.filter((t) => t.status !== 'Resolved').length,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<VoiceCommandHistoryItem> & {
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Voice assistant request failed.');
        return;
      }

      const entry: VoiceCommandHistoryItem = {
        id: `vc-${Date.now()}`,
        transcript: command,
        spokenReply: data.spokenReply || 'Done.',
        intent: data.intent || 'answer',
        targetTab: data.targetTab,
        cliVendor: data.cliVendor,
        cliCommands: data.cliCommands,
        notificationDraft: data.notificationDraft,
        ticketDraft: data.ticketDraft,
        timestamp: nowTimestampString(),
      };
      onAddHistory(entry);
      setInputText('');
      speakText(entry.spokenReply);
    } catch {
      setErrorMsg('Could not reach the server AI assistant endpoint.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Voice Command AI Assistant
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Speak or type commands for every brand and ISP task—generate CLI scripts, draft SMS/WhatsApp/Email alerts, open tickets, or jump straight to any module.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeakEnabled((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
          >
            {speakEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {speakEnabled ? 'Voice Reply On' : 'Voice Reply Muted'}
          </button>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Log
            </button>
          )}
        </div>
      </div>

      {!canUseVoiceAi && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          Your current role does not have permission to use the Voice Command AI Assistant.
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Command Input Card */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canUseVoiceAi || busy}
            onClick={toggleListening}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              listening
                ? 'bg-red-700 text-white hover:bg-red-800'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {listening ? 'Stop Listening' : speechSupported ? 'Speak Command' : 'Voice Unavailable'}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitCommand(inputText);
            }}
            className="flex-1 min-w-[260px] flex items-center gap-2"
          >
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={!canUseVoiceAi || busy}
              placeholder={`Ask about ${activeDevice.vendor} ${activeDevice.hostname}, subscribers, RADIUS, firewall, or OTDR...`}
              className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-700/20 focus:border-red-700"
            />
            <button
              type="submit"
              disabled={!canUseVoiceAi || busy || !inputText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {busy ? 'Thinking...' : 'Run'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              disabled={!canUseVoiceAi || busy}
              onClick={() => {
                setInputText(cmd);
                void submitCommand(cmd);
              }}
              className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer disabled:opacity-50"
            >
              {cmd}
            </button>
          ))}
        </div>
      </section>

      {/* Response History */}
      <section className="space-y-4">
        {history.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
            No voice or text commands run yet. Click <strong>Speak Command</strong> or select a quick action above.
          </div>
        ) : (
          history.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-900">
                    “{item.transcript}”
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.spokenReply}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap tabular-nums">
                  {item.timestamp}
                </span>
              </div>

              {item.cliCommands && item.cliCommands.length > 0 && (
                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5" />
                      {item.cliVendor || activeDevice.vendor} CLI Script ({item.cliCommands.length} lines)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard.writeText(item.cliCommands!.join('\n'))}
                        className="inline-flex items-center gap-1 px-2 py-1 text-slate-700 border border-slate-300 bg-white hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        Copy
                      </button>
                      <button
                        type="button"
                        disabled={!canPushCli}
                        onClick={() =>
                          onPushScriptToDevice(
                            `Voice AI: ${item.cliVendor || activeDevice.vendor}`,
                            item.cliCommands!
                          )
                        }
                        className="px-2.5 py-1 text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded cursor-pointer"
                      >
                        Push to {activeDevice.hostname}
                      </button>
                    </div>
                  </div>
                  <pre className="p-3 bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                    {item.cliCommands.join('\n')}
                  </pre>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {item.targetTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab(item.targetTab!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    Open {item.targetTab}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
                {item.notificationDraft && (
                  <button
                    type="button"
                    onClick={() => onOpenNotificationDraft(item.notificationDraft!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md cursor-pointer"
                  >
                    Open {item.notificationDraft.channel.toUpperCase()} Draft
                  </button>
                )}
                {item.ticketDraft && (
                  <button
                    type="button"
                    onClick={() => onCreateTicketFromDraft(item.ticketDraft!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 hover:bg-slate-200 rounded-md cursor-pointer"
                  >
                    Create Fault Ticket Draft
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
