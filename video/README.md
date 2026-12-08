# JomSubuh videos

Remotion source for the JomSubuh tutorial, PWA install guide, and promo videos. Published videos are served from the main site at https://jomsubuh.tech.

## Structure

```text
video/
├── src/
│   ├── tutorial/       # JomSubuhTutorial (18s, 1920x1080)
│   ├── install-pwa/    # JomSubuhInstallPwa (27.8s, 1920x1080)
│   └── promo/          # JomSubuhPromo and JomSubuhPromoVertical (40s)
├── public/
│   ├── audio/          # Music, click, and chime assets used by the compositions
│   └── shots/          # App screenshots captured from the demo build
├── scripts/            # capture.mjs, demo-checkin.mjs, make_audio.py
├── previews/           # GIF previews used by the root README
├── thumbnails/         # End-scene JPGs for video thumbnails
├── out/                # Generated promo renders (gitignored)
└── node_modules/       # Installed dependencies (gitignored)
```

Source, previews, and thumbnails are tracked in Git. `out/` and `node_modules/` are generated and ignored.

## Published outputs

| Composition | Output |
| :--- | :--- |
| `JomSubuhTutorial` | `../public/videos/tutorial/jomsubuh-tutorial.mp4` |
| `JomSubuhInstallPwa` | `../public/videos/install-pwa/jomsubuh-install-pwa.mp4` |
| `JomSubuhPromo` | `out/jomsubuh-promo.mp4` |
| `JomSubuhPromoVertical` | `out/jomsubuh-promo-vertical.mp4` |

The matching poster JPGs live next to the published MP4s in `public/videos/<name>/`.

## Render

```powershell
npm install
npm run render
npm run render:install-pwa
npm run render:promo
npm run render:promo-vertical
```

## Thumbnails

Extract a fully visible end-scene frame from each published video:

```powershell
npm run thumbnail:tutorial
npm run thumbnail:install-pwa
```

Outputs:

- `thumbnails/jomsubuh-tutorial-end.jpg`
- `thumbnails/jomsubuh-install-pwa-end.jpg`

The commands require `ffmpeg` on `PATH`. Both JPGs are 1920x1080, so they can be used directly as 16:9 thumbnails.

## Preview GIFs

`previews/` contains the GIFs linked from the root README. They are documentation assets and are not deployed to the site.

## Recapture screenshots

The screenshots in `public/shots/` were captured from the running dev app with demo data and mocked API responses. To recapture:

1. Start the frontend at `http://localhost:5173`.
2. Run `node scripts/capture.mjs` from this folder.
3. Re-render the video.

The capture script uses a demo user (`Jemaah Demo`) and a demo mosque (`Masjid Demo`). It does not use real user data.

## Notes

- The camera preview is a stylized illustration used for the demo, not a real mosque photo.
- The tutorial uses click cues and a short verification chime, with no background music. Edit `src/tutorial/Tutorial.tsx` to change them.
- Remotion is free for individuals and small teams. Check the Remotion license before commercial use.
