import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Link2,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  buildPortalUrl,
  getReadableTextColor,
  isSafeImageUrl,
  PORTAL_DEFINITIONS,
  PORTAL_MAP,
  PORTAL_THEME_PRESETS,
  PORTAL_VALIDATION_LIMITS,
  PortalCardStyle,
  PortalId,
  PortalLoginConfig,
  PortalThemeMode,
} from '../constants/portals';
import { OWNERSHIP_SHORT_EN } from '../constants/branding';
import { PortalIcon } from './PortalIcon';

interface PortalDirectoryAndCustomizerProps {
  configs: Record<PortalId, PortalLoginConfig>;
  canEdit: boolean;
  saving: boolean;
  syncError: string | null;
  onSavePortal: (
    portalId: PortalId,
    draft: Partial<PortalLoginConfig>
  ) => Promise<{ ok: boolean; message: string }>;
  onApplyThemeToAll: (
    theme: Pick<
      PortalLoginConfig,
      | 'primaryColor'
      | 'accentColor'
      | 'surfaceColor'
      | 'themeMode'
      | 'cardStyle'
      | 'logoUrl'
      | 'supportText'
      | 'showPortalLinks'
    >
  ) => Promise<{ ok: boolean; message: string }>;
  onResetPortal: (portalId: PortalId) => Promise<{ ok: boolean; message: string }>;
  onSwitchPortal: (portalId: PortalId | 'hub') => void;
}

export function PortalDirectoryAndCustomizer({
  configs,
  canEdit,
  saving,
  syncError,
  onSavePortal,
  onApplyThemeToAll,
  onResetPortal,
  onSwitchPortal,
}: PortalDirectoryAndCustomizerProps) {
  const [subTab, setSubTab] = useState<'directory' | 'customize'>('directory');
  const [selectedId, setSelectedId] = useState<PortalId>('client');
  const [draft, setDraft] = useState<PortalLoginConfig>(() => ({
    ...(configs.client ?? PORTAL_MAP.client.defaultLoginConfig),
  }));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    setDraft({ ...(configs[selectedId] ?? PORTAL_MAP[selectedId].defaultLoginConfig) });
    setUrlError(null);
  }, [selectedId, configs]);

  const selectedDef = PORTAL_MAP[selectedId];
  const hubUrl = buildPortalUrl('hub');

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  function flashStatus(ok: boolean, text: string) {
    setStatusNote({ ok, text });
    window.setTimeout(() => {
      setStatusNote((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }

  function validateDraftUrls(): boolean {
    if (draft.logoUrl.trim() && !isSafeImageUrl(draft.logoUrl)) {
      setUrlError('Logo URL must start with https:// and be valid (max 400 characters).');
      return false;
    }
    if (draft.bgImageUrl.trim() && !isSafeImageUrl(draft.bgImageUrl)) {
      setUrlError('Background Image URL must start with https:// and be valid (max 400 characters).');
      return false;
    }
    setUrlError(null);
    return true;
  }

  async function handleSave() {
    if (!canEdit || !validateDraftUrls()) return;
    const res = await onSavePortal(selectedId, draft);
    flashStatus(res.ok, res.message);
  }

  async function handleApplyAll() {
    if (!canEdit || !validateDraftUrls()) return;
    const res = await onApplyThemeToAll({
      primaryColor: draft.primaryColor,
      accentColor: draft.accentColor,
      surfaceColor: draft.surfaceColor,
      themeMode: draft.themeMode,
      cardStyle: draft.cardStyle,
      logoUrl: draft.logoUrl,
      supportText: draft.supportText,
      showPortalLinks: draft.showPortalLinks,
    });
    flashStatus(res.ok, res.message);
  }

  async function handleReset() {
    if (!canEdit) return;
    const res = await onResetPortal(selectedId);
    flashStatus(res.ok, res.message);
  }

  async function handleToggleEnabled(id: PortalId) {
    if (!canEdit || id === 'admin') return;
    const cur = configs[id] ?? PORTAL_MAP[id].defaultLoginConfig;
    const res = await onSavePortal(id, { ...cur, enabled: !cur.enabled });
    flashStatus(res.ok, res.message);
  }

  const isDarkPreview = draft.themeMode === 'dark';
  const previewBtnText = getReadableTextColor(draft.primaryColor);
  const safeLogo = draft.logoUrl.trim() && isSafeImageUrl(draft.logoUrl) ? draft.logoUrl.trim() : '';
  const safeBg =
    draft.bgImageUrl.trim() && isSafeImageUrl(draft.bgImageUrl) ? draft.bgImageUrl.trim() : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-700">
            <Globe className="w-4 h-4" />
            Multi-Portal URLs &amp; Login Branding
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            सबै फिल्डका छुट्टाछुट्टै URL र कस्टम लगइन पेज
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Every department (Admin, Client App, Billing, NOC, Field Tech, Reseller, TR-069, IPTV, CCTV, HR) has its own shareable URL, stays connected to the same system, and lets you customize its login page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy('hub', hubUrl)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer whitespace-nowrap"
          >
            {copiedKey === 'hub' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedKey === 'hub' ? 'Copied Hub URL' : 'Copy Portal Hub URL'}
          </button>
          <button
            type="button"
            onClick={() => onSwitchPortal('hub')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Portal Hub
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab('directory')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              subTab === 'directory'
                ? 'bg-red-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            All Portal URLs ({PORTAL_DEFINITIONS.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('customize')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              subTab === 'customize'
                ? 'bg-red-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Customize Login Pages
          </button>
        </div>

        {!canEdit && (
          <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
            Read-only: Sign in as Super Admin to save login page customizations.
          </span>
        )}
      </div>

      {statusNote && (
        <div
          role="status"
          className={`px-4 py-3 rounded-lg border text-xs font-medium ${
            statusNote.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {statusNote.text}
        </div>
      )}

      {syncError && !statusNote && (
        <div className="px-4 py-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
          {syncError}
        </div>
      )}

      {/* TAB 1: DIRECTORY OF ALL CONNECTED FIELD URLS */}
      {subTab === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {PORTAL_DEFINITIONS.map((def) => {
            const cfg = configs[def.id] ?? def.defaultLoginConfig;
            const url = buildPortalUrl(def.id);
            const btnText = getReadableTextColor(cfg.primaryColor);
            return (
              <div
                key={def.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: cfg.primaryColor }} />
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: cfg.primaryColor, color: btnText }}
                      >
                        <PortalIcon iconKey={def.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-bold text-slate-900 truncate">{def.name}</h2>
                        <p className="text-[11px] text-slate-500 truncate">
                          {def.nameNe} · {def.suggestedRole}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canEdit || def.id === 'admin'}
                      onClick={() => void handleToggleEnabled(def.id)}
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shrink-0 ${
                        cfg.enabled
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {cfg.enabled ? 'Active' : 'Hidden'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{def.description}</p>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 flex items-center gap-2">
                    <code className="text-[11px] font-mono text-slate-800 truncate flex-1">
                      ?portal={def.slug}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(def.id, url)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950 cursor-pointer shrink-0"
                    >
                      {copiedKey === def.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy URL
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2 gap-y-0.5">
                    <span>
                      Brand: <strong className="text-slate-700">{cfg.brandName}</strong>
                    </span>
                    <span>·</span>
                    <span>
                      Style: <strong className="text-slate-700">{cfg.cardStyle}</strong> ({cfg.themeMode})
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(def.id);
                      setSubTab('customize');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-red-700 cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Customize Login
                  </button>

                  <button
                    type="button"
                    onClick={() => onSwitchPortal(def.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Open
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: CUSTOMIZE LOGIN PAGE + LIVE PREVIEW */}
      {subTab === 'customize' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form Panel */}
          <div className="xl:col-span-6 bg-white rounded-xl border border-slate-200 p-5 space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Portal to Customize
              </label>
              <div className="flex flex-wrap gap-1.5">
                {PORTAL_DEFINITIONS.map((def) => {
                  const active = def.id === selectedId;
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => setSelectedId(def.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <PortalIcon iconKey={def.iconKey} className="w-3.5 h-3.5" />
                      {def.shortLabel}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                <span className="font-mono truncate">URL: {buildPortalUrl(selectedId)}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(`edit-${selectedId}`, buildPortalUrl(selectedId))}
                  className="text-red-700 font-semibold hover:underline cursor-pointer shrink-0"
                >
                  {copiedKey === `edit-${selectedId}` ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Theme Presets */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                One-Click Color Presets
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PORTAL_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        themeMode: preset.themeMode,
                        surfaceColor: preset.surfaceColor,
                        primaryColor: preset.primaryColor,
                        accentColor: preset.accentColor,
                      }))
                    }
                    className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 hover:border-slate-400 text-left text-xs font-medium text-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Colors & Layout */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Primary Button</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={draft.primaryColor}
                    onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                    className="w-9 h-9 rounded border border-slate-200 cursor-pointer disabled:opacity-50"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.primaryColor}
                    onChange={(e) => setDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Accent / Link</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={draft.accentColor}
                    onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                    className="w-9 h-9 rounded border border-slate-200 cursor-pointer disabled:opacity-50"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.accentColor}
                    onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Background</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={!canEdit}
                    value={draft.surfaceColor}
                    onChange={(e) => setDraft((p) => ({ ...p, surfaceColor: e.target.value }))}
                    className="w-9 h-9 rounded border border-slate-200 cursor-pointer disabled:opacity-50"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.surfaceColor}
                    onChange={(e) => setDraft((p) => ({ ...p, surfaceColor: e.target.value }))}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Theme Mode</span>
                <select
                  disabled={!canEdit}
                  value={draft.themeMode}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, themeMode: e.target.value as PortalThemeMode }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Login Layout Style</span>
                <select
                  disabled={!canEdit}
                  value={draft.cardStyle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, cardStyle: e.target.value as PortalCardStyle }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="minimal">Minimal (Clean Open)</option>
                  <option value="centered-card">Centered Card</option>
                  <option value="split">Split Brand Panel</option>
                </select>
              </label>
            </div>

            {/* Text & Copy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Brand Name</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.brandNameMax}
                  value={draft.brandName}
                  onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Tagline (Kicker)</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.taglineMax}
                  value={draft.tagline}
                  onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Heading Title</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.headingMax}
                  value={draft.heading}
                  onChange={(e) => setDraft((p) => ({ ...p, heading: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Sign-In Button Label</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.buttonLabelMax}
                  value={draft.buttonLabel}
                  onChange={(e) => setDraft((p) => ({ ...p, buttonLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600">Subtitle / Welcome Message</span>
              <textarea
                rows={2}
                disabled={!canEdit}
                maxLength={PORTAL_VALIDATION_LIMITS.subtitleMax}
                value={draft.subtitle}
                onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Logo Image URL (https://)</span>
                <input
                  type="url"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.urlMax}
                  placeholder="https://yourisp.com.np/logo.png"
                  value={draft.logoUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, logoUrl: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Background Banner URL (https://)</span>
                <input
                  type="url"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.urlMax}
                  placeholder="https://yourisp.com.np/banner.jpg"
                  value={draft.bgImageUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, bgImageUrl: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            {urlError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {urlError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Support Line</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.supportTextMax}
                  value={draft.supportText}
                  onChange={(e) => setDraft((p) => ({ ...p, supportText: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Notice / Nepali Footer Note</span>
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={PORTAL_VALIDATION_LIMITS.footerNoteMax}
                  placeholder="Optional notice on login page..."
                  value={draft.footerNote}
                  onChange={(e) => setDraft((p) => ({ ...p, footerNote: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit || selectedId === 'client'}
                  checked={draft.showPasswordAuth}
                  onChange={(e) => setDraft((p) => ({ ...p, showPasswordAuth: e.target.checked }))}
                />
                <span>Username / Password</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit || selectedId === 'client'}
                  checked={draft.showGoogleAuth}
                  onChange={(e) => setDraft((p) => ({ ...p, showGoogleAuth: e.target.checked }))}
                />
                <span>Google Sign-In</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={draft.showPortalLinks}
                  onChange={(e) => setDraft((p) => ({ ...p, showPortalLinks: e.target.checked }))}
                />
                <span>Connected Portal Links</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit || selectedId === 'admin'}
                  checked={draft.enabled}
                  onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
                />
                <span>Portal Visible on Hub</span>
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                disabled={!canEdit || saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : `Save ${selectedDef.shortLabel} Login`}
              </button>

              <button
                type="button"
                disabled={!canEdit || saving}
                onClick={() => void handleApplyAll()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Apply Theme &amp; Logo to All
              </button>

              <button
                type="button"
                disabled={!canEdit || saving}
                onClick={() => void handleReset()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default
              </button>
            </div>
          </div>

          {/* Right Live Preview Panel */}
          <div className="xl:col-span-6 space-y-3 xl:sticky xl:top-20">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Eye className="w-4 h-4 text-red-700" />
                Live Login Preview — {selectedDef.name}
              </div>
              <button
                type="button"
                onClick={() => onSwitchPortal(selectedId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
              >
                Open Live URL
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div
              className={`rounded-2xl border border-slate-300 overflow-hidden shadow-sm min-h-[460px] flex items-center justify-center relative ${
                isDarkPreview ? 'text-white' : 'text-[#1b221e]'
              }`}
              style={{
                backgroundColor: draft.surfaceColor,
                backgroundImage: safeBg ? `url(${safeBg})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {safeBg && (
                <div
                  className={`absolute inset-0 ${
                    isDarkPreview ? 'bg-slate-950/70' : 'bg-white/75 backdrop-blur-[2px]'
                  }`}
                />
              )}

              <div
                className={`relative z-10 w-full ${
                  draft.cardStyle === 'split'
                    ? 'max-w-[640px] grid grid-cols-1 md:grid-cols-2 m-4 rounded-2xl overflow-hidden border shadow-lg'
                    : draft.cardStyle === 'centered-card'
                      ? 'max-w-[360px] m-4 p-6 rounded-2xl border shadow-lg'
                      : 'max-w-[360px] m-4 p-6'
                } ${
                  draft.cardStyle === 'minimal'
                    ? ''
                    : isDarkPreview
                      ? 'bg-slate-900/95 border-slate-700'
                      : 'bg-white/95 border-slate-200'
                }`}
              >
                {draft.cardStyle === 'split' && (
                  <div
                    className="p-6 flex flex-col justify-between gap-6"
                    style={{
                      backgroundColor: draft.primaryColor,
                      color: previewBtnText,
                    }}
                  >
                    <div className="flex items-center gap-2.5">
                      {safeLogo ? (
                        <img
                          src={safeLogo}
                          alt={draft.brandName}
                          className="w-9 h-9 rounded-lg object-contain bg-white p-0.5"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-black/15 flex items-center justify-center">
                          <PortalIcon iconKey={selectedDef.iconKey} className="w-5 h-5" />
                        </div>
                      )}
                      <span className="text-sm font-bold">{draft.brandName}</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                        {draft.tagline}
                      </div>
                      <div
                        className="text-2xl font-bold leading-tight"
                        style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                      >
                        {draft.heading}
                      </div>
                      <p className="text-xs opacity-85 leading-relaxed">{draft.subtitle}</p>
                    </div>
                    <div className="text-[11px] opacity-80">{draft.supportText}</div>
                  </div>
                )}

                <div className={draft.cardStyle === 'split' ? 'p-6 space-y-4' : 'space-y-4'}>
                  {draft.cardStyle !== 'split' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        {safeLogo ? (
                          <img
                            src={safeLogo}
                            alt={draft.brandName}
                            className="w-8 h-8 rounded-lg object-contain bg-white border border-black/10"
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: draft.primaryColor, color: previewBtnText }}
                          >
                            <PortalIcon iconKey={selectedDef.iconKey} className="w-4 h-4" />
                          </div>
                        )}
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: draft.accentColor }}>
                          {draft.brandName}
                        </span>
                      </div>
                      {draft.tagline && (
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: draft.accentColor }}>
                          {draft.tagline}
                        </p>
                      )}
                      <h3
                        className="text-2xl font-bold leading-tight"
                        style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                      >
                        {draft.heading}
                      </h3>
                      {draft.subtitle && (
                        <p className={`text-xs leading-relaxed ${isDarkPreview ? 'text-slate-300' : 'text-[#546058]'}`}>
                          {draft.subtitle}
                        </p>
                      )}
                    </div>
                  )}

                  {draft.showPasswordAuth && (
                    <div className="space-y-2.5">
                      <div
                        className={`h-9 rounded-lg border px-3 flex items-center text-xs ${
                          isDarkPreview
                            ? 'bg-slate-800 border-slate-700 text-slate-400'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        {selectedId === 'client' ? 'PPPoE Username' : 'Username'}
                      </div>
                      <div
                        className={`h-9 rounded-lg border px-3 flex items-center text-xs ${
                          isDarkPreview
                            ? 'bg-slate-800 border-slate-700 text-slate-400'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        ••••••••
                      </div>
                      <div
                        className="h-9 rounded-lg flex items-center justify-center text-xs font-semibold"
                        style={{ backgroundColor: draft.primaryColor, color: previewBtnText }}
                      >
                        {draft.buttonLabel}
                      </div>
                    </div>
                  )}

                  {draft.showGoogleAuth && selectedId !== 'client' && (
                    <div
                      className={`h-9 rounded-lg border flex items-center justify-center text-xs font-semibold ${
                        isDarkPreview
                          ? 'border-slate-700 bg-slate-800 text-white'
                          : 'border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      Continue with Google
                    </div>
                  )}

                  {draft.footerNote && (
                    <p
                      className={`text-[11px] rounded-md px-2.5 py-1.5 border ${
                        isDarkPreview
                          ? 'bg-white/5 border-white/10 text-slate-300'
                          : 'bg-black/5 border-black/5 text-slate-700'
                      }`}
                    >
                      {draft.footerNote}
                    </p>
                  )}

                  {draft.showPortalLinks && (
                    <div className="pt-2 border-t border-black/10 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold">
                      <span style={{ color: draft.accentColor }}>All Portals Hub</span>
                      <span style={{ color: draft.accentColor }}>Client App</span>
                      <span style={{ color: draft.accentColor }}>Billing</span>
                      <span style={{ color: draft.accentColor }}>NOC</span>
                    </div>
                  )}

                  <div className={`text-[10px] text-center pt-1 ${isDarkPreview ? 'text-slate-400' : 'text-slate-500'}`}>
                    {draft.cardStyle !== 'split' && draft.supportText && (
                      <div className="mb-0.5">{draft.supportText}</div>
                    )}
                    <div>{OWNERSHIP_SHORT_EN}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
