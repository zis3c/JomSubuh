# JomSubuh videos

Remotion source for three videos: the Subuh check-in tutorial, the PWA install guide, and the promo. Published videos are served from the main site at https://jomsubuh.tech.

## Structure

Every video has its own folder in `src/` and in `exports/`. Each composition folder uses an entry file plus `scenes/` and `components/` when needed. Assets used by more than one video live in `public/shared/`.

```text
video/
├── src/
│   ├── tutorial/          JomSubuhTutorial (18s, 1920x1080)
│   ├── install-pwa/       JomSubuhInstallPwa (27.8s, 1920x1080)
│   ├── promo/             JomSubuhPromo and JomSubuhPromoVertical (40s)
│   └── shared/            Theme, logo, and scene helpers used by all videos
├── public/                Assets Remotion bundles into renders
│   ├── shared/
│   │   ├── screens/       App screenshots (tutorial and install-pwa)
│   │   └── audio/         click.wav and chime.wav (tutorial and install-pwa)
│   └── promo/audio/       Promo music
├── exports/               Per-video outputs that are not served by the site
│   ├── tutorial/          thumbnail.jpg, preview.gif
│   ├── install-pwa/       thumbnail.jpg, preview.gif
│   └── promo/             thumbnail.jpg, thumbnail-vertical.jpg, promo MP4s (MP4s gitignored)
├── archive/               Unused assets kept for reference, not bundled into renders
├── scripts/               capture.mjs, demo-checkin.mjs, make_audio.py
└── node_modules/          Installed dependencies (gitignored)
```

Published tutorial and install MP4s with their posters live in `../public/videos/<name>/` so the site can serve them.

## Which asset belongs to which video

| Asset | Used by |
| :--- | :--- |
| `public/shared/screens/landing.png`, `checkin.png` | tutorial |
| `public/shared/screens/dashboard.png`, `verified.png` | tutorial and install-pwa |
| `public/shared/screens/mobile.png` | install-pwa |
| `public/shared/audio/click.wav`, `chime.wav` | tutorial and install-pwa |
| `public/promo/audio/jomsubuh-instrumental.mp3` | promo |

## Render

```powershell
npm install
npm run render:tutorial
npm run render:install-pwa
npm run render:promo
npm run render:promo-vertical
```

| Composition | Output |
| :--- | :--- |
| `JomSubuhTutorial` | `../public/videos/tutorial/jomsubuh-tutorial.mp4` |
| `JomSubuhInstallPwa` | `../public/videos/install-pwa/jomsubuh-install-pwa.mp4` |
| `JomSubuhPromo` | `exports/promo/jomsubuh-promo.mp4` |
| `JomSubuhPromoVertical` | `exports/promo/jomsubuh-promo-vertical.mp4` |

Poster JPGs for the first two live next to their MP4 in `public/videos/<name>/`.

## Thumbnails

Each command writes a fully visible end-scene frame into `exports/<name>/`:

```powershell
npm run thumbnail:tutorial
npm run thumbnail:install-pwa
npm run thumbnail:promo
npm run thumbnail:promo-vertical
```

The tutorial and install-pwa commands extract a frame with `ffmpeg`, which must be on `PATH`. Update their `-ss` values if the video duration changes. The promo commands render frame 1170 directly with Remotion. Landscape JPGs are 1920x1080 and the vertical promo JPG is 1080x1920.

## Preview GIFs

`exports/tutorial/preview.gif` and `exports/install-pwa/preview.gif` are linked from the root README. They are documentation assets and are not deployed to the site.

## Recapture screenshots

The screenshots in `public/shared/screens/` were captured from the running dev app with demo data and mocked API responses. To recapture:

1. Start the frontend at `http://localhost:5173`.
2. Run `node scripts/capture.mjs` from this folder.
3. Re-render the affected videos.

The capture script uses a demo user (`Jemaah Demo`) and a demo mosque (`Masjid Demo`). It does not use real user data.

## Notes

- The camera preview is a stylized illustration used for the demo, not a real mosque photo.
- The tutorial and install guide use click cues and a short chime, with no background music. Edit `src/tutorial/Tutorial.tsx` or `src/install-pwa/InstallPwa.tsx` to change them.
- `make_audio.py` writes click.wav and chime.wav to `public/shared/audio/` and the unused extras to `archive/audio/`.
- Remotion is free for individuals and small teams. Check the Remotion license before commercial use.
