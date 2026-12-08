import React from 'react';
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  BatteryIcon,
  BookIcon,
  ChevronIcon,
  LockIcon,
  PlusSquareIcon,
  ReloadIcon,
  ShareIosIcon,
  SignalIcon,
  TabsIcon,
  WifiIcon,
} from './OsIcons';
import { C, PhoneHardwareFrame, StepCard, TapPointer, inter, jakarta } from './PhoneHardware';

export const IPhoneSafariScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeStep = frame < 75 ? 1 : frame < 165 ? 2 : 3;
  const sheetOpen = frame >= 92 && frame < 198;
  const addScreenOpen = frame >= 198;

  const sheetY = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 20, stiffness: 170 },
  });
  const modalScale = spring({
    frame: Math.max(0, frame - 198),
    fps,
    config: { damping: 18, stiffness: 180 },
  });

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
          IPHONE · SAFARI
        </div>
        <div
          style={{
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: 54,
            letterSpacing: -1.5,
            color: C.text,
            lineHeight: 1.12,
          }}
        >
          Tambah ke Skrin Utama
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <StepCard
            num={1}
            title="Buka jomsubuh.tech di Safari"
            desc="Pastikan guna pelayar Safari pada iPhone atau iPad."
            active={activeStep === 1}
          />
          <StepCard
            num={2}
            title="Tekan ikon Kongsi (Share) di bawah"
            desc="Ketik ikon kotak dengan anak panah ke atas pada bar Safari."
            active={activeStep === 2}
          />
          <StepCard
            num={3}
            title='Pilih "Add to Home Screen" & "Add"'
            desc="Ikon JomSubuh akan muncul terus pada skrin utama iPhone anda."
            active={activeStep === 3}
          />
        </div>
      </div>

      <PhoneHardwareFrame variant="iphone">
        <div
          style={{
            height: 46,
            background: '#090c0b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            color: '#fff',
            fontFamily: inter,
            fontSize: 13,
            fontWeight: 700,
            position: 'relative',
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

        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#090c0b' }}>
          <Img
            src={staticFile('shots/mobile.png')}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top center',
            }}
          />

          {sheetOpen && (
            <AbsoluteFill style={{ background: 'rgba(0,0,0,0.45)', zIndex: 25 }}>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: '#1c1c1e',
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  padding: '12px 16px 22px',
                  transform: `translateY(${(1 - sheetY) * 340}px)`,
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 4.5,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.22)',
                    margin: '0 auto 14px',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    paddingBottom: 14,
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <Img
                    src={staticFile('icon.svg')}
                    style={{ width: 42, height: 42, borderRadius: 10 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 15, color: '#fff' }}>
                      JomSubuh
                    </div>
                    <div style={{ fontFamily: inter, fontSize: 12, color: '#8e8e93' }}>
                      jomsubuh.tech
                    </div>
                  </div>
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.12)',
                      color: '#8e8e93',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                    }}
                  >
                    ✕
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '14px 8px',
                  }}
                >
                  {[
                    { name: 'AirDrop', bg: '#2c2c2e', fg: '#0a84ff', label: '◎' },
                    { name: 'Messages', bg: '#30d158', fg: '#fff', label: '💬' },
                    { name: 'Mail', bg: '#0a84ff', fg: '#fff', label: '✉' },
                    { name: 'Notes', bg: '#ffd60a', fg: '#1c1c1e', label: '📝' },
                  ].map((app) => (
                    <div
                      key={app.name}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 13,
                          background: app.bg,
                          color: app.fg,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 20,
                        }}
                      >
                        {app.label}
                      </div>
                      <span style={{ fontFamily: inter, fontSize: 11, color: '#d1d1d6' }}>
                        {app.name}
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    borderRadius: 14,
                    background: '#2c2c2e',
                    overflow: 'hidden',
                  }}
                >
                  {[
                    { label: 'Copy', highlight: false },
                    { label: 'Add to Reading List', highlight: false },
                    { label: 'Add to Home Screen', highlight: true },
                  ].map((item, idx) => (
                    <div
                      key={item.label}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 16px',
                        fontFamily: inter,
                        fontSize: 15,
                        fontWeight: item.highlight ? 600 : 400,
                        color: item.highlight ? C.mint : '#fff',
                        background: item.highlight ? 'rgba(16,185,129,0.18)' : 'transparent',
                        borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.08)' : undefined,
                      }}
                    >
                      <span>{item.label}</span>
                      {item.highlight && <PlusSquareIcon color={C.mint} />}
                    </div>
                  ))}
                </div>
              </div>
            </AbsoluteFill>
          )}

          {addScreenOpen && (
            <AbsoluteFill
              style={{
                background: 'rgba(0,0,0,0.62)',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 20,
                zIndex: 30,
              }}
            >
              <div
                style={{
                  width: '100%',
                  borderRadius: 20,
                  background: '#1c1c1e',
                  border: '1px solid rgba(255,255,255,0.1)',
                  padding: 18,
                  transform: `scale(${modalScale})`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 18,
                  }}
                >
                  <span style={{ fontFamily: inter, fontSize: 15, color: C.iosBlue }}>Cancel</span>
                  <span style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 16, color: '#fff' }}>
                    Add to Home Screen
                  </span>
                  <span
                    style={{
                      fontFamily: jakarta,
                      fontWeight: 700,
                      fontSize: 15,
                      color: C.iosBlue,
                    }}
                  >
                    Add
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: 14,
                    borderRadius: 14,
                    background: '#2c2c2e',
                  }}
                >
                  <Img
                    src={staticFile('icon.svg')}
                    style={{ width: 50, height: 50, borderRadius: 12 }}
                  />
                  <div>
                    <div
                      style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 16, color: '#fff' }}
                    >
                      JomSubuh
                    </div>
                    <div style={{ fontFamily: inter, fontSize: 12.5, color: '#8e8e93', marginTop: 2 }}>
                      https://jomsubuh.tech
                    </div>
                  </div>
                </div>
              </div>
            </AbsoluteFill>
          )}
        </div>

        <div
          style={{
            background: 'rgba(24, 24, 27, 0.96)',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            padding: '10px 18px 8px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              height: 36,
              background: '#2c2c2e',
              borderRadius: 11,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 12px',
              color: '#e4e4e7',
              fontFamily: inter,
              fontSize: 13,
            }}
          >
            <span style={{ fontSize: 11, color: '#a1a1aa' }}>AA</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <LockIcon size={11} />
              <span>jomsubuh.tech</span>
            </span>
            <span style={{ color: '#a1a1aa', display: 'flex' }}>
              <ReloadIcon />
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '2px 10px',
              color: C.iosBlue,
            }}
          >
            <ChevronIcon dir="left" />
            <ChevronIcon dir="right" opacity={0.35} />
            <div
              style={{
                padding: '5px 10px',
                borderRadius: 10,
                background: frame >= 80 && frame <= 105 ? 'rgba(52,211,153,0.22)' : 'transparent',
                display: 'flex',
              }}
            >
              <ShareIosIcon color={frame >= 80 && frame <= 105 ? C.mint : C.iosBlue} />
            </div>
            <BookIcon />
            <TabsIcon />
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 2 }}>
            <div
              style={{
                width: 126,
                height: 4.5,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.55)',
              }}
            />
          </div>
        </div>

        <TapPointer x={50} y={93} tapFrame={88} enterFrame={54} />
        <TapPointer x={50} y={84} tapFrame={178} enterFrame={140} />
        <TapPointer x={84} y={40} tapFrame={228} enterFrame={204} />
      </PhoneHardwareFrame>
    </AbsoluteFill>
  );
};
