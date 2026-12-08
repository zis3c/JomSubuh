import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Logo } from '../../shared/components/Logo';
import { BatteryIcon, SignalIcon, WifiIcon } from '../components/OsIcons';
import { PhoneHardwareFrame, StepCard, TapPointer } from '../components/PhoneHardware';
import { C, clamp, inter, jakarta } from '../../shared/theme';

const DEMO_CODE = '48291537';

export const LaunchSignInScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1 (0..112): Browser Settings -> tap "Jana Kod" at 40 -> code appears -> tap "Salin" at 84
  // Phase 2 (112..148): Home Screen -> tap JomSubuh icon at 132
  // Phase 3 (148..208): Standalone PWA "Log masuk melalui Safari" modal -> code types -> tap "Sahkan Kod" at 190
  // Phase 4 (208..270): Signed-in Standalone PWA Dashboard
  const activeStep = frame < 112 ? 1 : frame < 208 ? 2 : 3;

  const isBrowserSettings = frame < 112;
  const codeGenerated = frame >= 44;
  const codeCopied = frame >= 86;

  const isHomeScreen = frame >= 112 && frame < 148;
  const isPwaRedeem = frame >= 148 && frame < 208;
  const isDashboard = frame >= 208;

  const typedDigits = Math.floor(interpolate(frame, [154, 178], [0, 8], clamp));
  const shownCode = DEMO_CODE.slice(0, typedDigits);

  const iconPop = spring({
    frame: Math.max(0, frame - 114),
    fps,
    config: { damping: 14, stiffness: 150 },
  });
  const iconScale = interpolate(iconPop, [0, 1], [0.5, 1]);

  const modalPop = spring({
    frame: Math.max(0, frame - 148),
    fps,
    config: { damping: 18, stiffness: 180 },
  });

  const dashFade = interpolate(frame, [208, 224], [0, 1], clamp);

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '64px 110px',
        gap: 72,
      }}
    >
      <div style={{ flex: 1, maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div
          style={{
            display: 'inline-flex',
            alignSelf: 'flex-start',
            padding: '8px 16px',
            borderRadius: 999,
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid rgba(52,211,153,0.35)',
            color: C.mint,
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: 15,
            letterSpacing: 1.5,
          }}
        >
          KOD PWA · LOG MASUK
        </div>
        <div
          style={{
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: 52,
            letterSpacing: -1.5,
            color: C.text,
            lineHeight: 1.12,
          }}
        >
          Jana kod &amp; sahkan dalam PWA
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <StepCard
            num={1}
            title='Jana "Kod Log Masuk PWA" di pelayar'
            desc='Log masuk Google dalam pelayar, buka Tetapan, tekan "Jana Kod" dan salin kod 8 digit.'
            active={activeStep === 1}
          />
          <StepCard
            num={2}
            title="Buka PWA &amp; masukkan kod 8 digit"
            desc='Buka ikon JomSubuh di skrin utama, tampal kod tadi dan tekan "Sahkan Kod".'
            active={activeStep === 2}
          />
          <StepCard
            num={3}
            title="Sedia rekod kehadiran Subuh"
            desc="Akaun kini aktif dalam PWA skrin penuh untuk digunakan setiap pagi."
            active={activeStep === 3}
          />
        </div>
      </div>

      <PhoneHardwareFrame variant="iphone">
        {/* Status bar */}
        <div
          style={{
            height: 46,
            background: isHomeScreen ? 'transparent' : '#090c0b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            color: '#fff',
            fontFamily: inter,
            fontSize: 13,
            fontWeight: 700,
            position: 'relative',
            zIndex: 20,
          }}
        >
          <span>5:48</span>
          <div
            style={{
              width: 112,
              height: 28,
              borderRadius: 999,
              background: '#000',
              border: '1px solid rgba(255,255,255,0.08)',
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              paddingRight: 10,
            }}
          >
            <div
              style={{
                width: 9,
                height: 9,
                borderRadius: 999,
                background: '#111827',
                border: '1px solid #1e293b',
              }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <SignalIcon />
            <WifiIcon />
            <BatteryIcon />
          </div>
        </div>

        {/* Screen Content */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#090c0b' }}>
          {/* Phase 1: Browser Settings -> Kod Log Masuk PWA */}
          {isBrowserSettings && (
            <AbsoluteFill style={{ background: '#090c0b' }}>
              <Img
                src={staticFile('shared/screens/dashboard.png')}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'top center',
                  opacity: 0.32,
                }}
              />
              <AbsoluteFill
                style={{
                  background: 'rgba(0,0,0,0.58)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 18,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    borderRadius: 22,
                    background: '#111615',
                    border: '1px solid rgba(255,255,255,0.14)',
                    padding: 18,
                    boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingBottom: 12,
                      borderBottom: '1px solid rgba(255,255,255,0.08)',
                      marginBottom: 14,
                    }}
                  >
                    <span
                      style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 16, color: '#fff' }}
                    >
                      Tetapan
                    </span>
                    <span style={{ fontSize: 14, color: '#a1a1aa' }}>✕</span>
                  </div>

                  {/* PWA Sign-In Code Box matching SettingsModal.tsx */}
                  <div
                    style={{
                      borderRadius: 16,
                      background: '#090c0b',
                      border: '1px solid rgba(52,211,153,0.35)',
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontFamily: jakarta,
                            fontWeight: 700,
                            fontSize: 14,
                            color: '#fff',
                          }}
                        >
                          Kod Log Masuk PWA
                        </div>
                        <div style={{ fontFamily: inter, fontSize: 11, color: '#a1a1aa', marginTop: 2 }}>
                          Kod 5 minit untuk log masuk aplikasi PWA
                        </div>
                      </div>
                      <div
                        style={{
                          padding: '7px 12px',
                          borderRadius: 9,
                          background: codeGenerated ? 'rgba(16,185,129,0.12)' : C.emerald,
                          border: '1px solid rgba(52,211,153,0.4)',
                          color: codeGenerated ? C.mint : '#042f2e',
                          fontFamily: jakarta,
                          fontWeight: 700,
                          fontSize: 12,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {codeGenerated ? 'Tunggu 30s' : 'Jana Kod'}
                      </div>
                    </div>

                    {codeGenerated && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: '12px 14px',
                          borderRadius: 12,
                          background: '#111615',
                          border: '1px solid rgba(255,255,255,0.1)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: 800,
                              fontSize: 21,
                              letterSpacing: 3.5,
                              color: C.mint,
                            }}
                          >
                            {DEMO_CODE}
                          </div>
                          <div style={{ fontFamily: inter, fontSize: 11, color: '#a1a1aa' }}>
                            Tamat dalam 4:59
                          </div>
                        </div>
                        <div
                          style={{
                            padding: '7px 12px',
                            borderRadius: 8,
                            border: '1px solid rgba(255,255,255,0.14)',
                            background: codeCopied ? 'rgba(16,185,129,0.2)' : 'transparent',
                            color: codeCopied ? C.mint : '#fff',
                            fontFamily: jakarta,
                            fontWeight: 700,
                            fontSize: 12,
                          }}
                        >
                          {codeCopied ? 'Disalin' : 'Salin'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </AbsoluteFill>
            </AbsoluteFill>
          )}

          {/* Phase 2: Home Screen -> Tap JomSubuh Icon */}
          {isHomeScreen && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'radial-gradient(circle at 30% 20%, rgba(16,185,129,0.26), transparent 55%), linear-gradient(180deg, #0d1916 0%, #070b0a 100%)',
                padding: '24px 26px 22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: inter, fontSize: 15, color: C.mint, fontWeight: 600 }}>
                  Subuh · Jumaat
                </div>
                <div
                  style={{
                    fontFamily: jakarta,
                    fontWeight: 800,
                    fontSize: 58,
                    color: '#fff',
                    letterSpacing: -2,
                    lineHeight: 1.05,
                    marginTop: 4,
                  }}
                >
                  05:48
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 20,
                  padding: '0 4px',
                }}
              >
                {Array.from({ length: 7 }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <div
                      style={{
                        width: 58,
                        height: 58,
                        borderRadius: 15,
                        background: 'rgba(255,255,255,0.08)',
                        border: '1px solid rgba(255,255,255,0.06)',
                      }}
                    />
                    <div
                      style={{
                        width: 34,
                        height: 6,
                        borderRadius: 99,
                        background: 'rgba(255,255,255,0.16)',
                      }}
                    />
                  </div>
                ))}

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    transform: `scale(${iconScale})`,
                  }}
                >
                  <div
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 15,
                      boxShadow: '0 10px 26px rgba(16,185,129,0.45)',
                    }}
                  >
                    <Logo size={58} idSuffix="launch-signin" />
                  </div>
                  <span style={{ fontFamily: inter, fontSize: 11.5, fontWeight: 600, color: '#fff' }}>
                    JomSubuh
                  </span>
                </div>
              </div>

              <div
                style={{
                  height: 78,
                  borderRadius: 26,
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-around',
                  padding: '0 14px',
                }}
              >
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: 'rgba(255,255,255,0.12)',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Phase 3: Standalone PWA Redeem Modal matching GoogleSignInButton.tsx */}
          {isPwaRedeem && (
            <AbsoluteFill style={{ background: '#090c0b' }}>
              <Img
                src={staticFile('shared/screens/mobile.png')}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'top center',
                  opacity: 0.35,
                }}
              />
              <AbsoluteFill
                style={{
                  background: 'rgba(0,0,0,0.58)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 18,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    borderRadius: 22,
                    background: '#111615',
                    border: '1px solid rgba(255,255,255,0.15)',
                    padding: 20,
                    transform: `scale(${modalPop})`,
                    boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
                  }}
                >
                  <div style={{ fontFamily: jakarta, fontWeight: 800, fontSize: 17, color: '#fff' }}>
                    Log masuk melalui Safari
                  </div>
                  <div
                    style={{
                      fontFamily: inter,
                      fontSize: 12,
                      color: '#a1a1aa',
                      marginTop: 4,
                      lineHeight: 1.45,
                    }}
                  >
                    Aplikasi PWA menggunakan kod sekali guna daripada pelayar utama anda.
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      fontFamily: inter,
                      fontSize: 12.5,
                      color: '#d4d4d8',
                      lineHeight: 1.6,
                    }}
                  >
                    <div>1. Buka jomsubuh.tech dalam pelayar.</div>
                    <div>2. Buka Tetapan, tekan Kod Log Masuk PWA.</div>
                    <div>3. Masukkan kod 8 digit di bawah.</div>
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      height: 48,
                      borderRadius: 12,
                      background: '#090c0b',
                      border: '1px solid rgba(52,211,153,0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'monospace',
                      fontWeight: 800,
                      fontSize: 22,
                      letterSpacing: 6,
                      color: '#fff',
                    }}
                  >
                    {shownCode || '12345678'}
                  </div>

                  <div
                    style={{
                      marginTop: 14,
                      height: 40,
                      borderRadius: 10,
                      background: C.emerald,
                      color: '#042f2e',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: jakarta,
                      fontWeight: 800,
                      fontSize: 14,
                    }}
                  >
                    Sahkan Kod
                  </div>
                </div>
              </AbsoluteFill>
            </AbsoluteFill>
          )}

          {/* Phase 4: Signed-in Standalone PWA Dashboard */}
          {isDashboard && (
            <AbsoluteFill style={{ opacity: dashFade, background: '#090c0b' }}>
              <Img
                src={staticFile('shared/screens/verified.png')}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center center',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  bottom: 24,
                  padding: '12px 16px',
                  borderRadius: 16,
                  background: 'rgba(9, 12, 11, 0.92)',
                  border: '1px solid rgba(52,211,153,0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    background: C.mint,
                  }}
                />
                <span style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 14, color: '#fff' }}>
                  Sesi PWA aktif. Sedia rekod Subuh
                </span>
              </div>
            </AbsoluteFill>
          )}
        </div>

        <div
          style={{
            height: 24,
            background: '#090c0b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 126,
              height: 4.5,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.55)',
            }}
          />
        </div>

        {/* Taps */}
        <TapPointer x={79} y={45} tapFrame={40} enterFrame={16} />
        <TapPointer x={80} y={55} tapFrame={84} enterFrame={60} />
        <TapPointer x={80} y={58} tapFrame={132} enterFrame={114} />
        <TapPointer x={50} y={66} tapFrame={190} enterFrame={168} />
      </PhoneHardwareFrame>
    </AbsoluteFill>
  );
};
