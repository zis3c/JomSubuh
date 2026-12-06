import type { StreakBadgeTier } from '@/features/dashboard/streakBadges';

interface ExportMonthlyCardParams {
  year: number;
  monthIndex: number;
  monthLabel: string;
  verifiedDays: number[];
  currentStreak: number;
  badge: StreakBadgeTier | null;
  displayName: string;
  lang: 'ms' | 'en';
}

/**
 * Renders a minimalist, privacy-safe PNG summary card (no mosque/location)
 * and triggers an immediate download.
 */
export async function exportMonthlySubuhCard({
  year,
  monthIndex,
  monthLabel,
  verifiedDays,
  currentStreak,
  badge,
  displayName,
  lang,
}: ExportMonthlyCardParams): Promise<void> {
  const width = 900;
  const height = 560;
  const exportScale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = width * exportScale;
  canvas.height = height * exportScale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(exportScale, exportScale);

  // Background
  ctx.fillStyle = '#090C0B';
  ctx.fillRect(0, 0, width, height);

  // Outer card
  ctx.fillStyle = '#111615';
  roundRect(ctx, 36, 36, width - 72, height - 72, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand + Month
  ctx.fillStyle = '#10B981';
  ctx.font = '700 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('JomSubuh', 72, 92);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = '800 32px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(monthLabel, 72, 138);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 16px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(displayName, 72, 168);

  // Top right stats pills
  drawStatBox(
    ctx,
    width - 372,
    72,
    140,
    76,
    `${verifiedDays.length}`,
    lang === 'ms' ? 'Hadir' : 'Attended',
    '#10B981'
  );
  drawStatBox(
    ctx,
    width - 216,
    72,
    144,
    76,
    `${currentStreak}`,
    lang === 'ms' ? 'Streak' : 'Streak',
    '#F4F4F5'
  );

  // Visual Day Grid (privacy-safe object view)
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const verifiedSet = new Set(verifiedDays);

  const cols = 11;
  const cellSize = 52;
  const gap = 14;
  const startX = 72;
  const startY = 210;

  for (let d = 1; d <= daysInMonth; d++) {
    const idx = d - 1;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = startX + col * (cellSize + gap);
    const y = startY + row * (cellSize + gap);

    if (verifiedSet.has(d)) {
      ctx.fillStyle = '#10B981';
      roundRect(ctx, x, y, cellSize, cellSize, 12);
      ctx.fill();
      ctx.fillStyle = '#090C0B';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      roundRect(ctx, x, y, cellSize, cellSize, 12);
      ctx.fill();
      ctx.fillStyle = '#71717A';
    }

    ctx.font = '700 16px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(d), x + cellSize / 2, y + cellSize / 2 + 1);
  }

  // Footer
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#10B981';
  ctx.font = '700 16px "Plus Jakarta Sans", Inter, sans-serif';
  const badgeText = badge
    ? `Lv.${badge.level} ${lang === 'ms' ? badge.nameMs : badge.nameEn}`
    : lang === 'ms'
    ? 'Konsisten Setiap Fajar'
    : 'Consistent Every Dawn';
  ctx.fillText(badgeText, 72, height - 68);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#71717A';
  ctx.font = '500 14px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('jomsubuh.zis3c.dev', width - 72, height - 68);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!blob) return;

  const mm = String(monthIndex + 1).padStart(2, '0');
  const filename = `jomsubuh-${year}-${mm}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  const isIos =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  if (
    isIos &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: 'JomSubuh',
        text: lang === 'ms' ? 'Ringkasan Subuh saya' : 'My Subuh summary',
      });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStatBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  label: string,
  color: string
) {
  ctx.fillStyle = '#090C0B';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = '800 24px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(value, x + w / 2, y + 36);

  ctx.fillStyle = '#71717A';
  ctx.font = '600 12px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(label, x + w / 2, y + 58);
}
