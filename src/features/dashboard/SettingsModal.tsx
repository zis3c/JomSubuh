import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Clock, Copy, Download, LogOut, RotateCcw, Search, ShieldCheck, Smartphone, Trash2, X } from 'lucide-react';
import { useModalTransition } from '@/utils/useModalTransition';
import {
  createPwaHandoffCode,
  fetchDeviceSessions,
  revokeDeviceSession,
  revokeOtherDeviceSessions,
  type AttendanceRecordItem,
  type DeviceSessionItem,
} from '@/services/apiClient';
import { attendanceReason, statusLabel } from '@/features/attendance/attendanceLabels';
import {
  STREAK_BADGES,
  badgeSurfaceClass,
  badgeTextClass,
} from '@/features/dashboard/streakBadges';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
  streakDays: number;
  history: AttendanceRecordItem[];
  lang: 'ms' | 'en';
  isLight: boolean;
  onClearLocalCache: () => void;
  onExportData: () => void;
  onRequestDeleteAccount: () => void;
}

function getDeviceSummary(): string {
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : 'Web';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Safari/i.test(ua)
    ? 'Safari'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return `${browser} · ${os}`;
}

export default function SettingsModal({
  isOpen,
  onClose,
  userEmail,
  streakDays,
  history,
  lang,
  isLight,
  onClearLocalCache,
  onExportData,
  onRequestDeleteAccount,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'badges' | 'logs' | 'data'>('badges');
  const [logSearch, setLogSearch] = useState('');
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [cacheCleared, setCacheCleared] = useState(false);
  const [sessions, setSessions] = useState<DeviceSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [handoffCode, setHandoffCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const [handoffCopied, setHandoffCopied] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [contentHeight, setContentHeight] = useState<number | undefined>(undefined);

  const filteredHistory = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.mosque_name.toLowerCase().includes(q) ||
        attendanceReason(item.reason_summary, lang).toLowerCase().includes(q) ||
        statusLabel(item.status, lang).toLowerCase().includes(q)
    );
  }, [history, logSearch, lang]);

  useEffect(() => {
    if (!isOpen || tab !== 'data') return;
    let active = true;
    setLoadingSessions(true);
    fetchDeviceSessions().then((rows) => {
      if (active) {
        setSessions(rows);
        setLoadingSessions(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, tab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !contentRef.current) return;
    const el = contentRef.current;
    const update = () => setContentHeight(el.scrollHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, tab, cacheCleared, logSearch, filteredHistory.length, selectedLogId, sessions.length, loadingSessions]);

  const { shouldRender, isVisible } = useModalTransition(isOpen);

  if (!shouldRender) return null;

  const handleClearCache = () => {
    onClearLocalCache();
    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 2500);
  };

  const handleCreateHandoff = async () => {
    setHandoffBusy(true);
    setHandoffError(null);
    setHandoffCopied(false);
    try {
      const result = await createPwaHandoffCode();
      setHandoffCode({ code: result.code, expiresAt: result.expires_at });
    } catch (err) {
      setHandoffError(
        err instanceof Error
          ? err.message
          : lang === 'ms'
          ? 'Gagal menjana kod PWA.'
          : 'Failed to generate a PWA code.'
      );
    } finally {
      setHandoffBusy(false);
    }
  };

  const handleCopyHandoff = async () => {
    if (!handoffCode) return;
    try {
      await navigator.clipboard.writeText(handoffCode.code);
      setHandoffCopied(true);
      setTimeout(() => setHandoffCopied(false), 1600);
    } catch {
      // Clipboard permission can be unavailable; the code remains visible.
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      const ok = await revokeDeviceSession(sessionId);
      if (ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setRevokingId('all-others');
    try {
      const ok = await revokeOtherDeviceSessions();
      if (ok) {
        setSessions((prev) => prev.filter((s) => s.is_current));
      }
    } finally {
      setRevokingId(null);
    }
  };

  const formatLastSeen = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(lang === 'ms' ? 'ms-MY' : 'en-GB', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const deviceSummary = getDeviceSummary();
  const siteHost = typeof window !== 'undefined' ? window.location.host : 'jomsubuh.pages.dev';
  const otherSessionsCount = sessions.filter((s) => !s.is_current).length;

  return (
    <div
      data-lenis-prevent
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[calc(100svh-2rem)] overflow-y-auto overscroll-contain custom-scroll rounded-2xl border p-5 shadow-2xl space-y-4 transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 id="settings-title" className="text-sm font-bold tracking-tight">
            {lang === 'ms' ? 'Tetapan & Lencana' : 'Settings & Badges'}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-lg transition-colors ${
              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Segmented Tabs */}
        <div
          className={`flex items-center gap-1 p-1 rounded-xl border text-[11px] font-semibold ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#090C0B] border-white/10'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('badges')}
            className={`flex-auto h-8 px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'badges'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <Award className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Lencana' : 'Badges'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`flex-auto h-8 px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'logs'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Log Rekod' : 'Record Log'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('data')}
            className={`flex-auto h-8 px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'data'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Sesi & Data' : 'Session & Data'}</span>
          </button>
        </div>

        {/* Smooth Dynamic Height Wrapper */}
        <div
          data-lenis-prevent
          className="transition-[height] duration-300 ease-out overflow-hidden"
          style={{ height: contentHeight !== undefined ? `${contentHeight}px` : 'auto' }}
        >
          <div ref={contentRef}>
            {tab === 'badges' ? (
              <div
                data-lenis-prevent
                className="custom-scroll max-h-64 overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-2 pb-4 [mask-image:linear-gradient(to_bottom,black_86%,transparent_100%)]"
              >
                {STREAK_BADGES.map((badge) => {
                  const unlocked = streakDays >= badge.minDays;
                  return (
                    <div
                      key={badge.level}
                      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-3 text-xs ${
                        unlocked
                          ? `${badgeSurfaceClass(badge, isLight)} ${badgeTextClass(
                              badge,
                              isLight
                            )}`
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-400'
                          : 'bg-[#090C0B] border-white/10 text-zinc-500'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                            unlocked
                              ? `${badgeSurfaceClass(badge, isLight)} ${badgeTextClass(
                                  badge,
                                  isLight
                                )}`
                              : isLight
                              ? 'bg-white border-slate-200'
                              : 'bg-white/[0.04] border-white/10'
                          }`}
                        >
                          Lv.{badge.level}
                        </span>
                        <span
                          className={`font-bold truncate ${
                            unlocked ? badgeTextClass(badge, isLight) : ''
                          }`}
                        >
                          {lang === 'ms' ? badge.nameMs : badge.nameEn}
                        </span>
                      </div>
                      <span className="text-[11px] tabular-nums opacity-75 shrink-0">
                        {badge.minDays} {lang === 'ms' ? 'hari' : 'days'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : tab === 'logs' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder={
                      lang === 'ms'
                        ? 'Cari masjid, status atau sebab...'
                        : 'Search mosque, status or reason...'
                    }
                    className={`w-full h-8 rounded-lg border pl-8 pr-7 text-xs outline-none ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#090C0B] border-white/10 text-zinc-100'
                    }`}
                  />
                  {logSearch && (
                    <button
                      type="button"
                      onClick={() => setLogSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-55 hover:opacity-100"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div
                  data-lenis-prevent
                  className={`custom-scroll overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-2 pb-4 transition-[max-height] duration-300 ease-out [mask-image:linear-gradient(to_bottom,black_86%,transparent_100%)] ${
                    selectedLogId ? 'max-h-80' : 'max-h-56'
                  }`}
                >
                  {filteredHistory.length === 0 ? (
                    <p className="text-xs opacity-60 text-center py-6">
                      {lang === 'ms' ? 'Tiada rekod Subuh ditemui.' : 'No Subuh records found.'}
                    </p>
                  ) : (
                    filteredHistory.slice(0, 50).map((item, idx) => {
                      const isExpanded = selectedLogId === item.id;
                      const checkLabelMap: Record<string, string> = {
                        challenge_nonce: lang === 'ms' ? 'Sesi Kamera' : 'Camera Session',
                        image_decode: lang === 'ms' ? 'Format Foto' : 'Photo Format',
                        duplicate_hash: lang === 'ms' ? 'Gambar Unik' : 'Unique Photo',
                        perceptual_similarity: lang === 'ms' ? 'Gambar Berbeza' : 'Distinct Photo',
                        geofence: lang === 'ms' ? 'Lokasi 150m' : '150m Location',
                        mosque_registry: lang === 'ms' ? 'Daftar Masjid' : 'Mosque Registry',
                        subuh_window: lang === 'ms' ? 'Waktu Subuh' : 'Subuh Window',
                      };

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedLogId(isExpanded ? null : item.id)}
                          className={`w-full text-left rounded-xl border px-3 py-2 space-y-1.5 text-xs transition-colors cursor-pointer ${
                            isExpanded
                              ? 'border-emerald-500/45 bg-emerald-500/5'
                              : isLight
                              ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                              : 'bg-[#090C0B] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold truncate">
                              <span className="opacity-45 tabular-nums mr-1.5">{idx + 1}.</span>
                              {item.mosque_name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                item.status === 'verified'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : item.status === 'pending_review'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {statusLabel(item.status, lang)}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-2 text-[11px] opacity-75">
                            <span className={isExpanded ? 'leading-relaxed' : 'truncate'}>
                              {attendanceReason(item.reason_summary, lang)}
                            </span>
                            <span className="tabular-nums shrink-0">
                              {new Date(item.server_received_at).toLocaleString('en-GB', {
                                day: '2-digit',
                                month: '2-digit',
                                year: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                              })}
                            </span>
                          </div>
                          {item.checks && item.checks.length > 0 && (
                            <div
                              className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
                                isExpanded
                                  ? 'grid-rows-[1fr] opacity-100 mt-1.5'
                                  : 'grid-rows-[0fr] opacity-0 mt-0'
                              }`}
                            >
                              <div className="overflow-hidden">
                                <div className="pt-1.5 border-t border-white/10 grid grid-cols-2 gap-1.5">
                                  {item.checks.map((chk) => (
                                    <div
                                      key={chk.check_name}
                                      className={`rounded-lg border px-2 py-1 flex items-center justify-between gap-1 text-[10px] ${
                                        isLight ? 'bg-white border-slate-200' : 'bg-[#111615] border-white/10'
                                      }`}
                                    >
                                      <span className="truncate opacity-80">
                                        {checkLabelMap[chk.check_name] ?? chk.check_name}
                                      </span>
                                      <span
                                        className={`font-bold uppercase shrink-0 ${
                                          chk.result === 'pass'
                                            ? 'text-emerald-400'
                                            : chk.result === 'warn'
                                            ? 'text-amber-400'
                                            : 'text-rose-400'
                                        }`}
                                      >
                                        {chk.result}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Active Device & Website Session Info */}
                <div
                  className={`rounded-xl border p-3 space-y-2 text-[11px] ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
                      {lang === 'ms' ? 'Sesi Peranti Aktif' : 'Active Device Sessions'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold text-[10px] tabular-nums">
                      {loadingSessions ? '...' : `${sessions.length || 1} ${lang === 'ms' ? 'Aktif' : 'Active'}`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between opacity-75">
                    <span>{lang === 'ms' ? 'Akaun' : 'Account'}</span>
                    <span className="font-medium truncate max-w-[190px]">{userEmail}</span>
                  </div>
                  <div className="flex items-center justify-between opacity-75">
                    <span>{lang === 'ms' ? 'Laman Web' : 'Website'}</span>
                    <span className="font-medium">{siteHost}</span>
                  </div>

                  <div
                    data-lenis-prevent
                    className="custom-scroll pt-1.5 border-t border-white/10 space-y-1.5 max-h-[155px] overflow-y-auto overscroll-contain touch-pan-y pr-2"
                  >
                    {sessions.length > 0 ? (
                      sessions.map((sess) => (
                        <div
                          key={sess.id}
                          className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 ${
                            sess.is_current
                              ? isLight
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : 'bg-emerald-500/10 border-emerald-500/25'
                              : isLight
                              ? 'bg-white border-slate-200'
                              : 'bg-[#111615] border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold truncate">{sess.device_label}</span>
                              {sess.is_current && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 text-[9px] font-bold shrink-0">
                                  {lang === 'ms' ? 'Peranti ini' : 'This device'}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] opacity-60">
                              {lang === 'ms' ? 'Aktif' : 'Last active'} {formatLastSeen(sess.last_seen_at)}
                            </p>
                          </div>
                          {!sess.is_current && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeSession(sess.id)}
                              disabled={revokingId === sess.id}
                              title={lang === 'ms' ? 'Log keluar peranti ini' : 'Sign out this device'}
                              className={`h-7 px-2 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                                isLight
                                  ? 'border-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                                  : 'border-white/10 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30'
                              }`}
                            >
                              <LogOut className="w-3 h-3" />
                              <span>{revokingId === sess.id ? '...' : lang === 'ms' ? 'Keluar' : 'Revoke'}</span>
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="flex items-center justify-between opacity-75">
                        <span>{lang === 'ms' ? 'Peranti' : 'Device'}</span>
                        <span className="font-medium">{deviceSummary}</span>
                      </div>
                    )}
                  </div>

                  {otherSessionsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeOtherSessions()}
                      disabled={revokingId === 'all-others'}
                      className={`w-full h-8 rounded-lg border text-[11px] font-semibold transition-colors ${
                        isLight
                          ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                      }`}
                    >
                      {revokingId === 'all-others'
                        ? '...'
                        : lang === 'ms'
                        ? `Tamatkan ${otherSessionsCount} peranti lain`
                        : `Sign out ${otherSessionsCount} other device${otherSessionsCount > 1 ? 's' : ''}`}
                    </button>
                  )}
                </div>

                <div
                  className={`rounded-xl border p-3 space-y-2 text-[11px] ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
                      {lang === 'ms' ? 'Kod Log Masuk PWA' : 'PWA Sign-In Code'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCreateHandoff()}
                      disabled={handoffBusy}
                      className={`h-7 px-2 rounded-md border text-[10px] font-semibold transition-colors ${
                        isLight
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      {handoffBusy ? '...' : lang === 'ms' ? 'Jana Kod' : 'Generate'}
                    </button>
                  </div>
                  <p className="text-[10px] leading-relaxed opacity-65">
                    {lang === 'ms'
                      ? 'Untuk PWA iOS yang menyekat Google Sign-In. Jana kod di Safari, kemudian masukkan kod dalam PWA. Sah selama 5 minit.'
                      : 'For iOS PWA where Google Sign-In is blocked. Generate this code in Safari, then enter it in the PWA. Valid for 5 minutes.'}
                  </p>
                  {handoffCode && (
                    <div
                      className={`rounded-lg border p-2 flex items-center justify-between gap-2 ${
                        isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-[#111615] border-white/10'
                      }`}
                    >
                      <span className="font-mono text-base font-bold tracking-[0.22em] text-emerald-500 tabular-nums">
                        {handoffCode.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyHandoff()}
                        className={`h-7 px-2 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                          isLight
                            ? 'border-slate-200 hover:bg-slate-50'
                            : 'border-white/10 hover:bg-white/[0.05]'
                        }`}
                      >
                        <Copy className="w-3 h-3" />
                        {handoffCopied
                          ? lang === 'ms'
                            ? 'Disalin'
                            : 'Copied'
                          : lang === 'ms'
                          ? 'Salin'
                          : 'Copy'}
                      </button>
                    </div>
                  )}
                  {handoffError && (
                    <p className="text-[10px] font-semibold text-amber-500">{handoffError}</p>
                  )}
                </div>

                <button
                  onClick={handleClearCache}
                  className={`w-full h-9 px-3.5 rounded-lg border flex items-center gap-2.5 text-xs font-medium transition-colors ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-50'
                      : 'border-white/10 hover:bg-white/[0.05]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    {cacheCleared
                      ? lang === 'ms'
                        ? 'Cache & kuki lokasi dibersihkan!'
                        : 'Local cache cleared!'
                      : lang === 'ms'
                      ? 'Kosongkan Cache & Kuki Lokasi'
                      : 'Clear Local Cache & Cookies'}
                  </span>
                </button>

                <button
                  onClick={onExportData}
                  className={`w-full h-9 px-3.5 rounded-lg border flex items-center gap-2.5 text-xs font-medium transition-colors ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-50'
                      : 'border-white/10 hover:bg-white/[0.05]'
                  }`}
                >
                  <Download className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    {lang === 'ms' ? 'Muat Turun Rekod Saya (JSON)' : 'Export My Records (JSON)'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onRequestDeleteAccount();
                  }}
                  className={`w-full h-9 px-3.5 rounded-lg border flex items-center gap-2.5 text-xs font-semibold text-rose-400 transition-colors ${
                    isLight
                      ? 'border-rose-200 hover:bg-rose-50'
                      : 'border-rose-500/20 hover:bg-rose-500/10'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lang === 'ms' ? 'Padam Semua Rekod & Akaun' : 'Reset & Delete Account'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
