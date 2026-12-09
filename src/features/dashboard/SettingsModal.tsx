import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Copy, Database, Download, KeyRound, LogOut, MessageSquare, RotateCcw, Search, Send, Smartphone, Trash2, X } from 'lucide-react';
import { useModalTransition } from '@/utils/useModalTransition';
import { isStandalonePwa } from '@/utils/pwa';
import {
  createPwaHandoffCode,
  fetchDeviceSessions,
  fetchMySupportRequests,
  revokeDeviceSession,
  revokeOtherDeviceSessions,
  submitSupportRequest,
  type AttendanceRecordItem,
  type DeviceSessionItem,
  type SupportRequestItem,
} from '@/services/apiClient';
import { attendanceReason, statusLabel } from '@/features/attendance/attendanceLabels';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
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
  history,
  lang,
  isLight,
  onClearLocalCache,
  onExportData,
  onRequestDeleteAccount,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'sessions' | 'data' | 'logs' | 'support'>('sessions');
  const [supportCategory, setSupportCategory] = useState<'issue' | 'attendance' | 'question' | 'suggestion'>('question');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSent, setSupportSent] = useState(false);
  const [myRequests, setMyRequests] = useState<SupportRequestItem[]>([]);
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
  const [handoffCooldown, setHandoffCooldown] = useState(0);
  const [handoffExpiresInSec, setHandoffExpiresInSec] = useState(0);
  const inStandalonePwa = isStandalonePwa();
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
    if (!isOpen || tab !== 'sessions') return;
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
    if (!isOpen || tab !== 'support') return;
    let active = true;
    fetchMySupportRequests().then((rows) => {
      if (active) setMyRequests(rows);
    });
    return () => {
      active = false;
    };
  }, [isOpen, tab]);

  useEffect(() => {
    if (isOpen) {
      setTab('sessions');
      setSupportSent(false);
      setSupportError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (handoffCooldown <= 0) return;
    const timer = window.setTimeout(() => setHandoffCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [handoffCooldown]);

  useEffect(() => {
    if (!handoffCode) {
      setHandoffExpiresInSec(0);
      return;
    }
    const updateExpiry = () => {
      const remaining = Math.ceil((new Date(handoffCode.expiresAt).getTime() - Date.now()) / 1000);
      if (remaining <= 0) {
        setHandoffCode(null);
        setHandoffExpiresInSec(0);
        return false;
      }
      setHandoffExpiresInSec(remaining);
      return true;
    };
    if (!updateExpiry()) return;
    const timer = window.setInterval(updateExpiry, 1000);
    return () => window.clearInterval(timer);
  }, [handoffCode]);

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
      setHandoffCooldown(30);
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
            {lang === 'ms' ? 'Tetapan' : 'Settings'}
          </h3>
          <button type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 rounded-lg transition-colors ${
              isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Segmented Tabs (dynamically sized per label) */}
        <div
          className={`flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl border text-[11px] font-semibold ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#090C0B] border-white/10'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('sessions')}
            className={`flex-auto h-8 px-1.5 sm:px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
              tab === 'sessions'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Sesi' : 'Sessions'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('data')}
            className={`flex-auto h-8 px-1.5 sm:px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
              tab === 'data'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Data' : 'Data'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`flex-auto h-8 px-1.5 sm:px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
              tab === 'logs'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Rekod' : 'Logs'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('support')}
            className={`flex-auto h-8 px-1.5 sm:px-2.5 whitespace-nowrap rounded-lg flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
              tab === 'support'
                ? isLight
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'bg-[#1A211F] text-emerald-400'
                : 'opacity-65 hover:opacity-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'ms' ? 'Bantuan' : 'Help'}</span>
          </button>
        </div>

        {/* Smooth Dynamic Height Wrapper */}
        <div
          data-lenis-prevent
          className="transition-[height] duration-300 ease-out overflow-hidden"
          style={{ height: contentHeight !== undefined ? `${contentHeight}px` : 'auto' }}
        >
          <div ref={contentRef}>
            {tab === 'support' ? (
              <div className="space-y-3">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!supportSubject.trim() || !supportMessage.trim()) return;
                    setSupportBusy(true);
                    setSupportError(null);
                    setSupportSent(false);
                    try {
                      const created = await submitSupportRequest({
                        category: supportCategory,
                        subject: supportSubject.trim(),
                        message: supportMessage.trim(),
                      });
                      setMyRequests((prev) => [created, ...prev]);
                      setSupportSubject('');
                      setSupportMessage('');
                      setSupportSent(true);
                    } catch (err) {
                      setSupportError(
                        err instanceof Error ? err.message : 'Gagal menghantar mesej.'
                      );
                    } finally {
                      setSupportBusy(false);
                    }
                  }}
                  className="space-y-2.5"
                >
                  <p className="text-[11px] opacity-70">
                    {lang === 'ms'
                      ? 'Tanya soalan, lapor masalah sistem, atau minta semakan rekod terus kepada pemilik.'
                      : 'Ask a question, report a system issue, or request a check-in review directly from the owner.'}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {(
                      [
                        { id: 'issue', ms: 'Masalah Sistem', en: 'System Issue' },
                        { id: 'attendance', ms: 'Semakan Subuh', en: 'Subuh Review' },
                        { id: 'question', ms: 'Soalan', en: 'Question' },
                        { id: 'suggestion', ms: 'Cadangan', en: 'Suggestion' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSupportCategory(cat.id)}
                        className={`h-8 rounded-lg border font-semibold transition-colors ${
                          supportCategory === cat.id
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-500'
                            : isLight
                            ? 'border-slate-200 bg-slate-50 text-slate-600'
                            : 'border-white/10 bg-[#090C0B] text-zinc-400'
                        }`}
                      >
                        {lang === 'ms' ? cat.ms : cat.en}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={supportSubject}
                    onChange={(e) => setSupportSubject(e.target.value)}
                    placeholder={lang === 'ms' ? 'Tajuk ringkas...' : 'Short subject...'}
                    className={`w-full h-9 rounded-lg border px-3 text-xs outline-none ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#090C0B] border-white/10 text-zinc-100'
                    }`}
                  />
                  <textarea
                    required
                    minLength={5}
                    maxLength={1500}
                    rows={3}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder={
                      lang === 'ms'
                        ? 'Terangkan butiran (cth: tarikh, masjid, atau ralat)...'
                        : 'Describe details (e.g. date, mosque, or error)...'
                    }
                    className={`w-full rounded-lg border p-2.5 text-xs outline-none resize-none ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-900'
                        : 'bg-[#090C0B] border-white/10 text-zinc-100'
                    }`}
                  />
                  {supportError && (
                    <p className={`text-[11px] font-semibold ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                      {supportError}
                    </p>
                  )}
                  {supportSent && (
                    <p className="text-[11px] font-semibold text-emerald-500">
                      {lang === 'ms'
                        ? 'Mesej berjaya dihantar kepada pemilik.'
                        : 'Message sent to the owner.'}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={supportBusy || supportSubject.trim().length < 2 || supportMessage.trim().length < 5}
                    className="w-full h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {supportBusy
                        ? '...'
                        : lang === 'ms'
                        ? 'Hantar kepada Pemilik'
                        : 'Send to Owner'}
                    </span>
                  </button>
                </form>

                {myRequests.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-current/10">
                    <p className="text-[11px] font-bold opacity-75">
                      {lang === 'ms' ? 'Permintaan Terkini' : 'Recent Requests'}
                    </p>
                    <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
                      {myRequests.map((req) => (
                        <div
                          key={req.id}
                          className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-center justify-between gap-2 ${
                            isLight
                              ? 'bg-slate-50 border-slate-200'
                              : 'bg-[#090C0B] border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{req.subject}</p>
                            <p className="text-[10px] opacity-60 truncate">{req.message}</p>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              req.status === 'resolved'
                                ? isLight
                                  ? 'bg-emerald-500/15 text-emerald-700'
                                  : 'bg-emerald-500/15 text-emerald-400'
                                : isLight
                                ? 'bg-amber-500/15 text-amber-700'
                                : 'bg-amber-500/15 text-amber-400'
                            }`}
                          >
                            {req.status === 'resolved'
                              ? lang === 'ms'
                                ? 'Selesai'
                                : 'Resolved'
                              : lang === 'ms'
                              ? 'Dibuka'
                              : 'Open'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                  className={`custom-scroll overflow-y-auto overscroll-contain touch-pan-y grid gap-1.5 content-start pr-2 pb-4 transition-[max-height] duration-300 ease-out [mask-image:linear-gradient(to_bottom,black_86%,transparent_100%)] ${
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
                                  ? isLight
                                    ? 'bg-emerald-500/15 text-emerald-700'
                                    : 'bg-emerald-500/15 text-emerald-400'
                                  : item.status === 'pending_review'
                                  ? isLight
                                    ? 'bg-amber-500/15 text-amber-700'
                                    : 'bg-amber-500/15 text-amber-400'
                                  : isLight
                                  ? 'bg-rose-500/15 text-rose-700'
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
                          {isExpanded && item.checks && item.checks.length > 0 && (
                            <div className="pt-1.5 mt-1.5 border-t border-white/10 grid grid-cols-2 gap-1.5">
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
                                        ? isLight
                                          ? 'text-emerald-700'
                                          : 'text-emerald-400'
                                        : chk.result === 'warn'
                                        ? isLight
                                          ? 'text-amber-700'
                                          : 'text-amber-400'
                                        : isLight
                                        ? 'text-rose-700'
                                        : 'text-rose-400'
                                    }`}
                                  >
                                    {chk.result}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : tab === 'sessions' ? (
              <div className="space-y-4">
                {/* Group 1: Active Device Sessions */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-0.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold tracking-tight">
                        {lang === 'ms' ? 'Sesi Peranti Aktif' : 'Active Sessions'}
                      </p>
                      <p className="text-[10px] opacity-55 truncate">
                        {userEmail} · {siteHost}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${
                        isLight
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/20'
                      }`}
                    >
                      {loadingSessions ? '...' : `${sessions.length || 1} ${lang === 'ms' ? 'Aktif' : 'Active'}`}
                    </span>
                  </div>

                  <div
                    className={`rounded-xl border overflow-hidden ${
                      isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#090C0B] border-white/10'
                    }`}
                  >
                    <div
                      data-lenis-prevent
                      className={`custom-scroll max-h-[168px] overflow-y-auto overscroll-contain touch-pan-y divide-y ${
                        isLight ? 'divide-slate-200/80' : 'divide-white/[0.06]'
                      }`}
                    >
                      {sessions.length > 0 ? (
                        sessions.map((sess) => (
                          <div
                            key={sess.id}
                            className={`px-3 py-2.5 flex items-center justify-between gap-2.5 text-[11px] ${
                              sess.is_current
                                ? isLight
                                  ? 'bg-emerald-50/50'
                                  : 'bg-emerald-500/[0.06]'
                                : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  sess.is_current
                                    ? 'bg-emerald-500 ring-4 ring-emerald-500/15'
                                    : isLight
                                    ? 'bg-slate-300'
                                    : 'bg-white/20'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold truncate">{sess.device_label}</span>
                                  {sess.is_current && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold shrink-0 ${
                                        isLight
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-emerald-500/15 text-emerald-400'
                                      }`}
                                    >
                                      {lang === 'ms' ? 'Peranti ini' : 'This device'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] opacity-55">
                                  {lang === 'ms' ? 'Aktif' : 'Last active'} {formatLastSeen(sess.last_seen_at)}
                                </p>
                              </div>
                            </div>
                            {!sess.is_current && (
                              <button
                                type="button"
                                onClick={() => void handleRevokeSession(sess.id)}
                                disabled={revokingId === sess.id}
                                title={lang === 'ms' ? 'Log keluar peranti ini' : 'Sign out this device'}
                                className={`h-7 px-2.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                                  isLight
                                    ? 'text-slate-600 hover:bg-rose-50 hover:text-rose-600'
                                    : 'text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400'
                                }`}
                              >
                                <LogOut className="w-3 h-3" />
                                <span>{revokingId === sess.id ? '...' : lang === 'ms' ? 'Keluar' : 'Revoke'}</span>
                              </button>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="px-3 py-2.5 flex items-center justify-between text-[11px] opacity-75">
                          <span className="flex items-center gap-2">
                            <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
                            {lang === 'ms' ? 'Peranti' : 'Device'}
                          </span>
                          <span className="font-medium">{deviceSummary}</span>
                        </div>
                      )}
                    </div>

                    {otherSessionsCount > 0 && (
                      <div
                        className={`border-t ${
                          isLight ? 'border-slate-200/80' : 'border-white/[0.06]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleRevokeOtherSessions()}
                          disabled={revokingId === 'all-others'}
                          className={`w-full h-9 px-3 text-[11px] font-semibold transition-colors ${
                            isLight
                              ? 'text-amber-700 hover:bg-amber-50'
                              : 'text-amber-400 hover:bg-amber-500/10'
                          }`}
                        >
                          {revokingId === 'all-others'
                            ? '...'
                            : lang === 'ms'
                            ? `Tamatkan ${otherSessionsCount} peranti lain`
                            : `Sign out ${otherSessionsCount} other device${otherSessionsCount > 1 ? 's' : ''}`}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Group 2: Compact PWA Handoff Code (only in browser, hidden inside installed PWA) */}
                {!inStandalonePwa && (
                  <div
                    className={`rounded-xl border px-3 py-2.5 space-y-2 ${
                      isLight ? 'bg-slate-50/70 border-slate-200' : 'bg-[#090C0B] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isLight
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-emerald-500/12 text-emerald-400'
                          }`}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold leading-tight">
                            {lang === 'ms' ? 'Kod Log Masuk PWA' : 'PWA Sign-In Code'}
                          </p>
                          <p className="text-[10px] opacity-55 truncate">
                            {lang === 'ms'
                              ? 'Kod 5 minit untuk log masuk PWA (iPhone/iPad)'
                              : '5-minute code for installed PWA (iPhone/iPad)'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCreateHandoff()}
                        disabled={handoffBusy || handoffCooldown > 0}
                        className={`h-7 px-2.5 rounded-lg border text-[10px] font-semibold shrink-0 transition-colors disabled:opacity-55 disabled:cursor-not-allowed tabular-nums ${
                          isLight
                            ? 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {handoffBusy
                          ? '...'
                          : handoffCooldown > 0
                          ? lang === 'ms'
                            ? `Tunggu ${handoffCooldown}s`
                            : `Wait ${handoffCooldown}s`
                          : lang === 'ms'
                          ? 'Jana Kod'
                          : 'Generate'}
                      </button>
                    </div>
                    {handoffCode && (
                      <div
                        className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                          isLight
                            ? 'bg-white border-slate-200'
                            : 'bg-[#111615] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                          <span className="font-mono text-base font-bold tracking-[0.2em] text-emerald-500 tabular-nums leading-none">
                            {handoffCode.code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold tabular-nums leading-none shrink-0 ${
                              handoffExpiresInSec <= 60
                                ? isLight
                                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                                : isLight
                                ? 'bg-slate-100 border-slate-200 text-slate-600'
                                : 'bg-white/[0.06] border-white/10 text-zinc-300'
                            }`}
                            title={lang === 'ms' ? 'Masa tamat tempoh' : 'Code expiry'}
                          >
                            <Clock className="w-2.5 h-2.5 opacity-75" />
                            {Math.floor(handoffExpiresInSec / 60)}:
                            {String(handoffExpiresInSec % 60).padStart(2, '0')}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyHandoff()}
                          className={`h-7 px-2.5 rounded-md border text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                            isLight
                              ? 'border-slate-200 hover:bg-slate-50'
                              : 'border-white/10 hover:bg-white/[0.06]'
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
                      <p className={`text-[10px] font-semibold leading-tight ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>
                        {handoffError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Group 1: Local Cache & Export */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold tracking-tight px-0.5">
                    {lang === 'ms' ? 'Storan & Eksport' : 'Storage & Export'}
                  </p>
                  <div
                    className={`rounded-xl border overflow-hidden divide-y ${
                      isLight
                        ? 'bg-slate-50/70 border-slate-200 divide-slate-200/80'
                        : 'bg-[#090C0B] border-white/10 divide-white/[0.06]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={handleClearCache}
                      className={`w-full h-10 px-3 flex items-center gap-2.5 text-xs font-medium transition-colors text-left ${
                        isLight ? 'hover:bg-slate-100/80' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">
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
                      type="button"
                      onClick={onExportData}
                      className={`w-full h-10 px-3 flex items-center gap-2.5 text-xs font-medium transition-colors text-left ${
                        isLight ? 'hover:bg-slate-100/80' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">
                        {lang === 'ms' ? 'Muat Turun Rekod Saya (JSON)' : 'Export My Records (JSON)'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Group 2: Danger Zone */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold tracking-tight text-rose-500/90 px-0.5">
                    {lang === 'ms' ? 'Akaun' : 'Account'}
                  </p>
                  <div
                    className={`rounded-xl border overflow-hidden ${
                      isLight
                        ? 'bg-rose-50/40 border-rose-200/80'
                        : 'bg-rose-500/[0.04] border-rose-500/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestDeleteAccount();
                      }}
                      className={`w-full h-10 px-3 flex items-center gap-2.5 text-xs font-semibold transition-colors text-left ${
                        isLight
                          ? 'text-rose-600 hover:bg-rose-50'
                          : 'text-rose-400 hover:bg-rose-500/10'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {lang === 'ms' ? 'Padam Semua Rekod & Akaun' : 'Reset & Delete Account'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
