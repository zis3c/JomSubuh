import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  badge?: string;
  sublabel?: string;
}

interface CustomDropdownProps {
  label: string;
  value: string;
  options: DropdownOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  isLight: boolean;
}

export default function CustomDropdown({
  label,
  value,
  options,
  placeholder = 'Select...',
  onChange,
  isLight,
}: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const toggleOpen = () => {
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      // Flip upward automatically if there's less than 240px below
      setOpenUpward(spaceBelow < 240 && rect.top > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={containerRef} className="relative">
      <span
        className={`block text-[11px] font-semibold mb-1.5 ${
          isLight ? 'text-slate-600' : 'text-zinc-400'
        }`}
      >
        {label}
      </span>

      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-all ${
          open
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : isLight
            ? 'border-slate-200 hover:border-slate-300'
            : 'border-white/10 hover:border-white/20'
        } ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#090C0B] text-zinc-100'}`}
      >
        <div className="min-w-0 flex items-center gap-2">
          {selected?.badge && (
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                isLight
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {selected.badge}
            </span>
          )}
          <span className="font-medium truncate">
            {selected ? selected.label : placeholder}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
            isLight ? 'text-slate-400' : 'text-zinc-400'
          } ${open ? 'rotate-180 text-emerald-400' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`custom-scroll absolute left-0 right-0 z-50 rounded-xl border shadow-2xl max-h-52 overflow-y-auto p-1.5 space-y-0.5 backdrop-blur-xl animate-fade-in ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-[#141A18] border-white/15 text-zinc-100'
          }`}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-[11px] opacity-60">{placeholder}</div>
          ) : (
            options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                    isSelected
                      ? isLight
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'bg-emerald-500/15 text-emerald-300 font-semibold'
                      : isLight
                      ? 'hover:bg-slate-100'
                      : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2">
                    {opt.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                          isLight
                            ? 'bg-slate-100 text-slate-700'
                            : 'bg-white/[0.06] text-emerald-400'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate">{opt.label}</p>
                      {opt.sublabel && (
                        <p className="text-[10px] opacity-55 truncate">{opt.sublabel}</p>
                      )}
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
