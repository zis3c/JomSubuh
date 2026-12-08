import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import {
  CameraIrisScene,
  ClockRingScene,
  DawnCrescentScene,
  RadarRingsScene,
  RuleBuildScene,
  ShapeOrbitsScene,
  SplitBrandScene,
} from './scenes/ShapeScenes';
import {
  CenterPhoneFlowScene,
  ClosingEclipseScene,
  SlidingPillsScene,
} from './scenes/CenterFlow';
import { ShapeWipeHit } from './components/ShapeWipeHit';
import { BAR, BEAT, COLORS } from '../shared/theme';

export const PROMO_DURATION_FRAMES = 20 * BAR; // 1200 frames = 40.0s @ 30fps (120 BPM)

export const Promo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark }}>
      <Audio src={staticFile('promo/audio/jomsubuh-instrumental.mp3')} volume={1} />

      {/* Bars 0..2 (0..120): Dawn Crescent Eclipse Morph */}
      <Sequence from={0} durationInFrames={2 * BAR}>
        <DawnCrescentScene />
      </Sequence>

      {/* Bars 2..4 (120..240): Split-Screen Wipe -> Emerald Brand Stamp */}
      <Sequence from={2 * BAR} durationInFrames={2 * BAR}>
        <SplitBrandScene />
      </Sequence>

      {/* Bar 4..5 (240..300): Asymmetric Floating Geometric Shapes */}
      <Sequence from={4 * BAR} durationInFrames={BAR}>
        <ShapeOrbitsScene />
      </Sequence>

      {/* Bar 5..6 (300..360): Woodblock Percussive Build-Up */}
      <Sequence from={5 * BAR} durationInFrames={BAR}>
        <RuleBuildScene />
      </Sequence>

      {/* Bars 6..8 (360..480): Rule 1 — Giant Kinetic Clock Arc */}
      <Sequence from={6 * BAR} durationInFrames={2 * BAR}>
        <ClockRingScene />
      </Sequence>

      {/* Bars 8..10 (480..600): Rule 2 — Expanding Concentric Radar Rings */}
      <Sequence from={8 * BAR} durationInFrames={2 * BAR}>
        <RadarRingsScene />
      </Sequence>

      {/* Bars 10..12 (600..720): Rule 3 — Mechanical Camera Aperture */}
      <Sequence from={10 * BAR} durationInFrames={2 * BAR}>
        <CameraIrisScene />
      </Sequence>

      {/* Bar 12..13 (720..780): 4-Beat Geometric Mask Wipe Burst */}
      <Sequence from={12 * BAR} durationInFrames={BEAT}>
        <ShapeWipeHit word="Tepat." bg={COLORS.bgLight} fg={COLORS.textDark} wipe="circle" />
      </Sequence>
      <Sequence from={12 * BAR + BEAT} durationInFrames={BEAT}>
        <ShapeWipeHit word="Jujur." bg={COLORS.bgDark} fg={COLORS.textLight} wipe="vertical" />
      </Sequence>
      <Sequence from={12 * BAR + 2 * BEAT} durationInFrames={BEAT}>
        <ShapeWipeHit word="Peribadi." bg={COLORS.emerald} fg={COLORS.emeraldInk} wipe="horizontal" />
      </Sequence>
      <Sequence from={12 * BAR + 3 * BEAT} durationInFrames={BEAT}>
        <ShapeWipeHit word="Ringkas." bg={COLORS.bgLight} fg={COLORS.emeraldDeep} wipe="pill" />
      </Sequence>

      {/* Bars 13..16 (780..960): Center-Stage Floating Phone -> Verified -> Streak Mosaic */}
      <Sequence from={13 * BAR} durationInFrames={3 * BAR}>
        <CenterPhoneFlowScene />
      </Sequence>

      {/* Bars 16..18 (960..1080): Alternating Sliding Benefit Stadium Pills */}
      <Sequence from={16 * BAR} durationInFrames={2 * BAR}>
        <SlidingPillsScene />
      </Sequence>

      {/* Bars 18..20 (1080..1200): Crescent Eclipse Closing Lockup */}
      <Sequence from={18 * BAR} durationInFrames={2 * BAR}>
        <ClosingEclipseScene />
      </Sequence>
    </AbsoluteFill>
  );
};
