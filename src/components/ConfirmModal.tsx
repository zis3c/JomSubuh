import { X } from 'lucide-react';
import { useModalTransition } from '@/utils/useModalTransition';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  tone?: 'emerald' | 'amber' | 'rose';
  busy?: boolean;
  isLight: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  tone,
  busy = false,
  isLight,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { shouldRender, isVisible } = useModalTransition(isOpen);

  if (!shouldRender) return null;

  const resolvedTone = tone ?? (danger ? 'rose' : 'emerald');
  const confirmToneClass =
    resolvedTone === 'rose'
      ? 'bg-rose-500 hover:bg-rose-400 text-white'
      : resolvedTone === 'amber'
      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
      : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950';

  return (
    <div
      onClick={() => {
        if (!busy) onCancel();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm transition-opacity duration-200 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl space-y-4 transition-all duration-200 ease-out ${
          isVisible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        } ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-[#111615] border-white/15 text-zinc-100'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-bold tracking-tight">{title}</h3>
          <button type="button"
            onClick={onCancel}
            aria-label="Close"
            className={`p-1 rounded-lg ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
          {message}
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button"
            onClick={onCancel}
            disabled={busy}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center justify-center ${
              isLight
                ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                : 'border-white/10 hover:bg-white/[0.06] text-zinc-300'
            }`}
          >
            {cancelLabel}
          </button>
          <button type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`h-9 px-4 rounded-lg text-xs font-bold transition-colors disabled:opacity-60 inline-flex items-center justify-center ${confirmToneClass}`}
          >
            {busy ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
