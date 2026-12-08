import type { ReactNode } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont as loadJakarta } from '@remotion/google-fonts/PlusJakartaSans';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';

const jakarta = loadJakarta('normal', {
  weights: ['600', '700', '800'],
  subsets: ['latin'],
}).fontFamily;
const inter = loadInter('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
}).fontFamily;

const C = {
  bg: '#070b0a',
  panel: '#0c1210',
  border: 'rgba(255,255,255,0.10)',
  text: '#f4f4f5',
  muted: '#a1a1aa',
  emerald: '#10b981',
  mint: '#34d399',
};

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// Screenshots are 1440x900 and rendered with object-fit: cover inside this frame.
const SHOT = { width: 1440, height: 900 };
const SHOT_FRAME = { width: 1520, height: 846 };

function shotPointToPercent(x: number, y: number) {
  const scale = Math.max(SHOT_FRAME.width / SHOT.width, SHOT_FRAME.height / SHOT.height);
  return {
    x: ((x * scale) / SHOT_FRAME.width) * 100,
    y: ((y * scale) / SHOT_FRAME.height) * 100,
  };
}

// Pixel centers of the clicked buttons in public/shots/dashboard.png and checkin.png.
const DASHBOARD_CLICK = shotPointToPercent(1120, 132.5);
const CHECKIN_CLICK = shotPointToPercent(719.5, 645.5);

const Scene: React.FC<{ duration: number; children: ReactNode }> = ({ duration, children }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 12, duration - 12, duration], [0, 1, 1, 0], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

const Background: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: C.bg }} />
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(circle at 50% 10%, rgba(16,185,129,0.14), transparent 52%), radial-gradient(circle at 80% 90%, rgba(16,185,129,0.06), transparent 45%)',
      }}
    />
  </>
);

const ProgressBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, zIndex: 30 }}>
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

const Cursor: React.FC<{
  from: { x: number; y: number };
  to: { x: number; y: number };
  clickAt: number;
}> = ({ from, to, clickAt }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [22, 68], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const x = from.x + (to.x - from.x) * progress;
  const y = from.y + (to.y - from.y) * progress;
  const clickProgress = interpolate(frame, [clickAt, clickAt + 18], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const pressScale =
    frame >= clickAt - 2 && frame <= clickAt + 8
      ? interpolate(frame, [clickAt - 2, clickAt + 3, clickAt + 8], [1, 0.84, 1], clamp)
      : 1;

  return (
    <>
      {clickProgress > 0 && clickProgress < 1 && (
        <div
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: 48,
            height: 48,
            marginLeft: -24,
            marginTop: -24,
            borderRadius: '50%',
            border: `2px solid ${C.mint}`,
            opacity: 1 - clickProgress,
            transform: `scale(${0.45 + clickProgress * 0.9})`,
          }}
        />
      )}
      <svg
        viewBox="0 0 24 24"
        width="28"
        height="28"
        style={{
          position: 'absolute',
          left: `${x}%`,
          top: `${y}%`,
          transform: `scale(${pressScale})`,
          transformOrigin: 'top left',
          filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.45))',
        }}
      >
        <path
          d="M4 2l16 8-7 2-3 7-6-17z"
          fill="#ffffff"
          stroke="#064e3b"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
};

const TutorialStepScene: React.FC<{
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
      {/* Minimalist floating step pill above browser — never covers the UI */}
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

      {/* Crisp Browser Frame */}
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

const Intro: React.FC = () => {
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
        <Img
          src={staticFile('icon.svg')}
          style={{
            width: 96,
            height: 96,
            borderRadius: 24,
            boxShadow: '0 20px 60px rgba(16,185,129,0.28)',
          }}
        />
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

export const Tutorial: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Background />
      <ProgressBar />

      <Sequence from={0} durationInFrames={54} name="Intro">
        <Scene duration={54}>
          <Intro />
        </Scene>
      </Sequence>

      <Sequence from={54} durationInFrames={105} name="Step1_Landing">
        <Scene duration={105}>
          <TutorialStepScene
            image="shots/landing.png"
            step={1}
            label="Log masuk Google & kesan lokasi"
            duration={105}
          />
        </Scene>
      </Sequence>

      <Sequence from={159} durationInFrames={135} name="Step2_Dashboard">
        <Scene duration={135}>
          <TutorialStepScene
            image="shots/dashboard.png"
            step={2}
            label="Semak waktu Subuh & klik Rekod"
            duration={135}
            cursor={{ from: { x: 82, y: 60 }, to: DASHBOARD_CLICK, clickAt: 86 }}
          />
        </Scene>
      </Sequence>

      <Sequence from={294} durationInFrames={120} name="Step3_CheckIn">
        <Scene duration={120}>
          <TutorialStepScene
            image="shots/checkin.png"
            step={3}
            label="Tangkap foto langsung di masjid"
            duration={120}
            cursor={{ from: { x: 50, y: 86 }, to: CHECKIN_CLICK, clickAt: 78 }}
          />
        </Scene>
      </Sequence>

      <Sequence from={414} durationInFrames={126} name="Step4_Verified">
        <Scene duration={126}>
          <TutorialStepScene
            image="shots/verified.png"
            step={4}
            label="Rekod disahkan & streak dikemas kini"
            duration={126}
          />
        </Scene>
      </Sequence>

      <Sequence from={0} durationInFrames={50} name="Intro chime">
        <Audio src={staticFile('audio/chime.wav')} volume={0.35} />
      </Sequence>
      <Sequence from={245} durationInFrames={12} name="Dashboard click">
        <Audio src={staticFile('audio/click.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={372} durationInFrames={12} name="Check-in click">
        <Audio src={staticFile('audio/click.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={414} durationInFrames={60} name="Verified chime">
        <Audio src={staticFile('audio/chime.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
