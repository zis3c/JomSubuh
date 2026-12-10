export const cardClass = (isLight: boolean) =>
  isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#111615] border-white/10';

export const mutedTextClass = (isLight: boolean) =>
  isLight ? 'text-slate-500' : 'text-zinc-400';

export const iconButtonClass = (isLight: boolean) =>
  isLight
    ? 'border-slate-200 hover:bg-slate-100 text-slate-600'
    : 'border-white/10 hover:bg-white/[0.06] text-zinc-300';
