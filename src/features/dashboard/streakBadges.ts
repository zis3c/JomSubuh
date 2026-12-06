export interface StreakBadgeTier {
  level: number;
  minDays: number;
  nameMs: string;
  nameEn: string;
  colorClass: string;
  bgClass: string;
  lightColorClass: string;
  lightBgClass: string;
}

export const BADGE_GLOW_CLASS = 'shadow-[0_0_18px_-6px_currentColor]';

export const STREAK_BADGES: StreakBadgeTier[] = [
  {
    level: 1,
    minDays: 1,
    nameMs: 'Langkah Pertama',
    nameEn: 'First Dawn',
    colorClass: 'text-emerald-300',
    bgClass: 'bg-emerald-500/15 border-emerald-400/40',
    lightColorClass: 'text-emerald-700',
    lightBgClass: 'bg-emerald-50 border-emerald-200',
  },
  {
    level: 2,
    minDays: 2,
    nameMs: 'Fajar Awal',
    nameEn: 'First Light',
    colorClass: 'text-green-300',
    bgClass: 'bg-green-500/15 border-green-400/40',
    lightColorClass: 'text-green-700',
    lightBgClass: 'bg-green-50 border-green-200',
  },
  {
    level: 3,
    minDays: 3,
    nameMs: 'Fajar Muda',
    nameEn: 'Early Riser',
    colorClass: 'text-teal-300',
    bgClass: 'bg-teal-500/15 border-teal-400/40',
    lightColorClass: 'text-teal-700',
    lightBgClass: 'bg-teal-50 border-teal-200',
  },
  {
    level: 4,
    minDays: 5,
    nameMs: 'Subuh Konsisten',
    nameEn: 'Consistent Dawn',
    colorClass: 'text-cyan-300',
    bgClass: 'bg-cyan-500/15 border-cyan-400/40',
    lightColorClass: 'text-cyan-700',
    lightBgClass: 'bg-cyan-50 border-cyan-200',
  },
  {
    level: 5,
    minDays: 7,
    nameMs: 'Penjaga Subuh',
    nameEn: 'Dawn Keeper',
    colorClass: 'text-sky-300',
    bgClass: 'bg-sky-500/15 border-sky-400/40',
    lightColorClass: 'text-sky-700',
    lightBgClass: 'bg-sky-50 border-sky-200',
  },
  {
    level: 6,
    minDays: 10,
    nameMs: 'Fajar Sepuluh',
    nameEn: 'Ten Dawns',
    colorClass: 'text-blue-300',
    bgClass: 'bg-blue-500/15 border-blue-400/40',
    lightColorClass: 'text-blue-700',
    lightBgClass: 'bg-blue-50 border-blue-200',
  },
  {
    level: 7,
    minDays: 14,
    nameMs: 'Istiqamah Fajar',
    nameEn: 'Steady Light',
    colorClass: 'text-indigo-300',
    bgClass: 'bg-indigo-500/15 border-indigo-400/40',
    lightColorClass: 'text-indigo-700',
    lightBgClass: 'bg-indigo-50 border-indigo-200',
  },
  {
    level: 8,
    minDays: 21,
    nameMs: 'Pembina Tabiat',
    nameEn: 'Habit Builder',
    colorClass: 'text-violet-300',
    bgClass: 'bg-violet-500/15 border-violet-400/40',
    lightColorClass: 'text-violet-700',
    lightBgClass: 'bg-violet-50 border-violet-200',
  },
  {
    level: 9,
    minDays: 30,
    nameMs: 'Bintang Subuh',
    nameEn: 'Dawn Star',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-500/15 border-amber-400/40',
    lightColorClass: 'text-amber-700',
    lightBgClass: 'bg-amber-50 border-amber-200',
  },
  {
    level: 10,
    minDays: 40,
    nameMs: 'Takbir 40 Hari',
    nameEn: '40-Day Takbir',
    colorClass: 'text-lime-300',
    bgClass: 'bg-lime-500/15 border-lime-400/40',
    lightColorClass: 'text-lime-700',
    lightBgClass: 'bg-lime-50 border-lime-200',
  },
  {
    level: 11,
    minDays: 50,
    nameMs: 'Setia Subuh',
    nameEn: 'Dawn Devotion',
    colorClass: 'text-orange-300',
    bgClass: 'bg-orange-500/15 border-orange-400/40',
    lightColorClass: 'text-orange-700',
    lightBgClass: 'bg-orange-50 border-orange-200',
  },
  {
    level: 12,
    minDays: 60,
    nameMs: 'Pejuang Fajar',
    nameEn: 'Fajr Champion',
    colorClass: 'text-rose-300',
    bgClass: 'bg-rose-500/15 border-rose-400/40',
    lightColorClass: 'text-rose-700',
    lightBgClass: 'bg-rose-50 border-rose-200',
  },
  {
    level: 13,
    minDays: 75,
    nameMs: 'Cahaya Tetap',
    nameEn: 'Steady Radiance',
    colorClass: 'text-fuchsia-300',
    bgClass: 'bg-fuchsia-500/15 border-fuchsia-400/40',
    lightColorClass: 'text-fuchsia-700',
    lightBgClass: 'bg-fuchsia-50 border-fuchsia-200',
  },
  {
    level: 14,
    minDays: 90,
    nameMs: 'Sinar Musim',
    nameEn: 'Season Light',
    colorClass: 'text-purple-300',
    bgClass: 'bg-purple-500/15 border-purple-400/40',
    lightColorClass: 'text-purple-700',
    lightBgClass: 'bg-purple-50 border-purple-200',
  },
  {
    level: 15,
    minDays: 120,
    nameMs: 'Benteng Subuh',
    nameEn: 'Dawn Pillar',
    colorClass: 'text-red-300',
    bgClass: 'bg-red-500/15 border-red-400/40',
    lightColorClass: 'text-red-700',
    lightBgClass: 'bg-red-50 border-red-200',
  },
  {
    level: 16,
    minDays: 150,
    nameMs: 'Menara Subuh',
    nameEn: 'Dawn Tower',
    colorClass: 'text-pink-300',
    bgClass: 'bg-pink-500/15 border-pink-400/40',
    lightColorClass: 'text-pink-700',
    lightBgClass: 'bg-pink-50 border-pink-200',
  },
  {
    level: 17,
    minDays: 180,
    nameMs: 'Qudwah Fajar',
    nameEn: 'Dawn Exemplar',
    colorClass: 'text-yellow-300',
    bgClass: 'bg-yellow-500/15 border-yellow-400/40',
    lightColorClass: 'text-yellow-700',
    lightBgClass: 'bg-yellow-50 border-yellow-200',
  },
  {
    level: 18,
    minDays: 240,
    nameMs: 'Puncak Istiqamah',
    nameEn: 'Peak Constancy',
    colorClass: 'text-teal-300',
    bgClass: 'bg-teal-500/15 border-teal-400/40',
    lightColorClass: 'text-teal-700',
    lightBgClass: 'bg-teal-50 border-teal-200',
  },
  {
    level: 19,
    minDays: 300,
    nameMs: 'Gerbang Setahun',
    nameEn: 'Year Gate',
    colorClass: 'text-cyan-300',
    bgClass: 'bg-cyan-500/15 border-cyan-400/40',
    lightColorClass: 'text-cyan-700',
    lightBgClass: 'bg-cyan-50 border-cyan-200',
  },
  {
    level: 20,
    minDays: 365,
    nameMs: 'Legenda Subuh',
    nameEn: 'Subuh Legend',
    colorClass: 'text-sky-300',
    bgClass: 'bg-sky-500/15 border-sky-400/40',
    lightColorClass: 'text-sky-700',
    lightBgClass: 'bg-sky-50 border-sky-200',
  },
  {
    level: 21,
    minDays: 500,
    nameMs: 'Mahkota Fajar',
    nameEn: 'Dawn Crown',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-500/15 border-amber-400/40',
    lightColorClass: 'text-amber-700',
    lightBgClass: 'bg-amber-50 border-amber-200',
  },
  {
    level: 22,
    minDays: 730,
    nameMs: 'Wira Subuh',
    nameEn: 'Subuh Hero',
    colorClass: 'text-violet-300',
    bgClass: 'bg-violet-500/15 border-violet-400/40',
    lightColorClass: 'text-violet-700',
    lightBgClass: 'bg-violet-50 border-violet-200',
  },
  {
    level: 23,
    minDays: 1000,
    nameMs: 'Mercu Subuh',
    nameEn: 'Dawn Summit',
    colorClass: 'text-fuchsia-300',
    bgClass: 'bg-fuchsia-500/15 border-fuchsia-400/40',
    lightColorClass: 'text-fuchsia-700',
    lightBgClass: 'bg-fuchsia-50 border-fuchsia-200',
  },
];

export function badgeTextClass(badge: StreakBadgeTier, isLight: boolean): string {
  return isLight ? badge.lightColorClass : badge.colorClass;
}

export function badgeSurfaceClass(badge: StreakBadgeTier, isLight: boolean): string {
  return isLight ? badge.lightBgClass : badge.bgClass;
}

export function getBadgeProgress(streakDays: number) {
  let current: StreakBadgeTier | null = null;
  let next: StreakBadgeTier | null = STREAK_BADGES[0];

  for (let i = 0; i < STREAK_BADGES.length; i++) {
    if (streakDays >= STREAK_BADGES[i].minDays) {
      current = STREAK_BADGES[i];
      next = STREAK_BADGES[i + 1] ?? null;
    }
  }

  return { current, next };
}
