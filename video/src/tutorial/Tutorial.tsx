import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { Background, ProgressBar, Scene } from '../shared/components/Scene';
import { C } from '../shared/theme';
import { CHECKIN_CLICK, DASHBOARD_CLICK } from './layout';
import { IntroScene } from './scenes/IntroScene';
import { TutorialStepScene } from './scenes/TutorialStepScene';

export const Tutorial: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      <Background variant="tutorial" />
      <ProgressBar height={3} />

      <Sequence from={0} durationInFrames={54} name="Intro">
        <Scene duration={54}>
          <IntroScene />
        </Scene>
      </Sequence>

      <Sequence from={54} durationInFrames={105} name="Step1_Landing">
        <Scene duration={105}>
          <TutorialStepScene
            image="shared/screens/landing.png"
            step={1}
            label="Log masuk Google & kesan lokasi"
            duration={105}
          />
        </Scene>
      </Sequence>

      <Sequence from={159} durationInFrames={135} name="Step2_Dashboard">
        <Scene duration={135}>
          <TutorialStepScene
            image="shared/screens/dashboard.png"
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
            image="shared/screens/checkin.png"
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
            image="shared/screens/verified.png"
            step={4}
            label="Rekod disahkan & streak dikemas kini"
            duration={126}
          />
        </Scene>
      </Sequence>

      <Sequence from={0} durationInFrames={50} name="Intro chime">
        <Audio src={staticFile('shared/audio/chime.wav')} volume={0.35} />
      </Sequence>
      <Sequence from={245} durationInFrames={12} name="Dashboard click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={372} durationInFrames={12} name="Check-in click">
        <Audio src={staticFile('shared/audio/click.wav')} volume={0.7} />
      </Sequence>
      <Sequence from={414} durationInFrames={60} name="Verified chime">
        <Audio src={staticFile('shared/audio/chime.wav')} volume={0.45} />
      </Sequence>
    </AbsoluteFill>
  );
};
