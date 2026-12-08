import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { AndroidChromeScene } from './scenes/AndroidChromeScene';
import { IPhoneSafariScene } from './scenes/IPhoneSafariScene';
import { LaunchSignInScene } from './scenes/LaunchSignInScene';
import { Logo } from '../shared/components/Logo';
import { Background, ProgressBar, Scene } from '../shared/components/Scene';
import { C, inter, jakarta } from '../shared/theme';

export const INSTALL_PWA_DURATION_FRAMES = 834;

const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const scale = interpolate(pop, [0, 1], [0.9, 1]);

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center', transform: `scale(${scale})` }}>
        <div
          style={{
            width: 120,
            height: 120,
            borderRadius: 30,
            boxShadow: '0 24px 70px rgba(16,185,129,0.28)',
            margin: '0 auto',
          }}
        >
          <Logo size={120} idSuffix="install-intro" />
        </div>
        <div
          style={{
            fontFamily: jakarta,
            fontWeight: 800,
            fontSize: 64,
            letterSpacing: -2,
            color: C.text,
            marginTop: 28,
          }}
        >
          Cara Pasang &amp; Log Masuk <span style={{ color: C.mint }}>JomSubuh</span>
        </div>
        <div
          style={{
            fontFamily: inter,
            fontSize: 24,
            fontWeight: 500,
            color: C.muted,
            marginTop: 12,
          }}
        >
          Pasang PWA dari pelayar, buka aplikasi, dan log masuk Google sekali sahaja
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const InstallPwa: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Background variant="install" />
      <ProgressBar height={4} />

      <Sequence from={0} durationInFrames={54} name="Intro">
        <Scene duration={54}>
          <Intro />
        </Scene>
      </Sequence>

      <Sequence from={54} durationInFrames={255} name="AndroidChrome">
        <Scene duration={255}>
          <AndroidChromeScene />
        </Scene>
      </Sequence>

      <Sequence from={309} durationInFrames={255} name="iPhoneSafari">
        <Scene duration={255}>
          <IPhoneSafariScene />
        </Scene>
      </Sequence>

      <Sequence from={564} durationInFrames={270} name="LaunchAndSignIn">
        <Scene duration={270}>
          <LaunchSignInScene />
        </Scene>
      </Sequence>

      {/* Audio cues */}
      <Sequence from={0} durationInFrames={50} name="Intro chime">
        <Audio src={staticFile('shared/audio/chime.wav')} volume={0.35} />
      </Sequence>
      <Sequence from={142} durationInFrames={12} name="Android menu click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={232} durationInFrames={12} name="Android install click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={282} durationInFrames={12} name="Android confirm click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={397} durationInFrames={12} name="iOS share click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={487} durationInFrames={12} name="iOS add-home click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={537} durationInFrames={12} name="iOS add click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={604} durationInFrames={12} name="Generate PWA code click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={648} durationInFrames={12} name="Copy PWA code click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={696} durationInFrames={12} name="Launch PWA icon click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={754} durationInFrames={12} name="Verify PWA code click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.65} />
      </Sequence>
      <Sequence from={772} durationInFrames={60} name="Ready chime">
        <Audio src={staticFile('shared/audio/chime.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
