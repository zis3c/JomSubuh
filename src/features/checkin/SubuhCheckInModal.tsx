import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Clock, Loader2, RefreshCw, ShieldCheck, X, XCircle } from 'lucide-react';
import { useModalTransition } from '@/utils/useModalTransition';
import type { NearbyMosque, UserCoordinates } from '@/services/mosqueFinder';
import { getCurrentLocation } from '@/services/mosqueFinder';
import type { SubuhWindowInfo } from '@/services/jakimApi';
import { statusLabel, attendanceReason } from '@/features/attendance/attendanceLabels';
import { isBlankImageData } from '@/utils/imageQuality';
import {
  saveMosqueAndCreateSession,
  submitSubuhEvidence,
  type AttendanceRecordItem,
  type AuthUser,
} from '@/services/apiClient';

interface SubuhCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMosque: NearbyMosque | null;
  subuhWindow: SubuhWindowInfo | null;
  initialCoords?: UserCoordinates | null;
  user: AuthUser | null;
  onRecordCreated?: (record: AttendanceRecordItem) => void;
  lang: 'ms' | 'en';
  isLight: boolean;
}

async function computeSha256Hex(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function SubuhCheckInModal({
  isOpen,
  onClose,
  selectedMosque,
  subuhWindow,
  initialCoords = null,
  user,
  onRecordCreated,
  lang,
  isLight,
}: SubuhCheckInModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [sha256, setSha256] = useState<string | null>(null);
  const [coords, setCoords] = useState<UserCoordinates | null>(initialCoords);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverRecord, setServerRecord] = useState<AttendanceRecordItem | null>(null);
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const [liveNowSec, setLiveNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [bodyHeight, setBodyHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!isOpen || !bodyRef.current) return;
    const el = bodyRef.current;
    const update = () => setBodyHeight(el.scrollHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, capturedUrl, cameraError, captureError, submitError, serverRecord, previewSubmitted]);

  useEffect(() => {
    if (!isOpen) return;
    setLiveNowSec(Math.floor(Date.now() / 1000));
    const timer = window.setInterval(() => setLiveNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }
  };

  const startCameraAndGps = async () => {
    setCameraError(null);
    setCameraReady(false);
    setCaptureError(null);
    setCapturedUrl(null);
    setCapturedBlob(null);
    setSha256(null);
    setSubmitError(null);
    setServerRecord(null);
    setPreviewSubmitted(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        lang === 'ms'
          ? 'Pelayar anda tidak menyokong kamera terus dalam aplikasi.'
          : 'Your browser does not support in-app camera capture.'
      );
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          void video.play().catch(() => undefined);
        }
      } catch {
        setCameraError(
          lang === 'ms'
            ? 'Akses kamera diperlukan untuk tangkapan terus (tiada muat naik galeri).'
            : 'Camera access is required for live capture (gallery uploads disabled).'
        );
      }
    }

    if (initialCoords) {
      setCoords(initialCoords);
    }
    try {
      const loc = await getCurrentLocation();
      setCoords(loc);
    } catch {
      // Keep the last known coordinates; the submit path validates location again.
    }
  };

  useEffect(() => {
    if (isOpen) {
      void startCameraAndGps();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const { shouldRender, isVisible } = useModalTransition(isOpen);

  if (!shouldRender) return null;

  const accent = isLight ? 'text-emerald-700' : 'text-emerald-400';

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (!cameraReady || video.readyState < 2 || video.videoWidth === 0) {
      setCaptureError(
        lang === 'ms'
          ? 'Kamera belum sedia. Tunggu sebentar dan cuba lagi.'
          : 'Camera is not ready yet. Wait a moment and try again.'
      );
      return;
    }

    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    const captureScale = Math.min(1, 1280 / Math.max(sourceWidth, sourceHeight));
    canvas.width = Math.round(sourceWidth * captureScale);
    canvas.height = Math.round(sourceHeight * captureScale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const sample = document.createElement('canvas');
    sample.width = 32;
    sample.height = 32;
    const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
    sampleCtx?.drawImage(video, 0, 0, 32, 32);
    if (
      sampleCtx &&
      isBlankImageData(sampleCtx.getImageData(0, 0, 32, 32).data)
    ) {
      setCaptureError(
        lang === 'ms'
          ? 'Gambar kosong atau tiada butiran jelas. Cuba ambil semula.'
          : 'The photo is blank or has no clear detail. Please retake it.'
      );
      return;
    }
    setCaptureError(null);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedUrl(url);
        stopCamera();
        const digest = await computeSha256Hex(blob);
        setSha256(digest);
      },
      'image/jpeg',
      0.82
    );
  };

  const handleSubmit = async () => {
    if (!capturedBlob) return;
    setSubmitError(null);

    if (!user) {
      setPreviewSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      const targetMosque = selectedMosque ?? {
        name: lang === 'ms' ? 'Surau / Masjid Semasa' : 'Current Mosque',
        type: 'masjid' as const,
        latitude: coords?.latitude ?? 3.1419,
        longitude: coords?.longitude ?? 101.6917,
      };

      const { session_id, nonce } = await saveMosqueAndCreateSession({
        name: targetMosque.name,
        mosque_type: targetMosque.type,
        latitude: targetMosque.latitude,
        longitude: targetMosque.longitude,
      });

      const record = await submitSubuhEvidence({
        session_id,
        nonce,
        imageBlob: capturedBlob,
        clientSha256: sha256 ?? undefined,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
        locationAccuracyM: coords?.accuracyMeters,
        subuhTs: subuhWindow?.subuhTimestamp,
        syurukTs: subuhWindow?.syurukTimestamp,
      });

      setServerRecord(record);
      onRecordCreated?.(record);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.toLowerCase().includes('failed to fetch') || raw.toLowerCase().includes('network')) {
        setSubmitError(
          lang === 'ms'
            ? 'Pelayan rekod tidak dapat dihubungi buat masa ini.'
            : 'Attendance server is currently unreachable.'
        );
      } else if (raw.includes('BLANK_IMAGE')) {
        setSubmitError(
          lang === 'ms'
            ? 'Gambar kosong atau tiada butiran jelas. Ambil semula foto masjid.'
            : 'The photo is blank or has no clear detail. Retake the mosque photo.'
        );
      } else {
        setSubmitError(raw || (lang === 'ms' ? 'Gagal menghantar bukti.' : 'Submission failed.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ms' ? 'Tangkapan bukti Subuh' : 'Subuh evidence capture'}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-2xl border p-4 sm:p-5 shadow-2xl transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        <div
          className={`flex items-center justify-between pb-2.5 border-b ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}
        >
          <div>
            <span className={`text-[10px] font-bold uppercase tracking-widest ${accent}`}>
              {lang === 'ms' ? 'Tangkapan Bukti Subuh' : 'Subuh Evidence Capture'}
            </span>
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight">
              {selectedMosque?.name ?? (lang === 'ms' ? 'Masjid / Surau Pilihan' : 'Selected Mosque')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isLight
                ? 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                : 'border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="transition-[height] duration-300 ease-out overflow-hidden"
          style={{ height: bodyHeight !== undefined ? `${bodyHeight}px` : 'auto' }}
        >
          <div ref={bodyRef} className="pt-3 space-y-2.5">
          <div className="relative h-40 sm:h-44 w-full overflow-hidden rounded-xl border border-white/10 bg-black/70 flex items-center justify-center">
            {capturedUrl ? (
              <>
                <img src={capturedUrl} alt="Captured mosque evidence" className="h-full w-full object-cover" />
                {submitting && (
                  <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                    <span className="text-[11px] font-semibold tracking-tight">
                      {lang === 'ms' ? 'Menyemak lokasi & bukti...' : 'Checking location & evidence...'}
                    </span>
                  </div>
                )}
              </>
            ) : cameraError ? (
              <div className="p-5 text-center space-y-2">
                <Camera className={`w-8 h-8 mx-auto ${isLight ? 'text-emerald-600/60' : 'text-emerald-400/60'}`} />
                <p className="text-xs opacity-80">{cameraError}</p>
              </div>
            ) : (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
                onLoadedMetadata={(event) => setCameraReady(event.currentTarget.videoWidth > 0)}
                onCanPlay={() => setCameraReady(true)}
              />
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <p className="text-[11px] opacity-70 leading-relaxed">
            {lang === 'ms'
              ? 'Rakam bahagian luar/persekitaran surau atau masjid. Elakkan merakam wajah jemaah demi privasi.'
              : 'Frame the mosque exterior or surroundings. Avoid capturing worshippers’ faces for privacy.'}
          </p>

          <div
            className={`rounded-xl border px-3 py-2 text-[11px] leading-normal space-y-1 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#090C0B] border-white/10'
            }`}
          >
            {(() => {
              const liveTimeStr = new Date(liveNowSec * 1000)
                .toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
                .toLowerCase();
              const inWindow =
                subuhWindow !== null &&
                liveNowSec >= subuhWindow.subuhTimestamp &&
                liveNowSec <= subuhWindow.checkInCloseTimestamp;
              const remainingSec = inWindow && subuhWindow
                ? Math.max(0, subuhWindow.checkInCloseTimestamp - liveNowSec)
                : null;
              const remainingMmSs =
                remainingSec !== null
                  ? `${String(Math.floor(remainingSec / 60)).padStart(2, '0')}:${String(
                      remainingSec % 60
                    ).padStart(2, '0')}`
                  : null;
              const urgent = remainingSec !== null && remainingSec <= 120;

              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="opacity-75">
                      {lang === 'ms' ? 'Masa Sekarang' : 'Current Time'}
                    </span>
                    <span className="font-bold tabular-nums">{liveTimeStr}</span>
                  </div>
                  {remainingMmSs && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="opacity-75">
                        {lang === 'ms' ? 'Baki Tempoh' : 'Time Remaining'}
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          urgent
                            ? isLight
                              ? 'text-amber-700'
                              : 'text-amber-400'
                            : isLight
                            ? 'text-emerald-700'
                            : 'text-emerald-400'
                        }`}
                      >
                        {remainingMmSs}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 opacity-80">
                    <span>{lang === 'ms' ? 'Tempoh Rekod Subuh' : 'Subuh Record Window'}</span>
                    <span className="font-semibold tabular-nums">
                      {subuhWindow
                        ? lang === 'ms'
                          ? `${subuhWindow.subuhTime} - ${subuhWindow.checkInCloseTime} (15 minit)`
                          : `${subuhWindow.subuhTime} - ${subuhWindow.checkInCloseTime} (15 mins)`
                        : '--:--'}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>

          {captureError && (
            <p
              className={`text-xs rounded-xl border px-3 py-2 ${
                isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-amber-500/20 bg-amber-500/10 text-amber-300'
              }`}
            >
              {captureError}
            </p>
          )}

          {submitError && (
            <p
              className={`text-xs rounded-xl border px-3 py-2 ${
                isLight
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-amber-500/20 bg-amber-500/10 text-amber-300'
              }`}
            >
              {submitError}
            </p>
          )}

          {serverRecord ? (
            (() => {
              const isVerified = serverRecord.status === 'verified';
              const isPending = serverRecord.status === 'pending_review';
              const tone = isVerified
                ? {
                    card: isLight
                      ? 'border-emerald-200 bg-emerald-50/90'
                      : 'border-emerald-500/35 bg-emerald-500/10',
                    badge: isLight
                      ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/25'
                      : 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30',
                    titleColor: isLight ? 'text-emerald-950' : 'text-emerald-200',
                    subColor: isLight ? 'text-emerald-800/85' : 'text-emerald-300/80',
                    title: lang === 'ms' ? 'Subuh Disahkan' : 'Subuh Verified',
                    detail:
                      lang === 'ms'
                        ? 'Rekod dan streak anda telah dikemas kini.'
                        : 'Your attendance record and streak are updated.',
                  }
                : isPending
                ? {
                    card: isLight
                      ? 'border-amber-200 bg-amber-50/90'
                      : 'border-amber-500/35 bg-amber-500/10',
                    badge: isLight
                      ? 'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/25'
                      : 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
                    titleColor: isLight ? 'text-amber-950' : 'text-amber-200',
                    subColor: isLight ? 'text-amber-800/90' : 'text-amber-300/85',
                    title: lang === 'ms' ? 'Menunggu Semakan' : 'Pending Review',
                    detail:
                      attendanceReason(serverRecord.reason_summary, lang) ||
                      (lang === 'ms'
                        ? 'Bukti diterima untuk semakan pengesahan.'
                        : 'Evidence received for verification review.'),
                  }
                : {
                    card: isLight
                      ? 'border-rose-200 bg-rose-50/90'
                      : 'border-rose-500/35 bg-rose-500/10',
                    badge: isLight
                      ? 'bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/25'
                      : 'bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/30',
                    titleColor: isLight ? 'text-rose-950' : 'text-rose-200',
                    subColor: isLight ? 'text-rose-800/90' : 'text-rose-300/85',
                    title: lang === 'ms' ? 'Rekod Tidak Sah' : 'Check-In Rejected',
                    detail:
                      attendanceReason(serverRecord.reason_summary, lang) ||
                      statusLabel(serverRecord.status, lang),
                  };

              return (
                <div
                  role="status"
                  className={`rounded-2xl border px-3.5 py-3 shadow-sm flex items-center gap-3 animate-fade-in ${tone.card}`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tone.badge}`}
                  >
                    {isVerified ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isPending ? (
                      <Clock className="w-5 h-5" />
                    ) : (
                      <XCircle className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className={`text-xs sm:text-sm font-extrabold tracking-tight leading-snug ${tone.titleColor}`}>
                      {tone.title}
                    </p>
                    <p className={`text-[11px] leading-snug font-medium ${tone.subColor}`}>
                      {tone.detail}
                    </p>
                  </div>
                </div>
              );
            })()
          ) : previewSubmitted ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-start gap-2.5 text-xs">
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${accent}`} />
              <div>
                <p className={`font-bold ${isLight ? 'text-emerald-800' : 'text-emerald-300'}`}>
                  {lang === 'ms'
                    ? 'Mod Pratonton: Log Masuk Google untuk simpan rekod'
                    : 'Preview Mode: Sign in with Google to save records'}
                </p>
                <p className="opacity-75 text-[11px] mt-0.5">
                  {lang === 'ms'
                    ? 'Selepas log masuk dengan akaun Google anda, bukti akan disahkan dan disimpan secara peribadi.'
                    : 'Once signed in with your Google account, your attendance evidence is verified and stored privately.'}
                </p>
              </div>
            </div>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            {!capturedUrl ? (
              <button type="button"
                key="capture"
                onClick={handleCapture}
                disabled={Boolean(cameraError) || !cameraReady}
                className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>
                  {!cameraReady
                    ? lang === 'ms'
                      ? 'Menyediakan kamera...'
                      : 'Preparing camera...'
                    : lang === 'ms'
                    ? 'Tangkap Bukti Subuh'
                    : 'Capture Subuh Photo'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void startCameraAndGps()}
                  disabled={submitting}
                  title={lang === 'ms' ? 'Ambil semula' : 'Retake'}
                  aria-label={lang === 'ms' ? 'Ambil semula' : 'Retake'}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                      : 'border-white/15 hover:bg-white/[0.06] text-zinc-200'
                  }`}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  key="submit"
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={submitting || Boolean(serverRecord) || previewSubmitted}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 text-xs font-bold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-70"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? lang === 'ms'
                        ? 'Mengesahkan...'
                        : 'Verifying...'
                      : serverRecord
                      ? lang === 'ms'
                        ? 'Disimpan'
                        : 'Saved'
                      : lang === 'ms'
                      ? 'Sahkan Bukti'
                      : 'Submit Evidence'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
