import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Logo } from '../../shared/components/Logo';
import { COLORS, PROMO_FONT_FAMILY } from '../../shared/theme';

/**
 * Scene 9: Center-Stage Floating Phone -> Verified Wave -> 30-Day Streak Mosaic (780..960, 180 frames)
 * Zero side-by-side text/card templates! Pure Apple Creator Studio product choreography.
 */
export const CenterPhoneFlowScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  // Phase 1: 0..60 (Dashboard tap)
  // Phase 2: 60..115 (Subuh Disahkan fullscreen confirmation inside phone)
  // Phase 3: 115..180 (Phone morphs into 30-day Streak Mosaic)
  const enter = spring({ frame, fps, config: { damping: 20, stiffness: 170 } });
  const isVerified = frame >= 58;
  const isStreak = frame >= 112;

  const morphWide = spring({
    frame: Math.max(0, frame - 112),
    fps,
    config: { damping: 20, stiffness: 150 },
  });

  const baseW = isVertical ? 720 : 540;
  const baseH = isVertical ? 1140 : 860;
  const streakW = isVertical ? 920 : 1280;
  const streakH = isVertical ? 1220 : 680;

  const frameWidth = isStreak ? interpolate(morphWide, [0, 1], [baseW, streakW]) : baseW;
  const frameHeight = isStreak ? interpolate(morphWide, [0, 1], [baseH, streakH]) : baseH;
  const frameRadius = isStreak ? interpolate(morphWide, [0, 1], [62, 42]) : 62;

  // Tap animation at frame 38..54
  const btnScale = interpolate(frame, [36, 43, 52], [1, 0.92, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shockScale = interpolate(frame, [42, 64], [0.5, 2.2], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shockOpacity = interpolate(frame, [42, 64], [0.55, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Verified badge spring
  const verifiedSpring = spring({
    frame: Math.max(0, frame - 60),
    fps,
    config: { damping: 16, stiffness: 210 },
  });

  // Streak counter
  const streakDays = Math.round(
    interpolate(frame, [118, 162], [7, 30], {
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  // Dynamic background floating circles reacting to phase
  const bgCircleX = interpolate(frame, [0, 180], [-220, 260]);
  const bgCircleScale = isVerified && !isStreak ? 1.35 : 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        fontFamily: PROMO_FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Living geometric backdrop shapes */}
      <div
        style={{
          position: 'absolute',
          width: 920,
          height: 920,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 65%)',
          translate: `${bgCircleX}px 0px`,
          scale: `${bgCircleScale}`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1400,
          height: 2,
          backgroundColor: 'rgba(16,185,129,0.16)',
          rotate: '-14deg',
        }}
      />

      {/* Expanding shockwave ring behind phone on button tap */}
      <div
        style={{
          position: 'absolute',
          width: 460,
          height: 460,
          borderRadius: '50%',
          border: `5px solid ${COLORS.emeraldBright}`,
          opacity: shockOpacity,
          scale: `${shockScale}`,
        }}
      />

      {/* Morphing Center-Stage Device Frame */}
      <div
        style={{
          width: frameWidth,
          height: frameHeight,
          borderRadius: frameRadius,
          backgroundColor: COLORS.surfaceDark,
          border: `3px solid ${isVerified ? 'rgba(16,185,129,0.5)' : 'rgba(255,255,255,0.18)'}`,
          boxShadow: isVerified
            ? '0 40px 120px rgba(16,185,129,0.22)'
            : '0 40px 110px rgba(0,0,0,0.65)',
          padding: isStreak ? 48 : 38,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
          position: 'relative',
          scale: `${interpolate(enter, [0, 1], [0.85, 1])}`,
          opacity: interpolate(enter, [0, 1], [0, 1]),
        }}
      >
        {/* PHASE 1: Live JomSubuh Phone Screen */}
        {!isVerified && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Logo size={38} idSuffix="phone" />
                <span style={{ fontSize: 24, fontWeight: 800, color: COLORS.textLight }}>JomSubuh</span>
              </div>
              <span style={{ fontSize: 18, fontWeight: 700, color: COLORS.emeraldBright }}>WLY01</span>
            </div>

            <div style={{ textAlign: 'center', margin: '12px 0' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: COLORS.mutedDark, letterSpacing: '0.12em' }}>
                WAKTU SUBUH
              </div>
              <div
                style={{
                  fontSize: 118,
                  fontWeight: 800,
                  color: COLORS.textLight,
                  letterSpacing: '-0.05em',
                  lineHeight: 1,
                  fontVariantNumeric: 'tabular-nums',
                  marginTop: 8,
                }}
              >
                05:56
              </div>
              <div
                style={{
                  display: 'inline-block',
                  marginTop: 22,
                  padding: '10px 24px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(16,185,129,0.14)',
                  border: '1.5px solid rgba(16,185,129,0.38)',
                  fontSize: 22,
                  fontWeight: 700,
                  color: COLORS.emeraldBright,
                }}
              >
                â—Ž Masjid USAS Â· 85m
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORS.emerald,
                color: COLORS.emeraldInk,
                borderRadius: 24,
                padding: '26px 24px',
                textAlign: 'center',
                fontSize: 28,
                fontWeight: 800,
                scale: `${btnScale}`,
              }}
            >
              Rekod Subuh Sekarang
            </div>
          </>
        )}

        {/* PHASE 2: Unmistakable Subuh Disahkan Screen */}
        {isVerified && !isStreak && (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 24,
              scale: `${interpolate(verifiedSpring, [0, 1], [0.8, 1])}`,
              opacity: interpolate(verifiedSpring, [0, 1], [0, 1]),
            }}
          >
            <div
              style={{
                width: 156,
                height: 156,
                borderRadius: '50%',
                backgroundColor: COLORS.emerald,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 82,
                fontWeight: 800,
                color: COLORS.emeraldInk,
                boxShadow: '0 24px 60px rgba(16,185,129,0.4)',
              }}
            >
              âœ“
            </div>
            <div style={{ fontSize: 52, fontWeight: 800, color: '#A7F3D0', letterSpacing: '-0.04em', lineHeight: 1.05 }}>
              Subuh Disahkan
            </div>
            <div style={{ fontSize: 25, fontWeight: 500, color: COLORS.mutedDark, maxWidth: 380, lineHeight: 1.4 }}>
              GPS, waktu JAKIM dan bukti kamera disahkan serta-merta.
            </div>
          </div>
        )}

        {/* PHASE 3: Wide / Vertical 30-Day Streak Mosaic */}
        {isStreak && (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: isVertical ? 28 : 0,
              opacity: interpolate(morphWide, [0, 1], [0, 1]),
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: isVertical ? 'column' : 'row',
                justifyContent: 'space-between',
                alignItems: isVertical ? 'flex-start' : 'center',
                gap: isVertical ? 18 : 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
                <span
                  style={{
                    fontSize: isVertical ? 108 : 112,
                    fontWeight: 800,
                    color: COLORS.textLight,
                    letterSpacing: '-0.05em',
                    lineHeight: 1,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {streakDays}
                </span>
                <span style={{ fontSize: isVertical ? 36 : 40, fontWeight: 700, color: COLORS.emeraldBright }}>
                  Hari Berturut
                </span>
              </div>

              <div
                style={{
                  padding: '14px 28px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(245,158,11,0.16)',
                  border: '2px solid rgba(245,158,11,0.45)',
                  color: '#FCD34D',
                  fontSize: 25,
                  fontWeight: 800,
                }}
              >
                â˜… Pengembara Subuh
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isVertical ? 'repeat(5, 1fr)' : 'repeat(10, 1fr)',
                gap: isVertical ? 18 : 16,
              }}
            >
              {Array.from({ length: 30 }).map((_, idx) => {
                const lit = idx < streakDays;
                return (
                  <div
                    key={idx}
                    style={{
                      height: isVertical ? 124 : 92,
                      borderRadius: 22,
                      backgroundColor: lit ? COLORS.emerald : 'rgba(255,255,255,0.06)',
                      border: lit ? '2px solid rgba(52,211,153,0.7)' : '2px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: isVertical ? 30 : 26,
                      fontWeight: 800,
                      color: lit ? COLORS.emeraldInk : COLORS.mutedDark,
                    }}
                  >
                    {idx + 1}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Scene 10: Alternating Sliding Stadium Pills (960..1080)
 * Replaces boring 3-card grid with kinetic oversized pills gliding from alternating edges!
 */
export const SlidingPillsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const pills = [
    {
      from: 'left' as const,
      bg: COLORS.bgDark,
      fg: COLORS.textLight,
      badgeBg: COLORS.emerald,
      badgeFg: COLORS.emeraldInk,
      icon: 'â›¨',
      text: 'Foto 100% peribadi. Tiada suapan awam.',
      delay: 0,
    },
    {
      from: 'right' as const,
      bg: COLORS.emerald,
      fg: COLORS.emeraldInk,
      badgeBg: COLORS.emeraldInk,
      badgeFg: COLORS.emeraldBright,
      icon: 'â˜¾',
      text: 'Waktu Subuh JAKIM automatik ikut zon.',
      delay: 24,
    },
    {
      from: 'left' as const,
      bg: COLORS.bgLight,
      fg: COLORS.textDark,
      badgeBg: COLORS.bgDark,
      badgeFg: COLORS.emeraldBright,
      icon: 'â–£',
      text: 'Pasang terus ke skrin utama (PWA).',
      delay: 48,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLightSoft,
        fontFamily: PROMO_FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        padding: isVertical ? '0 54px' : '0 110px',
        gap: isVertical ? 40 : 36,
        overflow: 'hidden',
      }}
    >
      {pills.map((pill) => {
        const s = spring({
          frame: Math.max(0, frame - pill.delay),
          fps,
          config: { damping: 18, stiffness: 190 },
        });
        const startX = pill.from === 'left' ? -1200 : 1200;
        const x = frame >= pill.delay ? interpolate(s, [0, 1], [startX, 0]) : startX;

        return (
          <div
            key={pill.text}
            style={{
              width: '100%',
              maxWidth: 1520,
              minHeight: isVertical ? 210 : 186,
              borderRadius: isVertical ? 56 : 999,
              backgroundColor: pill.bg,
              border: pill.bg === COLORS.bgLight ? `3px solid ${COLORS.textDark}` : 'none',
              padding: isVertical ? '28px 34px' : '0 44px',
              display: 'flex',
              alignItems: 'center',
              gap: isVertical ? 28 : 36,
              boxShadow: '0 24px 60px rgba(15,23,42,0.1)',
              translate: `${x}px 0px`,
            }}
          >
            <div
              style={{
                width: isVertical ? 94 : 108,
                height: isVertical ? 94 : 108,
                borderRadius: '50%',
                backgroundColor: pill.badgeBg,
                color: pill.badgeFg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isVertical ? 42 : 48,
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              {pill.icon}
            </div>
            <div
              style={{
                fontSize: isVertical ? 38 : 48,
                lineHeight: 1.2,
                fontWeight: 800,
                letterSpacing: '-0.035em',
                color: pill.fg,
              }}
            >
              {pill.text}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Scene 11: Crescent Eclipse Closing Lockup (1080..1200)
 */
export const ClosingEclipseScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;

  const wipe = spring({ frame, fps, config: { damping: 22, stiffness: 150 } });
  const textIn = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 22, stiffness: 170 } });
  const ctaIn = spring({ frame: Math.max(0, frame - 36), fps, config: { damping: 20, stiffness: 170 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        fontFamily: PROMO_FONT_FAMILY,
        justifyContent: 'center',
        alignItems: 'center',
        clipPath: `circle(${interpolate(wipe, [0, 1], [0, 125])}% at 50% 50%)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          width: 1050,
          height: 1050,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 66%)',
        }}
      />

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, position: 'relative', padding: isVertical ? '0 56px' : 0, textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: isVertical ? 22 : 28,
            scale: `${interpolate(wipe, [0, 1], [0.8, 1])}`,
          }}
        >
          <Logo size={isVertical ? 100 : 120} idSuffix="close" />
          <div style={{ fontSize: isVertical ? 96 : 118, fontWeight: 800, letterSpacing: '-0.05em', color: COLORS.textLight }}>
            Jom<span style={{ color: COLORS.emeraldBright }}>Subuh</span>
          </div>
        </div>

        <div
          style={{
            fontSize: isVertical ? 36 : 42,
            fontWeight: 600,
            color: COLORS.mutedDark,
            letterSpacing: '-0.02em',
            opacity: frame >= 18 ? interpolate(textIn, [0, 1], [0, 1]) : 0,
            translate: `0px ${frame >= 18 ? interpolate(textIn, [0, 1], [20, 0]) : 20}px`,
          }}
        >
          Mulakan pagi esok di masjid.
        </div>

        <div
          style={{
            marginTop: 10,
            padding: '18px 42px',
            borderRadius: 999,
            backgroundColor: COLORS.emerald,
            color: COLORS.emeraldInk,
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: '-0.01em',
            boxShadow: '0 18px 50px rgba(16,185,129,0.34)',
            opacity: frame >= 36 ? interpolate(ctaIn, [0, 1], [0, 1]) : 0,
            scale: `${frame >= 36 ? interpolate(ctaIn, [0, 1], [0.88, 1]) : 0.88}`,
          }}
        >
          jomsubuh.tech
        </div>
      </div>
    </AbsoluteFill>
  );
};

