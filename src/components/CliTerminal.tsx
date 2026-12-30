import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Terminal, Trash2 } from 'lucide-react';
import { CliMode, NetworkDevice } from '../types/network';
import {
  generateRunningConfig,
  getCliPrompt,
  getQuickCommands,
} from '../utils/cliEngine';

interface CliTerminalProps {
  device: NetworkDevice;
  cliMode: CliMode;
  onRunCommand: (command: string) => void;
  onClearHistory: () => void;
  compact?: boolean;
  canRunRawCli?: boolean;
  roleLabel?: string;
}

export function CliTerminal({
  device,
  cliMode,
  onRunCommand,
  onClearHistory,
  compact = false,
  canRunRawCli = true,
  roleLabel = 'Super Admin',
}: CliTerminalProps) {
  const [activeTab, setActiveTab] = useState<'terminal' | 'running-config'>('terminal');
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [copied, setCopied] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const userCommands = device.cliHistory
    .filter((entry) => entry.source === 'cli')
    .map((entry) => entry.command);

  const prompt = getCliPrompt(device, cliMode);
  const runningConfigText = generateRunningConfig(device);

  useEffect(() => {
    if (scrollRef.current && activeTab === 'terminal') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [device.cliHistory, activeTab]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canRunRawCli || !input.trim()) return;
    onRunCommand(input);
    setInput('');
    setHistoryIdx(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (userCommands.length === 0) return;
      const nextIdx =
        historyIdx === -1 ? userCommands.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(userCommands[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx >= userCommands.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(userCommands[nextIdx]);
      }
    }
  }

  async function handleCopy() {
    const content =
      activeTab === 'running-config'
        ? runningConfigText
        : device.cliHistory
            .map((h) => `${h.prompt} ${h.command}\n${h.output}`)
            .join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked by iframe permissions
    }
  }

  function handleDownload() {
    const content =
      activeTab === 'running-config'
        ? runningConfigText
        : device.cliHistory
            .map((h) => `[${h.timestamp}] ${h.prompt} ${h.command}\n${h.output}`)
            .join('\n\n');
    const filename =
      activeTab === 'running-config'
        ? `${device.hostname.toLowerCase()}-running-config.cfg`
        : `${device.hostname.toLowerCase()}-cli-session.txt`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const quickCommands = getQuickCommands(device);

  return (
    <section
      className={`border border-slate-800 bg-slate-950 text-slate-100 rounded-lg overflow-hidden flex flex-col ${
        compact ? 'h-[320px]' : 'h-[620px]'
      }`}
    >
      {/* Terminal Toolbar */}
      <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-200">
            <Terminal className="w-4 h-4 text-red-500" />
            <span className="font-mono">
              {device.protocol} · {device.username}@{device.ipAddress}:{device.port}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('terminal')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'terminal'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Interactive CLI
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('running-config')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'running-config'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Running Config
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export .cfg
          </button>
          {activeTab === 'terminal' && (
            <button
              type="button"
              onClick={onClearHistory}
              title="Clear terminal screen"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Quick Command Strip */}
      {activeTab === 'terminal' && (
        <div className="px-4 py-2 bg-slate-900/60 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto shrink-0">
          <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
            Quick CLI:
          </span>
          {quickCommands.map((cmd) => (
            <button
              key={cmd}
              type="button"
              disabled={!canRunRawCli}
              onClick={() => onRunCommand(cmd)}
              className="px-2 py-0.5 text-[11px] font-mono text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700/70 rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>
      )}

      {/* Content Area */}
      {activeTab === 'terminal' ? (
        <>
          <div
            ref={scrollRef}
            onClick={() => inputRef.current?.focus()}
            className="flex-1 overflow-y-auto p-4 font-mono text-xs leading-relaxed space-y-3 console-scroll cursor-text"
          >
            {device.cliHistory.map((entry) => (
              <div key={entry.id} className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-slate-600 text-[10px] shrink-0 tabular-nums">
                    {entry.timestamp}
                  </span>
                  <span
                    className={
                      entry.source === 'gui'
                        ? 'text-sky-400 shrink-0'
                        : entry.source === 'system'
                          ? 'text-amber-400 shrink-0'
                          : 'text-emerald-400 shrink-0'
                    }
                  >
                    {entry.source === 'gui' ? `[GUI→CLI] ${entry.prompt}` : entry.prompt}
                  </span>
                  <span className="text-white whitespace-pre-wrap break-all">
                    {entry.command}
                  </span>
                </div>
                {entry.output && (
                  <pre
                    className={`pl-16 whitespace-pre-wrap break-words ${
                      entry.isError ? 'text-red-400' : 'text-slate-300'
                    }`}
                  >
                    {entry.output}
                  </pre>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center gap-2 shrink-0"
          >
            <span className="font-mono text-xs font-semibold text-emerald-400 whitespace-nowrap shrink-0">
              {prompt}
            </span>
            <input
              ref={inputRef}
              type="text"
              disabled={!canRunRawCli}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                canRunRawCli
                  ? `Type ${device.vendor} CLI command (try "help" or click a Quick CLI shortcut above)...`
                  : `Raw CLI typing is disabled for role "${roleLabel}". Use GUI Setup instead.`
              }
              className="flex-1 bg-transparent text-xs font-mono text-white placeholder-slate-500 focus:outline-none disabled:opacity-60"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              disabled={!canRunRawCli}
              className="px-3 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Execute
            </button>
          </form>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs text-slate-200 leading-relaxed console-scroll">
          <pre className="whitespace-pre-wrap">{runningConfigText}</pre>
        </div>
      )}
    </section>
  );
}
