import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { BEAT, COLORS, FONT_FAMILY, JomSubuhLogo } from './theme';

/**
 * Scene 1: Dawn Crescent Morph (0..120)
 * Luminous emerald circle rises, dark eclipse carves the JomSubuh crescent.
 */
export const DawnCrescentScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const sunRise = spring({ frame, fps, config: { damping: 20, stiffness: 110, mass: 1.1 } });
  const eclipse = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 22, stiffness: 120 } });
  const text1 = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 22, stiffness: 180 } });
  const text2 = spring({ frame: Math.max(0, frame - 54), fps, config: { damping: 22, stiffness: 180 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Animated giant crescent geometry */}
      <div
        style={{
          position: 'relative',
          width: 340,
          height: 340,
          marginBottom: 44,
          translate: `0px ${interpolate(sunRise, [0, 1], [140, 0])}px`,
          scale: `${interpolate(sunRise, [0, 1], [0.7, 1])}`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: -40,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(16,185,129,0.28) 0%, transparent 70%)',
          }}
        />
        <svg width="340" height="340" viewBox="0 0 340 340" style={{ display: 'block' }}>
          <defs>
            <mask id="dawn-eclipse">
              <rect width="340" height="340" fill="#fff" />
              <circle
                cx={interpolate(eclipse, [0, 1], [410, 232])}
                cy={interpolate(eclipse, [0, 1], [60, 126])}
                r="138"
                fill="#000"
              />
            </mask>
          </defs>
          <circle cx="170" cy="170" r="154" fill={COLORS.emerald} mask="url(#dawn-eclipse)" />
        </svg>
      </div>

      <div style={{ textAlign: 'center', position: 'relative', padding: isVertical ? '0 64px' : 0 }}>
        <div
          style={{
            fontSize: isVertical ? 82 : 96,
            fontWeight: 800,
            letterSpacing: '-0.045em',
            color: COLORS.textLight,
            lineHeight: 1.05,
            opacity: frame >= 18 ? interpolate(text1, [0, 1], [0, 1]) : 0,
            translate: `0px ${frame >= 18 ? interpolate(text1, [0, 1], [28, 0]) : 28}px`,
          }}
        >
          Subuh di masjid.
        </div>
        <div
          style={{
            fontSize: isVertical ? 48 : 54,
            fontWeight: 600,
            letterSpacing: '-0.03em',
            color: COLORS.emeraldBright,
            marginTop: 14,
            opacity: frame >= 54 ? interpolate(text2, [0, 1], [0, 1]) : 0,
            translate: `0px ${frame >= 54 ? interpolate(text2, [0, 1], [22, 0]) : 22}px`,
          }}
        >
          Setiap pagi.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 2: Split-Screen Shape Wipe -> Emerald Brand Stamp (120..240)
 */
export const SplitBrandScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const leftSlide = spring({ frame, fps, config: { damping: 22, stiffness: 200 } });
  const rightSlide = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 22, stiffness: 200 } });

  // At frame 60, emerald circle expands from center into Brand Lockup
  const morph = spring({ frame: Math.max(0, frame - 60), fps, config: { damping: 20, stiffness: 170 } });
  const brandIn = frame >= 60;

  return (
    <AbsoluteFill style={{ fontFamily: FONT_FAMILY, overflow: 'hidden', backgroundColor: COLORS.bgDark }}>
      {/* First half (Left on landscape, Top on vertical) */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: isVertical ? '100%' : '50%',
          height: isVertical ? '50%' : '100%',
          backgroundColor: COLORS.bgDark,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 80,
          translate: isVertical
            ? `${interpolate(leftSlide, [0, 1], [-1080, 0])}px 0px`
            : `0px ${interpolate(leftSlide, [0, 1], [-1080, 0])}px`,
        }}
      >
        <div style={{ fontSize: isVertical ? 84 : 78, fontWeight: 800, letterSpacing: '-0.04em', color: COLORS.textLight, textAlign: 'center', lineHeight: 1.08 }}>
          Niatnya
          <br />
          mudah.
        </div>
      </div>

      {/* Second half (Right on landscape, Bottom on vertical) */}
      <div
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          top: isVertical ? undefined : 0,
          width: isVertical ? '100%' : '50%',
          height: isVertical ? '50%' : '100%',
          backgroundColor: COLORS.bgLight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 80,
          translate: isVertical
            ? `${interpolate(rightSlide, [0, 1], [1080, 0])}px 0px`
            : `0px ${interpolate(rightSlide, [0, 1], [1080, 0])}px`,
        }}
      >
        <div style={{ fontSize: isVertical ? 84 : 78, fontWeight: 800, letterSpacing: '-0.04em', color: COLORS.emeraldDeep, textAlign: 'center', lineHeight: 1.08 }}>
          Istiqamah
          <br />
          itu seni.
        </div>
      </div>

      {/* Center expanding emerald portal -> JomSubuh Brand Stamp */}
      {brandIn && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: COLORS.emerald,
            clipPath: `circle(${interpolate(morph, [0, 1], [0, 120])}% at 50% 50%)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 24,
              padding: isVertical ? '0 56px' : 0,
              textAlign: 'center',
              scale: `${interpolate(morph, [0, 1], [0.82, 1])}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: isVertical ? 22 : 26 }}>
              <div style={{ borderRadius: 28, boxShadow: '0 20px 50px rgba(4,21,15,0.22)' }}>
                <JomSubuhLogo size={isVertical ? 102 : 118} idSuffix="stamp" />
              </div>
              <div style={{ fontSize: isVertical ? 98 : 120, fontWeight: 800, letterSpacing: '-0.05em', color: COLORS.emeraldInk }}>
                JomSubuh
              </div>
            </div>
            <div style={{ fontSize: isVertical ? 36 : 38, fontWeight: 700, color: 'rgba(4,21,15,0.78)', letterSpacing: '-0.02em' }}>
              Rekod jujur untuk diri sendiri.
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/**
 * Scene 3: Asymmetric Geometric Shapes Cluster (240..300)
 * Replaces boring 3-column boxes with 3 distinct oversized floating shapes!
 */
export const ShapeOrbitsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const s1 = spring({ frame, fps, config: { damping: 16, stiffness: 210 } });
  const s2 = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 16, stiffness: 210 } });
  const s3 = spring({ frame: Math.max(0, frame - 28), fps, config: { damping: 16, stiffness: 210 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLightSoft,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Shape 1: Giant Emerald Circle */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 110 : 230,
          top: isVertical ? 230 : 170,
          width: isVertical ? 410 : 440,
          height: isVertical ? 410 : 440,
          borderRadius: '50%',
          backgroundColor: COLORS.emerald,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 28px 70px rgba(16,185,129,0.26)',
          scale: `${interpolate(s1, [0, 1], [0.4, 1])}`,
          opacity: interpolate(s1, [0, 1], [0, 1]),
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 800, color: COLORS.emeraldInk, letterSpacing: '-0.04em' }}>
          JAKIM
        </div>
        <div style={{ fontSize: 28, fontWeight: 700, color: 'rgba(4,21,15,0.75)', marginTop: 6 }}>
          Waktu tepat
        </div>
      </div>

      {/* Shape 2: Giant Obsidian Stadium Pill */}
      <div
        style={{
          position: 'absolute',
          left: isVertical ? 90 : 590,
          top: isVertical ? 820 : undefined,
          bottom: isVertical ? undefined : 150,
          width: isVertical ? 900 : 680,
          height: 230,
          borderRadius: 999,
          backgroundColor: COLORS.bgDark,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 28,
          boxShadow: '0 32px 80px rgba(9,12,11,0.28)',
          scale: `${frame >= 14 ? interpolate(s2, [0, 1], [0.5, 1]) : 0.5}`,
          opacity: frame >= 14 ? interpolate(s2, [0, 1], [0, 1]) : 0,
        }}
      >
        <div
          style={{
            width: 82,
            height: 82,
            borderRadius: '50%',
            backgroundColor: COLORS.emerald,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 38,
            fontWeight: 800,
            color: COLORS.emeraldInk,
          }}
        >
          ◎
        </div>
        <div>
          <div style={{ fontSize: 54, fontWeight: 800, color: COLORS.textLight, letterSpacing: '-0.04em' }}>
            Masjid Terdekat
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, color: COLORS.emeraldBright }}>
            Kesan automatik di lokasi anda
          </div>
        </div>
      </div>

      {/* Shape 3: Tilted Rounded Square */}
      <div
        style={{
          position: 'absolute',
          right: isVertical ? 120 : 220,
          top: isVertical ? undefined : 150,
          bottom: isVertical ? 230 : undefined,
          width: isVertical ? 410 : 400,
          height: isVertical ? 410 : 400,
          borderRadius: 84,
          backgroundColor: COLORS.bgLight,
          border: `4px solid ${COLORS.textDark}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 24px 60px rgba(15,23,42,0.1)',
          rotate: `${frame >= 28 ? interpolate(s3, [0, 1], [14, -4]) : 14}deg`,
          scale: `${frame >= 28 ? interpolate(s3, [0, 1], [0.5, 1]) : 0.5}`,
          opacity: frame >= 28 ? interpolate(s3, [0, 1], [0, 1]) : 0,
        }}
      >
        <div style={{ fontSize: 82, fontWeight: 800, color: COLORS.textDark, letterSpacing: '-0.05em', lineHeight: 1 }}>
          30+
        </div>
        <div style={{ fontSize: 30, fontWeight: 700, color: COLORS.emeraldDeep, marginTop: 10 }}>
          Streak & Lencana
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 4: Percussive Woodblock Build-Up (300..360)
 * 3 bold geometric dots pop in rhythm -> "Tiga syarat. Mudah dijaga."
 */
export const RuleBuildScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const dots = [0, 10, 20];
  const textIn = spring({ frame: Math.max(0, frame - 26), fps, config: { damping: 20, stiffness: 220 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44 }}>
        <div style={{ display: 'flex', gap: 36, alignItems: 'center' }}>
          {dots.map((d, i) => {
            const p = spring({ frame: Math.max(0, frame - d), fps, config: { damping: 14, stiffness: 280 } });
            const colors = [COLORS.emerald, COLORS.bgLight, COLORS.emeraldBright];
            const radius = i === 0 ? '50%' : i === 1 ? '28px' : '999px';
            return (
              <div
                key={d}
                style={{
                  width: i === 2 ? 120 : 72,
                  height: 72,
                  borderRadius: radius,
                  backgroundColor: colors[i],
                  scale: `${frame >= d ? interpolate(p, [0, 1], [0, 1]) : 0}`,
                }}
              />
            );
          })}
        </div>

        <div
          style={{
            fontSize: isVertical ? 78 : 88,
            fontWeight: 800,
            letterSpacing: '-0.045em',
            color: COLORS.textLight,
            textAlign: 'center',
            lineHeight: 1.12,
            padding: isVertical ? '0 64px' : 0,
            opacity: frame >= 26 ? interpolate(textIn, [0, 1], [0, 1]) : 0,
            translate: `0px ${frame >= 26 ? interpolate(textIn, [0, 1], [26, 0]) : 26}px`,
          }}
        >
          Tiga syarat.{isVertical ? <br /> : ' '}
          <span style={{ color: COLORS.emeraldBright }}>Mudah dijaga.</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 5: Rule 1 — Giant Kinetic Circular Clock Arc (360..480)
 */
export const ClockRingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sweep = interpolate(frame, [0, 90], [0, 1], {
    easing: Easing.bezier(0.22, 1, 0.36, 1),
    extrapolateRight: 'clamp',
  });
  const pop = spring({ frame, fps, config: { damping: 20, stiffness: 200 } });

  const radius = 290;
  const circumference = 2 * Math.PI * radius;
  const activeArc = circumference * 0.72 * sweep;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div style={{ position: 'relative', width: 700, height: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="700" height="700" viewBox="0 0 700 700" style={{ position: 'absolute', inset: 0 }}>
          {/* Base subtle ring */}
          <circle cx="350" cy="350" r={radius} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="22" />
          {/* Sweeping emerald arc */}
          <circle
            cx="350"
            cy="350"
            r={radius}
            fill="none"
            stroke={COLORS.emerald}
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={`${activeArc} ${circumference}`}
            transform="rotate(-90 350 350)"
          />
          {/* 15 minute tick dots */}
          {Array.from({ length: 15 }).map((_, i) => {
            const angle = (-90 + i * 24) * (Math.PI / 180);
            const x = 350 + Math.cos(angle) * 330;
            const y = 350 + Math.sin(angle) * 330;
            const lit = i <= Math.floor(sweep * 14);
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={lit ? 6 : 4}
                fill={lit ? COLORS.emeraldBright : 'rgba(255,255,255,0.2)'}
              />
            );
          })}
        </svg>

        <div
          style={{
            textAlign: 'center',
            scale: `${interpolate(pop, [0, 1], [0.85, 1])}`,
          }}
        >
          <div style={{ fontSize: 138, fontWeight: 800, color: COLORS.textLight, letterSpacing: '-0.055em', lineHeight: 1 }}>
            15m
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, color: COLORS.emeraldBright, marginTop: 12, fontVariantNumeric: 'tabular-nums' }}>
            05:56 — 06:11
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: COLORS.mutedDark, marginTop: 12 }}>
            Selepas azan Subuh JAKIM
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 6: Rule 2 — Full-Bleed Expanding Concentric Radar Rings (480..600)
 */
export const RadarRingsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 18, stiffness: 210 } });
  const radarAngle = interpolate(frame, [0, 120], [0, 360]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLight,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Concentric pulsing radar rings */}
      {[0, 20, 40].map((offset) => {
        const progress = ((frame + offset) % 60) / 60;
        const size = interpolate(progress, [0, 1], [220, 1180]);
        const opacity = interpolate(progress, [0, 0.2, 1], [0, 0.45, 0]);
        return (
          <div
            key={offset}
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: '50%',
              border: `4px solid ${COLORS.emerald}`,
              opacity,
            }}
          />
        );
      })}

      {/* Rotating subtle radar sweep */}
      <div
        style={{
          position: 'absolute',
          width: 780,
          height: 780,
          borderRadius: '50%',
          background:
            'conic-gradient(from 0deg, rgba(16,185,129,0.22) 0deg, rgba(16,185,129,0) 75deg, transparent 360deg)',
          rotate: `${radarAngle}deg`,
        }}
      />

      {/* Center hero metric */}
      <div
        style={{
          position: 'relative',
          textAlign: 'center',
          scale: `${interpolate(pop, [0, 1], [0.84, 1])}`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 28px',
            borderRadius: 999,
            backgroundColor: COLORS.bgDark,
            color: COLORS.emeraldBright,
            fontSize: 26,
            fontWeight: 800,
            marginBottom: 22,
          }}
        >
          ◎ Masjid USAS · 85m
        </div>
        <div style={{ fontSize: 150, fontWeight: 800, color: COLORS.textDark, letterSpacing: '-0.055em', lineHeight: 1 }}>
          150m
        </div>
        <div style={{ fontSize: 36, fontWeight: 600, color: COLORS.mutedLight, marginTop: 18 }}>
          Sah dalam kawasan masjid atau surau.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 7: Rule 3 — Mechanical Camera Aperture & Viewfinder Brackets (600..720)
 */
export const CameraIrisScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  // Smooth continuous rotation (no abrupt direction reversal) + spring-like aperture contraction
  const closeAmount = interpolate(frame, [6, 30, 52], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const irisRotate = interpolate(frame, [0, 32, 120], [-12, 22, 34], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const irisScale = interpolate(closeAmount, [0, 1], [1.18, 0.92]);
  const bladeSwing = interpolate(closeAmount, [0, 1], [-18, 12]);
  const flashOpacity = interpolate(frame, [29, 32, 44], [0, 0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const textPop = spring({ frame: Math.max(0, frame - 34), fps, config: { damping: 18, stiffness: 220 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.emerald,
        fontFamily: FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Clipped 6-blade mechanical camera iris */}
      <svg
        width="920"
        height="920"
        viewBox="0 0 920 920"
        style={{
          position: 'absolute',
          transform: `rotate(${irisRotate}deg) scale(${irisScale})`,
          opacity: 0.2,
        }}
      >
        <defs>
          <clipPath id="promo-iris-clip">
            <circle cx="460" cy="460" r="334" />
          </clipPath>
        </defs>
        <g clipPath="url(#promo-iris-clip)">
          {Array.from({ length: 6 }).map((_, i) => (
            <line
              key={i}
              x1="280"
              y1="115"
              x2="780"
              y2="375"
              stroke={COLORS.emeraldInk}
              strokeWidth="12"
              strokeLinecap="round"
              transform={`rotate(${i * 60 + bladeSwing} 460 460)`}
            />
          ))}
        </g>
        <circle cx="460" cy="460" r="338" fill="none" stroke={COLORS.emeraldInk} strokeWidth="14" />
        <circle cx="460" cy="460" r="364" fill="none" stroke={COLORS.emeraldInk} strokeWidth="4" opacity="0.5" />
      </svg>

      {/* 4 Viewfinder corner brackets */}
      <div
        style={{
          position: 'relative',
          padding: isVertical ? '72px 58px' : '76px 120px',
          margin: isVertical ? '0 52px' : 0,
          textAlign: 'center',
          scale: `${frame >= 34 ? interpolate(textPop, [0, 1], [0.88, 1]) : 0.96}`,
        }}
      >
        {[
          { top: 0, left: 0, borderTop: `8px solid ${COLORS.emeraldInk}`, borderLeft: `8px solid ${COLORS.emeraldInk}` },
          { top: 0, right: 0, borderTop: `8px solid ${COLORS.emeraldInk}`, borderRight: `8px solid ${COLORS.emeraldInk}` },
          { bottom: 0, left: 0, borderBottom: `8px solid ${COLORS.emeraldInk}`, borderLeft: `8px solid ${COLORS.emeraldInk}` },
          { bottom: 0, right: 0, borderBottom: `8px solid ${COLORS.emeraldInk}`, borderRight: `8px solid ${COLORS.emeraldInk}` },
        ].map((corner, i) => (
          <div key={i} style={{ position: 'absolute', width: 54, height: 54, ...corner }} />
        ))}

        <div style={{ fontSize: isVertical ? 96 : 122, fontWeight: 800, color: COLORS.emeraldInk, letterSpacing: '-0.05em', lineHeight: 1.02 }}>
          Kamera Terus.
        </div>
        <div style={{ fontSize: isVertical ? 36 : 40, fontWeight: 700, color: 'rgba(4,21,15,0.78)', marginTop: 18 }}>
          Tiada muat naik galeri. Rekod tulen.
        </div>
      </div>

      {/* Camera flash */}
      <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: flashOpacity, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};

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
        fontFamily: FONT_FAMILY,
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
