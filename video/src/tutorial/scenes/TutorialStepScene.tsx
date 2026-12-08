import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { C, clamp, inter, jakarta } from '../../shared/theme';
import { Cursor } from '../components/Cursor';

export const TutorialStepScene: React.FC<{
  image: string;
  step: number;
  label: string;
  duration: number;
  cursor?: { from: { x: number; y: number }; to: { x: number; y: number }; clickAt: number };
}> = ({ image, step, label, duration, cursor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 24, stiffness: 140 } });
  const zoom = interpolate(frame, [0, duration], [1.018, 1], {
    ...clamp,
    easing: Easing.out(Easing.quad),
  });

  return (
    <AbsoluteFill
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '38px 120px 44px',
        gap: 22,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 20px',
          borderRadius: 999,
          border: `1px solid ${C.border}`,
          background: 'rgba(12, 18, 16, 0.85)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
          transform: `translateY(${(1 - enter) * 14}px)`,
          opacity: enter,
        }}
      >
        <span
          style={{
            fontFamily: jakarta,
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: 1.2,
            color: '#07110d',
            background: C.mint,
            borderRadius: 999,
            padding: '3px 10px',
          }}
        >
          0{step}
        </span>
        <span
          style={{
            fontFamily: jakarta,
            fontWeight: 600,
            fontSize: 20,
            letterSpacing: -0.3,
            color: C.text,
          }}
        >
          {label}
        </span>
      </div>

      <div
        style={{
          width: 1520,
          height: 890,
          borderRadius: 22,
          overflow: 'hidden',
          border: `1px solid ${C.border}`,
          background: C.panel,
          boxShadow: '0 36px 90px rgba(0,0,0,0.55)',
          transform: `translateY(${(1 - enter) * 20}px) scale(${0.985 + enter * 0.015})`,
          opacity: enter,
        }}
      >
        <div
          style={{
            height: 44,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '0 18px',
            borderBottom: `1px solid ${C.border}`,
            background: '#0d1512',
          }}
        >
          {['#f87171', '#fbbf24', '#34d399'].map((color) => (
            <span
              key={color}
              style={{ width: 9, height: 9, borderRadius: '50%', background: color, opacity: 0.75 }}
            />
          ))}
          <div
            style={{
              margin: '0 auto',
              padding: '4px 16px',
              borderRadius: 7,
              background: 'rgba(255,255,255,0.05)',
              fontFamily: inter,
              fontSize: 12,
              color: C.muted,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: C.mint }} />
            jomsubuh.tech
          </div>
          <span style={{ width: 45 }} />
        </div>

        <div style={{ position: 'relative', width: '100%', height: 846, overflow: 'hidden' }}>
          <Img
            src={staticFile(image)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top',
              transform: `scale(${zoom})`,
            }}
          />
          {cursor && <Cursor from={cursor.from} to={cursor.to} clickAt={cursor.clickAt} />}
        </div>
      </div>
    </AbsoluteFill>
  );
};
