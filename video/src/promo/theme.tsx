import React from 'react';

export const FONT_FAMILY =
  "'Segoe UI Variable Display', 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";

// Custom minimalist instrumental: 120 BPM = 0.50s/beat = 15 frames @ 30fps
export const FPS = 30;
export const BEAT = 15;
export const BAR = BEAT * 4; // 60 frames = 2.00s

export const COLORS = {
  bgDark: '#090C0B',
  bgPitch: '#040706',
  surfaceDark: '#111615',
  borderDark: 'rgba(255, 255, 255, 0.14)',
  textLight: '#F4F4F5',
  mutedDark: '#A1A1AA',

  bgLight: '#FFFFFF',
  bgLightSoft: '#F8FAFC',
  borderLight: '#E2E8F0',
  textDark: '#0F172A',
  mutedLight: '#64748B',

  emerald: '#10B981',
  emeraldBright: '#34D399',
  emeraldDeep: '#059669',
  emeraldInk: '#04150F',
  amber: '#F59E0B',
} as const;

export const JomSubuhLogo: React.FC<{ size?: number; idSuffix?: string }> = ({
  size = 96,
  idSuffix = 'main',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 512 512"
    fill="none"
    style={{ display: 'block', flexShrink: 0 }}
  >
    <rect width="512" height="512" rx="116" fill={COLORS.emerald} />
    <mask id={`js-crescent-${idSuffix}`}>
      <rect width="512" height="512" fill="#fff" />
      <circle cx="324" cy="212" r="122" fill="#000" />
    </mask>
    <circle
      cx="252"
      cy="262"
      r="142"
      fill={COLORS.emeraldInk}
      mask={`url(#js-crescent-${idSuffix})`}
    />
  </svg>
);
