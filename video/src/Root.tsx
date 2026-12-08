import React from 'react';
import { Composition } from 'remotion';
import { Promo, PROMO_DURATION_FRAMES } from './promo/Promo';
import { INSTALL_PWA_DURATION_FRAMES } from './install-pwa/InstallPwa';

export const RemotionRoot = () => (
  <>
    <Composition
      id="JomSubuhTutorial"
      lazyComponent={() =>
        import('./tutorial/Tutorial').then((m) => ({ default: m.Tutorial })) as Promise<{
          default: React.ComponentType<Record<string, unknown>>;
        }>
      }
      durationInFrames={540}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="JomSubuhInstallPwa"
      lazyComponent={() =>
        import('./install-pwa/InstallPwa').then((m) => ({ default: m.InstallPwa })) as Promise<{
          default: React.ComponentType<Record<string, unknown>>;
        }>
      }
      durationInFrames={INSTALL_PWA_DURATION_FRAMES}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="JomSubuhPromo"
      component={Promo}
      durationInFrames={PROMO_DURATION_FRAMES}
      fps={30}
      width={1920}
      height={1080}
    />
    <Composition
      id="JomSubuhPromoVertical"
      component={Promo}
      durationInFrames={PROMO_DURATION_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);
