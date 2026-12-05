export interface StreakBadgeTier {
  level: number;
  minDays: number;
  nameMs: string;
  nameEn: string;
  colorClass: string;
  bgClass: string;
}

export const STREAK_BADGES: StreakBadgeTier[] = [
  {
    level: 1,
    minDays: 1,
    nameMs: 'Langkah Pertama',
    nameEn: 'First Dawn',
    colorClass: 'text-zinc-300',
    bgClass: 'bg-zinc-500/15 border-zinc-500/30',
  },
  {
    level: 2,
    minDays: 3,
    nameMs: 'Fajar Muda',
    nameEn: 'Early Riser',
    colorClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/15 border-emerald-500/30',
  },
  {
    level: 3,
    minDays: 7,
    nameMs: 'Penjaga Subuh',
    nameEn: 'Dawn Keeper',
    colorClass: 'text-teal-400',
    bgClass: 'bg-teal-500/15 border-teal-500/30',
  },
  {
    level: 4,
    minDays: 14,
    nameMs: 'Istiqamah Fajar',
    nameEn: 'Steady Light',
    colorClass: 'text-sky-400',
    bgClass: 'bg-sky-500/15 border-sky-500/30',
  },
  {
    level: 5,
    minDays: 21,
    nameMs: 'Pembina Tabiat',
    nameEn: 'Habit Builder',
    colorClass: 'text-cyan-400',
    bgClass: 'bg-cyan-500/15 border-cyan-500/30',
  },
  {
    level: 6,
    minDays: 30,
    nameMs: 'Bintang Subuh',
    nameEn: 'Dawn Star',
    colorClass: 'text-amber-400',
    bgClass: 'bg-amber-500/15 border-amber-500/30',
  },
  {
    level: 7,
    minDays: 40,
    nameMs: 'Takbir 40 Hari',
    nameEn: '40-Day Takbir',
    colorClass: 'text-emerald-300',
    bgClass: 'bg-emerald-500/20 border-emerald-400/40',
  },
  {
    level: 8,
    minDays: 60,
    nameMs: 'Pejuang Fajar',
    nameEn: 'Fajr Champion',
    colorClass: 'text-orange-400',
    bgClass: 'bg-orange-500/15 border-orange-500/30',
  },
  {
    level: 9,
    minDays: 90,
    nameMs: 'Sinar Musim',
    nameEn: 'Season Light',
    colorClass: 'text-rose-400',
    bgClass: 'bg-rose-500/15 border-rose-500/30',
  },
  {
    level: 10,
    minDays: 120,
    nameMs: 'Benteng Subuh',
    nameEn: 'Dawn Pillar',
    colorClass: 'text-indigo-400',
    bgClass: 'bg-indigo-500/15 border-indigo-500/30',
  },
  {
    level: 11,
    minDays: 180,
    nameMs: 'Qudwah Fajar',
    nameEn: 'Dawn Exemplar',
    colorClass: 'text-violet-400',
    bgClass: 'bg-violet-500/15 border-violet-500/30',
  },
  {
    level: 12,
    minDays: 365,
    nameMs: 'Legenda Subuh',
    nameEn: 'Subuh Legend',
    colorClass: 'text-purple-400',
    bgClass: 'bg-purple-500/15 border-purple-500/30',
  },
];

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
