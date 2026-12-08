import { loadFont as loadJakarta } from '@remotion/google-fonts/PlusJakartaSans';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';

export const jakarta = loadJakarta('normal', {
  weights: ['600', '700', '800'],
  subsets: ['latin'],
}).fontFamily;

export const inter = loadInter('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
}).fontFamily;

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const BRAND = {
  emerald: '#10B981',
  emeraldBright: '#34D399',
  emeraldDeep: '#059669',
  emeraldInk: '#04150F',
} as const;

const NEUTRAL = {
  text: '#F4F4F5',
  muted: '#A1A1AA',
} as const;

export const C = {
  bg: '#070b0a',
  panel: '#0c1210',
  border: 'rgba(255,255,255,0.10)',
  text: NEUTRAL.text,
  muted: NEUTRAL.muted,
  emerald: BRAND.emerald,
  mint: BRAND.emeraldBright,
  iosBlue: '#0a84ff',
} as const;

export const PROMO_FONT_FAMILY =
  "'Segoe UI Variable Display', 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";

// Custom minimalist instrumental: 120 BPM = 0.50s/beat = 15 frames @ 30fps.
export const BEAT = 15;
export const BAR = BEAT * 4;

export const COLORS = {
  bgDark: '#090C0B',
  bgPitch: '#040706',
  surfaceDark: '#111615',
  borderDark: 'rgba(255, 255, 255, 0.14)',
  textLight: NEUTRAL.text,
  mutedDark: NEUTRAL.muted,

  bgLight: '#FFFFFF',
  bgLightSoft: '#F8FAFC',
  borderLight: '#E2E8F0',
  textDark: '#0F172A',
  mutedLight: '#64748B',

  emerald: BRAND.emerald,
  emeraldBright: BRAND.emeraldBright,
  emeraldDeep: BRAND.emeraldDeep,
  emeraldInk: BRAND.emeraldInk,
  amber: '#F59E0B',
} as const;
