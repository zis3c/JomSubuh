import { useState } from 'react';
import { Award, CheckCircle2, Download, Eye, Flame, ShieldCheck, Trash2 } from 'lucide-react';
import {
  deleteAccount,
  exportAccountData,
  fetchEvidenceImageBlobUrl,
  type AttendanceRecordItem,
  type SubuhSummary,
} from '@/services/apiClient';

import { statusLabel, attendanceReason } from '@/features/attendance/attendanceLabels';

interface SubuhHistorySectionProps {
  history: AttendanceRecordItem[];
  summary: SubuhSummary | null;
  lang: 'ms' | 'en';
  isLight: boolean;
  onAccountDeleted: () => void;
}

export default function SubuhHistorySection({
  history,
  summary,
  lang,
  isLight,
  onAccountDeleted,
}: SubuhHistorySectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});
  const [loadingImageId, setLoadingImageId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const handleLoadImage = async (recordId: string) => {
    if (imagePreviews[recordId]) return;
    setLoadingImageId(recordId);
    try {
      const url = await fetchEvidenceImageBlobUrl(recordId);
      if (url) {
        setImagePreviews((prev) => ({ ...prev, [recordId]: url }));
      }
    } finally {
      setLoadingImageId(null);
    }
  };
  const accent = isLight ? 'text-emerald-700' : 'text-emerald-400';

  const handleExport = async () => {
    setBusyAction(true);
    try {
      const payload = await exportAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jomsubuh-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDelete = async () => {
    setBusyAction(true);
    try {
      await deleteAccount();
      setConfirmDelete(false);
      onAccountDeleted();
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-6 sm:p-7 space-y-6 ${
        isLight
          ? 'bg-white border-emerald-200 shadow-sm'
          : 'bg-[#072118]/75 border-emerald-500/20'
      }`}
    >
      {/* Header + 3 Minimalist Metrics */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className={`text-[10px] font-black uppercase tracking-widest ${accent}`}>
            {lang === 'ms' ? 'REKOD & ISTIQAMAH PERIBADI' : 'PRIVATE CONSISTENCY'}
          </span>
          <h2 className="text-xl font-black tracking-tight mt-0.5">
            {lang === 'ms' ? 'Kehadiran Subuh Anda' : 'Your Subuh Attendance'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-black/25 border-emerald-500/20'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${accent}`} />
            <span className="font-black font-mono">{summary?.current_streak ?? 0}</span>
            <span className="opacity-70 text-[11px]">
              {lang === 'ms' ? 'Streak' : 'Streak'}
            </span>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-black/25 border-emerald-500/20'
            }`}
          >
            <Award className={`w-3.5 h-3.5 ${accent}`} />
            <span className="font-black font-mono">{summary?.longest_streak ?? 0}</span>
            <span className="opacity-70 text-[11px]">
              {lang === 'ms' ? 'Terbaik' : 'Best'}
            </span>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
              isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-black/25 border-emerald-500/20'
            }`}
          >
            <CheckCircle2 className={`w-3.5 h-3.5 ${accent}`} />
            <span className="font-black font-mono">{summary?.total_verified ?? 0}</span>
            <span className="opacity-70 text-[11px]">
              {lang === 'ms' ? 'Disahkan' : 'Verified'}
            </span>
          </div>
        </div>
      </div>

      {/* 14-Day Subuh Consistency Strip */}
      {summary && summary.last_14_days.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-70">
            <span>{lang === 'ms' ? '14 Hari Terakhir (MYT)' : 'Last 14 Days (MYT)'}</span>
            <span>{lang === 'ms' ? 'Hijau = Checks passed' : 'Green = Checks passed'}</span>
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
            {summary.last_14_days.map((day) => {
              const style =
                day.status === 'verified'
                  ? 'bg-emerald-500 text-emerald-950 border-emerald-400 font-black'
                  : day.status === 'pending_review'
                  ? isLight
                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-amber-500/25 text-amber-300 border-amber-500/40'
                  : day.status === 'rejected'
                  ? isLight
                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                  : isLight
                  ? 'bg-slate-100 text-slate-400 border-slate-200'
                  : 'bg-white/[0.03] text-emerald-100/40 border-emerald-500/10';
              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.status}`}
                  className={`h-8 rounded-lg border flex items-center justify-center text-[10px] font-mono transition-colors ${style}`}
                >
                  {day.day_label}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Attendance History List */}
      {history.length === 0 ? (
        <p className="text-xs opacity-65">
          {lang === 'ms'
            ? 'Belum ada rekod Subuh lagi. Tekan Rekod Subuh untuk mula.'
            : 'No Subuh records yet. Tap Record Subuh to log your first morning.'}
        </p>
      ) : (
        <div className="space-y-2">
          {history.slice(0, 8).map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  isLight
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-black/20 border-emerald-500/15'
                }`}
              >
                <button type="button"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  aria-expanded={isExpanded}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold truncate">{item.mosque_name}</p>
                    <p className="text-xs opacity-75">
                      {attendanceReason(item.reason_summary, lang)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        item.status === 'verified'
                          ? isLight
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-emerald-500/20 text-emerald-300'
                          : item.status === 'pending_review'
                          ? isLight
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-amber-500/20 text-amber-300'
                          : isLight
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {statusLabel(item.status, lang)}
                    </span>
                    <p className="text-[11px] opacity-65 mt-0.5 font-mono">
                      {new Date(item.server_received_at).toLocaleDateString(
                        lang === 'ms' ? 'ms-MY' : 'en-MY'
                      )}
                    </p>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-3.5 pt-2 border-t border-emerald-500/10 space-y-2 text-[11px]">
                    <div className={`flex items-center gap-1.5 font-bold ${accent}`}>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'ms' ? 'Semakan Pelayan' : 'Server Verification Checks'} (
                        {item.verification_version})
                      </span>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {item.checks.map((chk) => (
                        <div
                          key={chk.check_name}
                          className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between ${
                            isLight
                              ? 'bg-white border-emerald-100'
                              : 'bg-black/25 border-emerald-500/10'
                          }`}
                        >
                          <span className="font-mono text-[10px] opacity-80">{chk.check_name}</span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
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
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-[10px] font-mono opacity-55 truncate">
                        SHA-256: {item.server_sha256}
                      </p>
                      {!imagePreviews[item.id] && (
                        <button type="button"
                          onClick={() => void handleLoadImage(item.id)}
                          disabled={loadingImageId === item.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/25 hover:bg-emerald-500/10 text-emerald-400 font-semibold shrink-0"
                        >
                          <Eye className="w-3 h-3" />
                          <span>
                            {loadingImageId === item.id
                              ? '...'
                              : lang === 'ms'
                              ? 'Lihat Foto'
                              : 'View Photo'}
                          </span>
                        </button>
                      )}
                    </div>
                    {imagePreviews[item.id] && (
                      <img
                        src={imagePreviews[item.id]}
                        alt="Subuh attendance evidence"
                        className="mt-2 max-h-48 w-full object-cover rounded-xl border border-emerald-500/20"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Privacy Controls (FR-01) */}
      <div className="pt-3 border-t border-emerald-500/15 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <button type="button"
          onClick={() => void handleExport()}
          disabled={busyAction}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-emerald-500/20 px-3 py-2 font-semibold transition-colors hover:bg-emerald-500/10 disabled:opacity-60"
        >
          <Download className={`w-3.5 h-3.5 ${accent}`} />
          <span>{lang === 'ms' ? 'Eksport Data Saya (JSON)' : 'Export My Data (JSON)'}</span>
        </button>

        {!confirmDelete ? (
          <button type="button"
            onClick={() => setConfirmDelete(true)}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition-colors hover:bg-rose-500/10 ${
              isLight ? 'text-rose-700' : 'text-rose-400'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{lang === 'ms' ? 'Padam Akaun' : 'Delete Account'}</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className={`font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
              {lang === 'ms' ? 'Pasti padam semua rekod?' : 'Delete all records permanently?'}
            </span>
            <button type="button"
              onClick={() => void handleDelete()}
              disabled={busyAction}
              className="min-h-11 rounded-lg bg-rose-500 px-3 py-2 font-bold text-white disabled:opacity-60"
            >
              {lang === 'ms' ? 'Ya, Padam' : 'Yes, Delete'}
            </button>
            <button type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-11 rounded-lg border border-emerald-500/20 px-3 py-2"
            >
              {lang === 'ms' ? 'Batal' : 'Cancel'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
