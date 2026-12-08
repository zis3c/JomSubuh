import type { ReactNode } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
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

export const C = {
  bg: '#070b0a',
  border: 'rgba(255,255,255,0.10)',
  text: '#f4f4f5',
  muted: '#a1a1aa',
  emerald: '#10b981',
  mint: '#34d399',
  iosBlue: '#0a84ff',
};

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const Scene: React.FC<{ duration: number; children: ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 12, duration - 12, duration], [0, 1, 1, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

export const Background: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: C.bg }} />
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(circle at 25% 18%, rgba(16,185,129,0.14), transparent 50%), radial-gradient(circle at 80% 85%, rgba(16,185,129,0.08), transparent 45%)',
      }}
    />
  </>
);

export const ProgressBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, zIndex: 30 }}>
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

export const TapPointer: React.FC<{
  x: number;
  y: number;
  tapFrame: number;
  enterFrame?: number;
}> = ({ x, y, tapFrame, enterFrame = tapFrame - 24 }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(
    frame,
    [enterFrame, enterFrame + 10, tapFrame + 24, tapFrame + 36],
    [0, 1, 1, 0],
    clamp
  );
  const scale = interpolate(
    frame,
    [tapFrame - 4, tapFrame + 2, tapFrame + 12],
    [1, 0.84, 1],
    clamp
  );
  const rippleScale = interpolate(frame, [tapFrame, tapFrame + 22], [0.4, 2.3], clamp);
  const rippleOpacity = interpolate(frame, [tapFrame, tapFrame + 22], [0.75, 0], clamp);

  if (opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 50,
        opacity,
      }}
    >
      {frame >= tapFrame && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 52,
            height: 52,
            borderRadius: 999,
            border: `2.5px solid ${C.mint}`,
            transform: `translate(-50%, -50%) scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      )}
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 999,
          background: 'rgba(52, 211, 153, 0.24)',
          border: `2px solid ${C.mint}`,
          boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
          transform: `scale(${scale})`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ width: 10, height: 10, borderRadius: 999, background: C.mint }} />
      </div>
    </div>
  );
};

export const PhoneHardwareFrame: React.FC<{
  variant: 'android' | 'iphone';
  children: ReactNode;
}> = ({ variant, children }) => {
  const isIphone = variant === 'iphone';
  return (
    <div style={{ position: 'relative', width: 416, height: 848 }}>
      <div
        style={{
          position: 'absolute',
          right: -4,
          top: 190,
          width: 4,
          height: 76,
          borderRadius: '0 4px 4px 0',
          background: '#3c4240',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -4,
          top: 156,
          width: 4,
          height: 46,
          borderRadius: '4px 0 0 4px',
          background: '#3c4240',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -4,
          top: 214,
          width: 4,
          height: 46,
          borderRadius: '4px 0 0 4px',
          background: '#3c4240',
        }}
      />

      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: isIphone ? 58 : 44,
          padding: 7,
          background: 'linear-gradient(145deg, #4b524f 0%, #1d2220 45%, #343a38 100%)',
          boxShadow:
            '0 38px 100px rgba(0,0,0,0.75), 0 0 0 1px rgba(255,255,255,0.08), inset 0 1px 2px rgba(255,255,255,0.2)',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: isIphone ? 51 : 38,
            background: '#080b0a',
            border: '3px solid #040505',
            overflow: 'hidden',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {children}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.045) 0%, transparent 36%, transparent 100%)',
              zIndex: 60,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const StepCard: React.FC<{
  num: number;
  title: string;
  desc: string;
  active: boolean;
}> = ({ num, title, desc, active }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 18,
      padding: '20px 24px',
      borderRadius: 20,
      background: active ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.03)',
      border: `1.5px solid ${active ? 'rgba(52, 211, 153, 0.55)' : C.border}`,
      boxShadow: active ? '0 14px 34px rgba(16,185,129,0.12)' : 'none',
    }}
  >
    <div
      style={{
        width: 38,
        height: 38,
        borderRadius: 999,
        background: active ? C.emerald : 'rgba(255,255,255,0.08)',
        color: active ? '#042f2e' : C.text,
        fontFamily: jakarta,
        fontWeight: 800,
        fontSize: 18,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {num}
    </div>
    <div>
      <div
        style={{
          fontFamily: jakarta,
          fontWeight: 700,
          fontSize: 23,
          color: active ? C.text : '#d4d4d8',
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontFamily: inter,
          fontSize: 17,
          color: C.muted,
          marginTop: 4,
          lineHeight: 1.45,
        }}
      >
        {desc}
      </div>
    </div>
  </div>
);
