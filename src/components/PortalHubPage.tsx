import { useState } from 'react';
import { ArrowRight, Check, Copy, Globe, ShieldCheck } from 'lucide-react';
import {
  buildPortalUrl,
  getReadableTextColor,
  isSafeImageUrl,
  PORTAL_DEFINITIONS,
  PortalId,
  PortalLoginConfig,
} from '../constants/portals';
import { OWNERSHIP_FULL_EN, OWNERSHIP_FULL_NE } from '../constants/branding';
import { PortalIcon } from './PortalIcon';

interface PortalHubPageProps {
  configs: Record<PortalId, PortalLoginConfig>;
  onSelectPortal: (portalId: PortalId) => void;
}

export function PortalHubPage({ configs, onSelectPortal }: PortalHubPageProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'staff' | 'client'>('all');

  const adminCfg = configs.admin ?? PORTAL_DEFINITIONS[0].defaultLoginConfig;
  const visiblePortals = PORTAL_DEFINITIONS.filter((def) => {
    const cfg = configs[def.id] ?? def.defaultLoginConfig;
    if (!cfg.enabled && def.id !== 'admin') return false;
    if (filter === 'all') return true;
    return def.audience === filter;
  });

  async function copyUrl(id: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f5f1] text-[#1b221e] flex flex-col">
      <header className="border-b border-[#d6dbd7] bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {adminCfg.logoUrl && isSafeImageUrl(adminCfg.logoUrl) ? (
              <img
                src={adminCfg.logoUrl}
                alt={adminCfg.brandName}
                className="w-9 h-9 rounded-lg object-contain border border-[#d6dbd7] bg-white shrink-0"
              />
            ) : (
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: adminCfg.primaryColor,
                  color: getReadableTextColor(adminCfg.primaryColor),
                }}
              >
                <Globe className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate text-[#1b221e]">
                {adminCfg.brandName} · Portal Hub
              </div>
              <div className="text-[11px] text-[#5c6861] truncate">
                सबै विभागका छुट्टाछुट्टै URL र एकआपसमा जोडिएका पोर्टलहरू
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectPortal('admin')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#d6dbd7] bg-white hover:bg-[#f3f5f1] text-[#1b221e] whitespace-nowrap cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: adminCfg.accentColor }} />
            Main Admin
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: adminCfg.accentColor }}
            >
              Connected ISP Multi-Portal Network
            </p>
            <h1
              className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1b221e]"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              Choose your field portal
            </h1>
            <p className="text-sm text-[#4e5953]">
              Every department has its own dedicated URL and custom login page, all connected together with shared data and single sign-on across staff consoles.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#d6dbd7] bg-white p-1 self-start">
            {(
              [
                ['all', 'All Portals'],
                ['staff', 'Staff Desks'],
                ['client', 'Client App'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filter === key
                    ? 'bg-[#1b221e] text-white'
                    : 'text-[#4e5953] hover:text-[#1b221e]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visiblePortals.map((def) => {
            const cfg = configs[def.id] ?? def.defaultLoginConfig;
            const url = buildPortalUrl(def.id);
            const btnText = getReadableTextColor(cfg.primaryColor);
            const isDarkCard = cfg.themeMode === 'dark';

            return (
              <article
                key={def.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md ${
                  isDarkCard
                    ? 'border-slate-700 text-white'
                    : 'border-[#d6dbd7] text-[#1b221e]'
                }`}
                style={{ backgroundColor: cfg.surfaceColor }}
              >
                <div className="p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {cfg.logoUrl && isSafeImageUrl(cfg.logoUrl) ? (
                        <img
                          src={cfg.logoUrl}
                          alt={cfg.brandName}
                          className="w-10 h-10 rounded-xl object-contain bg-white border border-black/10 shrink-0"
                        />
                      ) : (
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: cfg.primaryColor,
                            color: btnText,
                          }}
                        >
                          <PortalIcon iconKey={def.iconKey} className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-bold leading-tight truncate">
                          {cfg.brandName}
                        </h2>
                        <p
                          className={`text-[11px] font-medium truncate ${
                            isDarkCard ? 'text-slate-300' : 'text-[#546058]'
                          }`}
                        >
                          {def.nameNe}
                        </p>
                      </div>
                    </div>

                    <span
                      className="text-[10px] font-bold uppercase tracking-wider shrink-0 mt-0.5"
                      style={{ color: cfg.accentColor }}
                    >
                      {def.audience === 'client' ? 'Subscriber' : def.suggestedRole}
                    </span>
                  </div>

                  <p
                    className={`text-xs leading-relaxed ${
                      isDarkCard ? 'text-slate-300' : 'text-[#4e5953]'
                    }`}
                  >
                    {def.description}
                  </p>

                  <div
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono ${
                      isDarkCard
                        ? 'bg-black/25 border-white/15 text-slate-200'
                        : 'bg-white/80 border-black/10 text-[#3f4a44]'
                    }`}
                  >
                    <span className="truncate flex-1">?portal={def.slug}</span>
                    <button
                      type="button"
                      onClick={() => void copyUrl(def.id, url)}
                      className="inline-flex items-center gap-1 font-sans text-[10px] font-semibold hover:opacity-80 cursor-pointer shrink-0"
                      style={{ color: cfg.accentColor }}
                    >
                      {copiedId === def.id ? (
                        <>
                          <Check className="w-3 h-3" />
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
                </div>

                <div
                  className={`px-5 py-3 border-t flex items-center justify-between gap-2 ${
                    isDarkCard ? 'border-white/10 bg-black/15' : 'border-black/5 bg-white/50'
                  }`}
                >
                  <span
                    className={`text-[11px] truncate ${
                      isDarkCard ? 'text-slate-400' : 'text-[#637069]'
                    }`}
                  >
                    {cfg.cardStyle} · {cfg.themeMode}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectPortal(def.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: cfg.primaryColor,
                      color: btnText,
                    }}
                  >
                    Open Portal
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-[#d6dbd7] bg-white px-4 py-4 text-center space-y-0.5">
        <p className="text-[11px] font-medium text-[#3f4a44]">{OWNERSHIP_FULL_EN}</p>
        <p className="text-[11px] text-[#6f7872]">{OWNERSHIP_FULL_NE}</p>
      </footer>
    </div>
  );
}
