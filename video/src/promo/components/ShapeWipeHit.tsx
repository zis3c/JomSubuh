import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { BEAT, PROMO_FONT_FAMILY } from '../../shared/theme';

/**
 * Scene 8: 4-Beat Geometric Mask Wipe Burst (720..780)
 */
export const ShapeWipeHit: React.FC<{
  word: string;
  bg: string;
  fg: string;
  wipe: 'circle' | 'vertical' | 'horizontal' | 'pill';
}> = ({ word, bg, fg, wipe }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const isVertical = height > width;
  const progress = interpolate(frame, [0, Math.round(BEAT * 0.55)], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateRight: 'clamp',
  });

  const clipPath =
    wipe === 'circle'
      ? `circle(${progress * 110}% at 50% 50%)`
      : wipe === 'vertical'
      ? `inset(${(1 - progress) * 50}% 0% ${(1 - progress) * 50}% 0%)`
      : wipe === 'horizontal'
      ? `inset(0% ${(1 - progress) * 50}% 0% ${(1 - progress) * 50}%)`
      : `inset(${(1 - progress) * 35}% ${(1 - progress) * 25}% ${(1 - progress) * 35}% ${(1 - progress) * 25}% round 999px)`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: bg,
        clipPath,
        fontFamily: PROMO_FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          fontSize: isVertical ? 124 : 158,
          fontWeight: 800,
          letterSpacing: '-0.055em',
          color: fg,
          scale: `${interpolate(progress, [0, 1], [0.88, 1])}`,
        }}
      >
        {word}
      </div>
    </AbsoluteFill>
  );
};
