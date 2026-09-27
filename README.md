# Marketing — 3D video ads for your own apps

Point it at any app or website project on this Mac, describe the ad, and get a
1080x1920 video for Reels, Shorts and TikTok: a 3D world the camera flies
through, your app on a real 3D phone, your features as glossy 3D icons, a voice
and a soundtrack. **Free and offline** — no model, no API key, no stock media.

## Quick start

```bash
npm install
npm run setup:marketing   # once: Kokoro voice + soundtrack engine, ~450MB in vendor/
npm run doctor            # checks ffmpeg, Chrome, the voice engine, Flutter, adb
npm run dev               # → http://localhost:5173
```

`npm run smoke:ad -- "/path/to/project" --stills` scans a project, drafts a
storyboard and draws a still of every scene, without the browser.

### Using it from a phone

```bash
npm run dev               # leave this running
npm run phone             # prints an https://….trycloudflare.com URL
```

Everything still runs on this Mac, so it must be awake with `npm run dev`
running. The folder browser in the tab exists for this case: the Finder dialog
would open on the Mac, not the phone.

## How an ad is made

```
choose folder → scan → capture → brief → storyboard (editable) → preview stills → render → final.mp4
```

**The scan only reads the project.** Name and description come from app.json,
package.json, pubspec.yaml, Info.plist, strings.xml or the README; the icon from
what the app declares; brand colours from theme files (hex and Flutter's
`0xFF…`); the display font from the project's own files. Pictures are taken
fairly from every folder, with launcher art, build output and test goldens left
out.

**Capture, for projects without screenshots.** Everything lands in the ad's own
folder; the project is run, never edited.

- *Website or web app* — a URL, the project's own web build, `npm run dev`, or a
  Flutter web build made into the ad's folder. Chrome opens it at the size an
  iPhone gives an app (430x839pt at 3x), saves every screen it can reach by
  following links or tapping through tabs, and records a scroll. Apps that ask
  for a location are told they are in London.
- *iOS Simulator / Android* — screenshots and recordings while you tap through
  the app. Needs Xcode or adb.
- *Upload* — drop screenshots or screen recordings on the tab.

**The storyboard is drafted, not generated.** Copy comes from the project's own
description and from the brief, which can set it directly:

```
hook: Never miss a drying day
problem: Caught out by the rain again?
solution: Know exactly when to hang it out
feature: Rain warnings before it lands
tagline: Hang it out at the right time
```

Every word, picture, mood and colour is editable before rendering.

**Each ad gets its own 3D world** (`server/src/marketing/template/`), chosen
from what the app is about and laid out from a per-ad seed, so no two ads look
alike:

- *Sky* (`sky-world.js`, `atmosphere.js`, `cloth.js`) for outdoor apps: a
  physically based sky with procedural cumulus that casts moving shadows on the
  meadow, sunlight and sky light that match it, photographed grass, wood, bark
  and fabric (`assets/textures`, CC0), swaying grass and wildflowers, and — for
  laundry — washing that is simulated as cloth, pinned at its pegs and blown by
  gusting wind.
- *Studio* (`studio-world.js`) for everything else: a product-photography set —
  a seamless cove in a tint of the brand, a soft key light with real shadows,
  a coloured rim, studio reflections, a still life of glossy, satin and chrome
  objects on plinths to either side of each shot, one of the app's own feature
  icons as each scene's hero piece, and dust drifting in the light. Outdoor
  apps without a clothesline get a lone tree as the subject instead.

Every frame goes through a lens: ambient occlusion, depth of field focused on
the subject of the shot, a glow on real highlights, a colour grade and a slight
handheld drift. Feature tiles, the app icon and the phone stay pin-sharp.
Each scene sets the world's mood (clear, overcast, rain, golden hour, night) and
the camera glides between scenes instead of cutting. Scene kinds: hero,
statement, carousel, wall, device (a real 3D phone playing captures and
recordings, with an iOS status bar), features, icons (a 3D tile per feature)
and the end card with the stores' official badges.

**Only the availability you type is ever named**, and only those stores' badges
are shown (`assets/badges/`, unmodified, per Apple's and Google's rules).

**Sound.** Kokoro (Apache-2.0) reads the voiceover. The soundtrack is synthesised
per ad by `server/scripts/ad-music.py` — four moods, 120 BPM, every scene
boundary on a beat. Nothing is licensed, so nothing can be claimed. A
voice-only version is written alongside, for posting over a trending sound.

**Rendering.** Headless Chrome draws each frame on the GPU, about 0.3s a frame
here for the sky world: a 25-second ad in about 5 minutes, about 9 with motion
blur. Open an
ad's `output/ad-*/render/index.html?t=12` in Chrome (started with
`--allow-file-access-from-files`) to scrub it by hand.

## Layout

```
server/src/
  index.ts             API on 127.0.0.1:8788
  routes/marketing.ts  REST + SSE progress
  marketing/
    scan.ts            reads a project folder
    capture.ts         web, simulator, Android and upload captures
    plan.ts            drafts and sanitises storyboards; picks the world
    audio.ts           voice (Kokoro) and soundtrack; the timeline
    render.ts          prepares assets, drives Chrome, encodes
    job.ts, store.ts   the ad lifecycle, one folder per ad in output/
    template/          the page Chrome renders: ad.js (scenes and text), world3d.js (camera,
                       moods, lens, props), sky-world.js, atmosphere.js, cloth.js,
                       studio-world.js, phone3d.js, common3d.js
server/scripts/        ad-voice.py, ad-music.py
web/src/screens/       Marketing.tsx and marketing/*
assets/                display fonts (SIL OFL), store badges, photographed textures (CC0)
```
