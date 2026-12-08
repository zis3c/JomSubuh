import type { ReactNode } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, clamp } from '../theme';

const BACKGROUNDS = {
  tutorial:
    'radial-gradient(circle at 50% 10%, rgba(16,185,129,0.14), transparent 52%), radial-gradient(circle at 80% 90%, rgba(16,185,129,0.06), transparent 45%)',
  install:
    'radial-gradient(circle at 25% 18%, rgba(16,185,129,0.14), transparent 50%), radial-gradient(circle at 80% 85%, rgba(16,185,129,0.08), transparent 45%)',
} as const;

export const Scene: React.FC<{ duration: number; children: ReactNode }> = ({
  duration,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 12, duration - 12, duration], [0, 1, 1, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

export const Background: React.FC<{ variant?: keyof typeof BACKGROUNDS }> = ({
  variant = 'install',
}) => (
  <>
    <AbsoluteFill style={{ backgroundColor: C.bg }} />
    <AbsoluteFill style={{ background: BACKGROUNDS[variant] }} />
  </>
);

export const ProgressBar: React.FC<{ height?: number }> = ({ height = 4 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height, zIndex: 30 }}>
      <div
        style={{
          height: '100%',
          width: `${(frame / (durationInFrames - 1)) * 100}%`,
          background: C.emerald,
        }}
      />
    </div>
  );
};
