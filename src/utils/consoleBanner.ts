const LOGO = [
  '   ██ ███████',
  '   ██ ██     ',
  '   ██ ███████',
  '██ ██      ██',
  ' ████ ███████',
].join('\n');

export function logConsoleBanner(): void {
  if (typeof console === 'undefined' || typeof window === 'undefined') return;
  const w = window as Window & { __jomsubuhBannerLogged?: boolean };
  if (w.__jomsubuhBannerLogged) return;
  w.__jomsubuhBannerLogged = true;

  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

  console.log(
    `%c${LOGO}\n%cJomSubuh\n%cAplikasi kehadiran Subuh berjemaah yang ringkas, jujur, dan peribadi.\n%cversion: ${version}`,
    'color:#10b981;font-family:ui-monospace,Menlo,monospace;font-size:11px;line-height:1.15',
    'font-size:14px;font-weight:800;color:#10b981',
    'color:#94a3b8;font-size:12px',
    'color:#64748b;font-size:11px;font-family:ui-monospace,monospace'
  );
}
