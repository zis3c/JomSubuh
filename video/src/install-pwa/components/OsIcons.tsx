import React from 'react';

export const SignalIcon: React.FC = () => (
  <svg width="16" height="11" viewBox="0 0 16 11" fill="currentColor">
    <rect x="0" y="7" width="2.6" height="4" rx="0.8" />
    <rect x="4.2" y="5" width="2.6" height="6" rx="0.8" />
    <rect x="8.4" y="2.5" width="2.6" height="8.5" rx="0.8" />
    <rect x="12.6" y="0" width="2.6" height="11" rx="0.8" />
  </svg>
);

export const WifiIcon: React.FC = () => (
  <svg width="15" height="11" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
    <path d="M2 6.5C7.5 1.5 16.5 1.5 22 6.5" />
    <path d="M5.8 10.5C9.3 7.2 14.7 7.2 18.2 10.5" />
    <path d="M9.6 14.4C11 13.1 13 13.1 14.4 14.4" />
  </svg>
);

export const BatteryIcon: React.FC = () => (
  <svg width="24" height="12" viewBox="0 0 26 13" fill="none">
    <rect x="0.8" y="1.2" width="21" height="10.6" rx="3" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.3" />
    <rect x="2.6" y="3" width="16" height="7" rx="1.6" fill="currentColor" />
    <path d="M23.5 4.5V8.5C24.4 8.1 24.8 7.4 24.8 6.5C24.8 5.6 24.4 4.9 23.5 4.5Z" fill="currentColor" fillOpacity="0.6" />
  </svg>
);

export const LockIcon: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const MoreVertIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="5.5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="18.5" r="1.8" />
  </svg>
);

export const InstallPhoneIcon: React.FC<{ color?: string }> = ({ color = 'currentColor' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M12 8v6" />
    <path d="m9.5 11.5 2.5 2.5 2.5-2.5" />
  </svg>
);

export const ShareIosIcon: React.FC<{ color?: string }> = ({ color = 'currentColor' }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12" />
    <path d="m8 7 4-4 4 4" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

export const PlusSquareIcon: React.FC<{ color?: string }> = ({ color = 'currentColor' }) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="4.5" />
    <path d="M12 8v8" />
    <path d="M8 12h8" />
  </svg>
);

export const ReloadIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </svg>
);

export const ChevronIcon: React.FC<{ dir: 'left' | 'right'; opacity?: number }> = ({ dir, opacity = 1 }) => (
  <svg
    width="19"
    height="19"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ opacity, transform: dir === 'right' ? 'rotate(180deg)' : undefined }}
  >
    <path d="m15 18-6-6 6-6" />
  </svg>
);

export const BookIcon: React.FC = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z" />
    <path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" />
  </svg>
);

export const TabsIcon: React.FC = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="7" width="12" height="12" rx="2.5" />
    <path d="M8 4h10a2 2 0 0 1 2 2v10" />
  </svg>
);

export const GoogleGIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
    />
  </svg>
);
