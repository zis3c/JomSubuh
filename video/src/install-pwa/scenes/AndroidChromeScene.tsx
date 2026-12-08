import React from 'react';
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  BatteryIcon,
  ChevronIcon,
  InstallPhoneIcon,
  LockIcon,
  MoreVertIcon,
  ReloadIcon,
  SignalIcon,
  WifiIcon,
} from '../components/OsIcons';
import { Logo } from '../../shared/components/Logo';
import { PhoneHardwareFrame, StepCard, TapPointer } from '../components/PhoneHardware';
import { C, inter, jakarta } from '../../shared/theme';

export const AndroidChromeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeStep = frame < 75 ? 1 : frame < 165 ? 2 : 3;
  const menuOpen = frame >= 92 && frame < 195;
  const dialogOpen = frame >= 195;

  const menuScale = spring({
    frame: Math.max(0, frame - 92),
    fps,
    config: { damping: 18, stiffness: 200 },
  });
  const dialogScale = spring({
    frame: Math.max(0, frame - 195),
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
          ANDROID · CHROME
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
          Pasang terus dari Chrome
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <StepCard
            num={1}
            title="Buka jomsubuh.tech"
            desc="Layari laman rasmi JomSubuh menggunakan pelayar Google Chrome."
            active={activeStep === 1}
          />
          <StepCard
            num={2}
            title="Tekan ikon menu tiga titik (⋮)"
            desc="Ketik menu di penjuru kanan atas bar alamat Chrome."
            active={activeStep === 2}
          />
          <StepCard
            num={3}
            title='Pilih "Install app" & tekan "Install"'
            desc="Aplikasi akan dipasang terus ke skrin utama dalam beberapa saat."
            active={activeStep === 3}
          />
        </div>
      </div>

      <PhoneHardwareFrame variant="android">
        <div
          style={{
            height: 36,
            background: '#1c1d20',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 20px',
            color: '#e4e4e7',
            fontFamily: inter,
            fontSize: 12,
            fontWeight: 600,
            position: 'relative',
          }}
        >
          <span>05:48</span>
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: 999,
              background: '#040505',
              border: '1.5px solid #27272a',
              position: 'absolute',
              left: '50%',
              transform: 'translateX(-50%)',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <WifiIcon />
            <SignalIcon />
            <BatteryIcon />
          </div>
        </div>

        <div
          style={{
            height: 58,
            background: '#202124',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
            gap: 10,
          }}
        >
          <div
            style={{
              flex: 1,
              height: 38,
              background: '#303134',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              padding: '0 14px',
              gap: 8,
              color: '#e8eaed',
              fontFamily: inter,
              fontSize: 13.5,
            }}
          >
            <span style={{ color: '#9aa0a6', display: 'flex' }}>
              <LockIcon size={13} />
            </span>
            <span>jomsubuh.tech</span>
          </div>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              border: '1.8px solid #e8eaed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: inter,
              fontSize: 11,
              fontWeight: 700,
              color: '#e8eaed',
            }}
          >
            1
          </div>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#e8eaed',
              background: frame >= 82 && frame <= 102 ? 'rgba(52,211,153,0.22)' : 'transparent',
            }}
          >
            <MoreVertIcon />
          </div>
        </div>

        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#090c0b' }}>
          <Img
            src={staticFile('shared/screens/mobile.png')}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'top center',
            }}
          />

          {menuOpen && (
            <div
              style={{
                position: 'absolute',
                top: 6,
                right: 10,
                width: 256,
                borderRadius: 18,
                background: '#28292c',
                border: '1px solid rgba(255,255,255,0.08)',
                boxShadow: '0 20px 55px rgba(0,0,0,0.78)',
                overflow: 'hidden',
                transform: `scale(${menuScale})`,
                transformOrigin: 'top right',
                zIndex: 25,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  padding: '12px 10px',
                  borderBottom: '1px solid rgba(255,255,255,0.08)',
                  color: '#e8eaed',
                }}
              >
                <ChevronIcon dir="right" />
                <span style={{ fontSize: 16 }}>☆</span>
                <span style={{ fontSize: 16 }}>ⓘ</span>
                <ReloadIcon />
              </div>

              <div style={{ padding: '6px 0' }}>
                {[
                  { label: 'New tab', highlight: false },
                  { label: 'Bookmarks', highlight: false },
                  { label: 'Install app', highlight: true },
                  { label: 'Share...', highlight: false },
                  { label: 'Desktop site', highlight: false },
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '11px 16px',
                      fontFamily: inter,
                      fontSize: 14.5,
                      fontWeight: item.highlight ? 700 : 500,
                      color: item.highlight ? C.mint : '#e8eaed',
                      background: item.highlight ? 'rgba(16,185,129,0.18)' : 'transparent',
                    }}
                  >
                    <span style={{ width: 20, display: 'flex', justifyContent: 'center' }}>
                      {item.highlight ? <InstallPhoneIcon color={C.mint} /> : '•'}
                    </span>
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {dialogOpen && (
            <AbsoluteFill
              style={{
                background: 'rgba(0,0,0,0.62)',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                zIndex: 30,
              }}
            >
              <div
                style={{
                  width: '100%',
                  borderRadius: 26,
                  background: '#28292c',
                  border: '1px solid rgba(255,255,255,0.08)',
                  padding: 22,
                  boxShadow: '0 24px 60px rgba(0,0,0,0.7)',
                  transform: `scale(${dialogScale})`,
                }}
              >
                <div
                  style={{
                    fontFamily: jakarta,
                    fontWeight: 700,
                    fontSize: 19,
                    color: '#e8eaed',
                    marginBottom: 16,
                  }}
                >
                  Install app
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <Logo size={48} idSuffix="android-install" />
                  <div>
                    <div
                      style={{ fontFamily: jakarta, fontWeight: 700, fontSize: 16, color: '#fff' }}
                    >
                      JomSubuh
                    </div>
                    <div style={{ fontFamily: inter, fontSize: 12.5, color: '#9aa0a6' }}>
                      jomsubuh.tech
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: 10,
                    marginTop: 22,
                    fontFamily: jakarta,
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  <span style={{ color: C.mint, padding: '9px 14px' }}>Cancel</span>
                  <span
                    style={{
                      background: C.emerald,
                      color: '#042f2e',
                      padding: '9px 20px',
                      borderRadius: 999,
                    }}
                  >
                    Install
                  </span>
                </div>
              </div>
            </AbsoluteFill>
          )}
        </div>

        <div
          style={{
            height: 22,
            background: '#090c0b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: 112,
              height: 4,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.45)',
            }}
          />
        </div>

        <TapPointer x={91} y={8} tapFrame={88} enterFrame={54} />
        <TapPointer x={68} y={32} tapFrame={178} enterFrame={140} />
        <TapPointer x={79} y={59} tapFrame={228} enterFrame={204} />
      </PhoneHardwareFrame>
    </AbsoluteFill>
  );
};
