import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, CheckCircle2, Crown, MessageSquare, RefreshCw, Search, ShieldCheck, Users, X } from 'lucide-react';
import {
  fetchOwnerOverview,
  resolveOwnerSupportRequest,
  type OwnerOverview,
  type OwnerRecentRecord,
  type OwnerSupportRequest,
  type OwnerUserItem,
} from '@/services/apiClient';
import { attendanceReason } from '@/features/attendance/attendanceLabels';
import { iconButtonClass } from '@/styles/theme';
import { useModalTransition } from '@/utils/useModalTransition';

interface OwnerInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'ms' | 'en';
  isLight: boolean;
}

interface GroupedActivity extends OwnerRecentRecord {
  attempts: number;
}

const CHECK_LABELS: Record<string, { ms: string; en: string }> = {
  geofence: { ms: 'Lokasi 150m', en: '150m Location' },
  subuh_window: { ms: 'Waktu 15m', en: '15m Window' },
  duplicate_hash: { ms: 'Gambar Unik', en: 'Unique Photo' },
  perceptual_similarity: { ms: 'Gambar Berbeza', en: 'Distinct Photo' },
  image_decode: { ms: 'Format Foto', en: 'Photo Format' },
  challenge_nonce: { ms: 'Sesi Kamera', en: 'Camera Session' },
  mosque_registry: { ms: 'Daftar Masjid', en: 'Mosque Registry' },
};

export default function OwnerInspectorModal({
  isOpen,
  onClose,
  lang,
  isLight,
}: OwnerInspectorModalProps) {
  const [data, setData] = useState<OwnerOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'users' | 'activity' | 'support'>('users');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'pending_review' | 'rejected'>('all');
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [selectedUser, setSelectedUser] = useState<OwnerUserItem | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<GroupedActivity | null>(null);
  const [selectedSupport, setSelectedSupport] = useState<OwnerSupportRequest | null>(null);

  const contentRef = useRef<HTMLDivElement | null>(null);
  const [contentHeight, setContentHeight] = useState<number | undefined>(undefined);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOwnerOverview();
      setData(res);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setError(
        raw.toLowerCase().includes('fetch') || !raw
          ? lang === 'ms'
            ? 'Pelayan pemantau tidak dapat dihubungi buat masa ini.'
            : 'Inspector server is currently unreachable.'
          : raw
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setStatusFilter('all');
      setVisibleLimit(20);
      setSelectedUser(null);
      setSelectedActivity(null);
      setSelectedSupport(null);
      void load();
    }
  }, [isOpen]);

  useEffect(() => {
    setVisibleLimit(20);
    setSelectedUser(null);
    setSelectedActivity(null);
  }, [tab, search, statusFilter]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const update = () => setContentHeight(el.scrollHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab, data, search, statusFilter, visibleLimit, selectedUser, selectedActivity, error]);

  // Deduplicate recent activity by user + mosque + date
  const groupedActivities = useMemo<GroupedActivity[]>(() => {
    if (!data) return [];
    const seen = new Map<string, GroupedActivity>();
    for (const r of data.recent_records) {
      const dayKey = r.created_at.slice(0, 10);
      const key = `${r.user_email}__${r.mosque_name}__${dayKey}`;
      const existing = seen.get(key);
      if (existing) {
        existing.attempts += 1;
        if (r.status === 'verified') existing.status = 'verified';
      } else {
        seen.set(key, { ...r, attempts: 1 });
      }
    }
    return Array.from(seen.values());
  }, [data]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.display_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.occupation && u.occupation.toLowerCase().includes(q))
    );
  }, [data, search]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groupedActivities.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.mosque_name.toLowerCase().includes(q) ||
        r.user_email.toLowerCase().includes(q) ||
        (r.reason_summary && r.reason_summary.toLowerCase().includes(q))
      );
    });
  }, [groupedActivities, search, statusFilter]);

  const filteredSupport = useMemo(() => {
    const list = data?.support_requests ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.subject.toLowerCase().includes(q) ||
        s.message.toLowerCase().includes(q) ||
        s.user_name.toLowerCase().includes(q) ||
        s.user_email.toLowerCase().includes(q)
    );
  }, [data, search]);

  const { shouldRender, isVisible } = useModalTransition(isOpen);

  if (!shouldRender) return null;

  const hasDetail =
    (tab === 'users' && selectedUser !== null) ||
    (tab === 'activity' && selectedActivity !== null) ||
    (tab === 'support' && selectedSupport !== null);

  const iconBtnClass = iconButtonClass(isLight);
  const boxClass = isLight
    ? 'bg-slate-50 border-slate-200 text-slate-900'
    : 'bg-[#090C0B] border-white/10 text-zinc-100';

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    });

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

  const totalMatching =
    tab === 'users'
      ? filteredUsers.length
      : tab === 'activity'
      ? filteredActivities.length
      : filteredSupport.length;
  const visibleUsers = filteredUsers.slice(0, visibleLimit);
  const visibleActivities = filteredActivities.slice(0, visibleLimit);
  const visibleSupport = filteredSupport.slice(0, visibleLimit);

  return (
    <div
      data-lenis-prevent
      className={`fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          hasDetail ? 'max-w-2xl' : 'max-w-lg'
        } rounded-2xl border p-3.5 sm:p-5 shadow-2xl space-y-4 ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center">
              <Crown className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight">
                {lang === 'ms' ? 'Pemantau Sistem Pemilik' : 'Owner System Inspector'}
              </h2>
              <p className="text-[11px] opacity-60">
                {lang === 'ms'
                  ? 'Statistik sistem tanpa simpanan foto'
                  : 'System stats, zero photo retention'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              title={lang === 'ms' ? 'Muat semula' : 'Refresh'}
              className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors ${iconBtnClass}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-500' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-colors ${iconBtnClass}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Smooth Dynamic Height Body */}
        <div
          className="transition-[height] duration-300 ease-out overflow-hidden"
          style={{ height: contentHeight !== undefined ? `${contentHeight}px` : 'auto' }}
        >
          <div ref={contentRef} className="space-y-3">
            {error && (
              <p
                className={`text-xs rounded-xl border px-3 py-2 ${
                  isLight
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                }`}
              >
                {error}
              </p>
            )}

            {data && (
              <>
                {/* Summary Tiles */}
                <div className="grid grid-cols-4 gap-2">
                  <div className={`rounded-xl border p-2.5 text-center ${boxClass}`}>
                    <p className="text-base font-extrabold text-emerald-500 tabular-nums">
                      {data.total_users}
                    </p>
                    <p className="text-[10px] opacity-65">
                      {lang === 'ms' ? 'Pengguna' : 'Users'}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-2.5 text-center ${boxClass}`}>
                    <p className="text-base font-extrabold tabular-nums">{data.total_records}</p>
                    <p className="text-[10px] opacity-65">
                      {lang === 'ms' ? 'Jumlah Rekod' : 'Total'}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-2.5 text-center ${boxClass}`}>
                    <p className="text-base font-extrabold text-emerald-400 tabular-nums">
                      {data.verified_records}
                    </p>
                    <p className="text-[10px] opacity-65">
                      {lang === 'ms' ? 'Subuh Sah' : 'Verified'}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-2.5 text-center ${boxClass}`}>
                    <p className="text-base font-extrabold text-amber-400 tabular-nums">
                      {data.pending_records + data.rejected_records}
                    </p>
                    <p className="text-[10px] opacity-65">
                      {lang === 'ms' ? 'Semakan / Gagal' : 'Review / Fail'}
                    </p>
                  </div>
                </div>

                {/* Tab Switcher */}
                <div
                  className={`grid grid-cols-3 p-1 rounded-xl border text-xs font-semibold ${
                    isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#090C0B] border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTab('users');
                      setSelectedActivity(null);
                      setSelectedSupport(null);
                    }}
                    className={`h-8 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                      tab === 'users'
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'bg-[#1A211F] text-emerald-400'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{lang === 'ms' ? 'Pengguna' : 'Users'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('activity');
                      setSelectedUser(null);
                      setSelectedSupport(null);
                    }}
                    className={`h-8 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                      tab === 'activity'
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'bg-[#1A211F] text-emerald-400'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    <span>{lang === 'ms' ? 'Aktiviti' : 'Activity'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('support');
                      setSelectedUser(null);
                      setSelectedActivity(null);
                    }}
                    className={`h-8 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
                      tab === 'support'
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'bg-[#1A211F] text-emerald-400'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'ms' ? 'Aduan' : 'Requests'}
                      {(data.support_requests?.filter((s) => s.status === 'open').length ?? 0) > 0
                        ? ` (${data.support_requests?.filter((s) => s.status === 'open').length})`
                        : ''}
                    </span>
                  </button>
                </div>

                {/* Search + Filter Bar (scales cleanly to 200+ users) */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        tab === 'users'
                          ? lang === 'ms'
                            ? 'Cari nama, emel atau pekerjaan...'
                            : 'Search name, email or role...'
                          : lang === 'ms'
                          ? 'Cari masjid atau emel...'
                          : 'Search mosque or email...'
                      }
                      className={`w-full h-8 rounded-lg border pl-8 pr-7 text-xs outline-none ${boxClass}`}
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] opacity-55 hover:opacity-100"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {tab === 'activity' && (
                    <div className="flex items-center gap-1 shrink-0">
                      {(
                        [
                          { id: 'all', ms: 'Semua', en: 'All' },
                          { id: 'verified', ms: 'Sah', en: 'OK' },
                          { id: 'pending_review', ms: 'Semakan', en: 'Review' },
                          { id: 'rejected', ms: 'Ditolak', en: 'Fail' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setStatusFilter(f.id)}
                          className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                            statusFilter === f.id
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                              : `${boxClass} opacity-70 hover:opacity-100`
                          }`}
                        >
                          {lang === 'ms' ? f.ms : f.en}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Dual-Pane List + Diagnostic Detail */}
                <div className={`grid gap-3 ${hasDetail ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                  <div
                    data-lenis-prevent
                    className="custom-scroll max-h-60 overflow-y-auto overscroll-contain space-y-1.5 pr-1 pb-4 [mask-image:linear-gradient(to_bottom,black_86%,transparent_100%)]"
                  >
                    {tab === 'support' ? (
                      visibleSupport.length === 0 ? (
                        <p className="text-xs opacity-60 text-center py-6">
                          {lang === 'ms' ? 'Tiada aduan atau soalan.' : 'No support requests yet.'}
                        </p>
                      ) : (
                        visibleSupport.map((s) => {
                          const active = selectedSupport?.id === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSelectedSupport(active ? null : s)}
                              className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                                active
                                  ? 'border-emerald-500/60 bg-emerald-500/10'
                                  : `${boxClass} hover:border-emerald-500/30`
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-bold truncate">{s.subject}</p>
                                <p className="text-[11px] opacity-60 truncate">
                                  {s.user_name} ({s.user_email})
                                </p>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                  s.status === 'resolved'
                                    ? 'bg-emerald-500/15 text-emerald-500'
                                    : 'bg-amber-500/15 text-amber-500'
                                }`}
                              >
                                {s.status === 'resolved'
                                  ? lang === 'ms'
                                    ? 'Selesai'
                                    : 'Resolved'
                                  : lang === 'ms'
                                  ? 'Dibuka'
                                  : 'Open'}
                              </span>
                            </button>
                          );
                        })
                      )
                    ) : tab === 'users' ? (
                      visibleUsers.length === 0 ? (
                        <p className="text-xs opacity-60 text-center py-6">
                          {lang === 'ms' ? 'Tiada pengguna ditemui.' : 'No matching users.'}
                        </p>
                      ) : (
                        visibleUsers.map((u) => {
                          const active = selectedUser?.id === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSelectedUser(active ? null : u)}
                              className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                                active
                                  ? 'border-emerald-500/60 bg-emerald-500/10'
                                  : `${boxClass} hover:border-emerald-500/30`
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-bold truncate">{u.display_name}</p>
                                <p className="text-[11px] opacity-60 truncate">{u.email}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-[11px] font-bold text-emerald-500 tabular-nums">
                                  {u.verified_records}/{u.total_records}
                                </span>
                                <p className="text-[10px] opacity-55 tabular-nums">
                                  {formatDate(u.created_at)}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )
                    ) : visibleActivities.length === 0 ? (
                      <p className="text-xs opacity-60 text-center py-6">
                        {lang === 'ms' ? 'Tiada rekod ditemui.' : 'No matching records.'}
                      </p>
                    ) : (
                      visibleActivities.map((r) => {
                        const active = selectedActivity?.id === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => setSelectedActivity(active ? null : r)}
                            className={`w-full text-left rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors ${
                              active
                                ? 'border-emerald-500/60 bg-emerald-500/10'
                                : `${boxClass} hover:border-emerald-500/30`
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-bold truncate">
                                {r.mosque_name}
                                {r.attempts > 1 ? ` (×${r.attempts})` : ''}
                              </p>
                              <p className="text-[11px] opacity-60 truncate">{r.user_email}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  r.status === 'verified'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : r.status === 'pending_review'
                                    ? 'bg-amber-500/15 text-amber-400'
                                    : 'bg-rose-500/15 text-rose-400'
                                }`}
                              >
                                {r.status}
                              </span>
                              <p className="text-[10px] opacity-55 mt-0.5 tabular-nums">
                                {formatDate(r.created_at)}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}

                    {totalMatching > visibleLimit && (
                      <button
                        type="button"
                        onClick={() => setVisibleLimit((v) => v + 20)}
                        className={`w-full h-8 rounded-lg border text-[11px] font-semibold transition-colors ${iconBtnClass}`}
                      >
                        {lang === 'ms'
                          ? `Muat lagi (${totalMatching - visibleLimit} baki)`
                          : `Load more (${totalMatching - visibleLimit} left)`}
                      </button>
                    )}
                  </div>

                  {/* Right Dual-Pane Detail Card */}
                  {hasDetail && (
                    <div
                      className={`rounded-xl border p-3.5 space-y-2.5 text-xs animate-fade-in ${boxClass}`}
                    >
                      <div className="flex items-center gap-1.5 pb-3 border-b border-current/10">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="font-bold text-emerald-500 leading-none">
                          {tab === 'activity'
                            ? lang === 'ms'
                              ? 'Diagnostik Pengesahan'
                              : 'Verification Diagnostics'
                            : tab === 'support'
                            ? lang === 'ms'
                              ? 'Butiran Permintaan'
                              : 'Request Details'
                            : lang === 'ms'
                            ? 'Butiran Pengguna'
                            : 'User Details'}
                        </span>
                      </div>

                      {tab === 'support' && selectedSupport && (
                        <div className="space-y-2.5 text-[11px]">
                          <div>
                            <span className="opacity-55 block">{lang === 'ms' ? 'Daripada' : 'From'}</span>
                            <span className="font-bold">
                              {selectedSupport.user_name} ({selectedSupport.user_email})
                            </span>
                          </div>
                          <div>
                            <span className="opacity-55 block">{lang === 'ms' ? 'Tajuk' : 'Subject'}</span>
                            <span className="font-bold text-xs">{selectedSupport.subject}</span>
                          </div>
                          <div>
                            <span className="opacity-55 block">{lang === 'ms' ? 'Mesej' : 'Message'}</span>
                            <p className="whitespace-pre-wrap leading-relaxed opacity-90">
                              {selectedSupport.message}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const next = await resolveOwnerSupportRequest(selectedSupport.id);
                              setSelectedSupport({ ...selectedSupport, status: next });
                              void load();
                            }}
                            className="w-full h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {selectedSupport.status === 'resolved'
                                ? lang === 'ms'
                                  ? 'Buka Semula'
                                  : 'Reopen'
                                : lang === 'ms'
                                ? 'Tandakan Selesai'
                                : 'Mark Resolved'}
                            </span>
                          </button>
                        </div>
                      )}

                      {tab === 'users' && selectedUser && (
                        <div className="space-y-2 text-[11px]">
                          <div>
                            <span className="opacity-55 block">{lang === 'ms' ? 'Nama' : 'Name'}</span>
                            <span className="font-bold text-xs">{selectedUser.display_name}</span>
                          </div>
                          <div>
                            <span className="opacity-55 block">{lang === 'ms' ? 'Emel' : 'Email'}</span>
                            <span className="font-medium break-all">{selectedUser.email}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="opacity-55 block">
                                {lang === 'ms' ? 'Pekerjaan' : 'Occupation'}
                              </span>
                              <span className="font-medium">
                                {selectedUser.occupation || (lang === 'ms' ? 'Tiada' : 'None')}
                              </span>
                            </div>
                            <div>
                              <span className="opacity-55 block">
                                {lang === 'ms' ? 'Daftar' : 'Joined'}
                              </span>
                              <span className="font-medium tabular-nums">
                                {formatDate(selectedUser.created_at)}
                              </span>
                            </div>
                          </div>
                          <div className="pt-2.5 border-t border-current/10 flex items-center justify-between leading-none">
                            <span className="opacity-65">
                              {lang === 'ms' ? 'Rekod Sah / Jumlah' : 'Verified / Total'}
                            </span>
                            <span className="font-bold text-emerald-500 tabular-nums">
                              {selectedUser.verified_records} / {selectedUser.total_records}
                            </span>
                          </div>
                        </div>
                      )}

                      {tab === 'activity' && selectedActivity && (
                        <div className="space-y-2.5 text-[11px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs truncate">
                              {selectedActivity.mosque_name}
                            </span>
                            <span className="text-[10px] opacity-60 tabular-nums shrink-0">
                              {formatDateTime(selectedActivity.created_at)}
                            </span>
                          </div>

                          <div
                            className={`rounded-lg border px-2.5 py-2 ${
                              selectedActivity.status === 'verified'
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                                : selectedActivity.status === 'pending_review'
                                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                            }`}
                          >
                            <span className="font-semibold">
                              {selectedActivity.reason_summary
                                ? attendanceReason(selectedActivity.reason_summary, lang)
                                : selectedActivity.status === 'verified'
                                ? lang === 'ms'
                                  ? 'Rekod Subuh sah'
                                  : 'Subuh record verified'
                                : lang === 'ms'
                                ? 'Memerlukan semakan lokasi atau waktu Subuh'
                                : 'Requires location or Subuh window review'}
                            </span>
                          </div>

                          {selectedActivity.checks && selectedActivity.checks.length > 0 && (
                            <div className="grid grid-cols-2 gap-1.5">
                              {selectedActivity.checks.map((chk) => {
                                const lbl = CHECK_LABELS[chk.check_name];
                                return (
                                  <div
                                    key={chk.check_name}
                                    className={`rounded-lg border px-2 py-1.5 flex items-center justify-between gap-1 ${
                                      isLight
                                        ? 'bg-white border-slate-200'
                                        : 'bg-[#111615] border-white/10'
                                    }`}
                                  >
                                    <span className="truncate opacity-75">
                                      {lbl ? lbl[lang] : chk.check_name}
                                    </span>
                                    <span
                                      className={`text-[10px] font-bold uppercase shrink-0 ${
                                        chk.result === 'pass'
                                          ? 'text-emerald-500'
                                          : chk.result === 'warn'
                                          ? 'text-amber-400'
                                          : 'text-rose-400'
                                      }`}
                                    >
                                      {chk.result}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
