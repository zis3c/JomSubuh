import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Logo } from '../../shared/components/Logo';
import { C, inter, jakarta } from '../../shared/theme';

export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 4, fps, config: { damping: 24, stiffness: 150 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          transform: `scale(${0.94 + pop * 0.06})`,
          opacity: pop,
        }}
      >
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 24,
            boxShadow: '0 20px 60px rgba(16,185,129,0.28)',
          }}
        >
          <Logo size={96} idSuffix="tutorial-intro" />
        </div>
        <div
          style={{
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: 72,
            letterSpacing: -2.5,
            color: C.text,
            marginTop: 22,
          }}
        >
          Jom<span style={{ color: C.mint }}>Subuh</span>
        </div>
        <div
          style={{
            fontFamily: inter,
            fontSize: 22,
            fontWeight: 500,
            color: C.muted,
            marginTop: 8,
          }}
        >
          Panduan ringkas rekod Subuh berjemaah
        </div>
      </div>
    </AbsoluteFill>
  );
};
