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
- *Maths* (`maths-world.js`) for maths apps: a graph-paper night. A mirror
  floor ruled like squared paper runs to a glowing horizon, and one sum is
  worked out on it in extruded type. `x² = 25` drops onto the grid and the
  tempting `x = 5` is struck out; a viewfinder snaps it and both answers light
  up; rings and solids circle the phone; a staircase rises with a line of
  working on each step and a ball of light climbs it; and the end card stands
  in front of the parabola that crosses its axis twice. The camera flies up
  and over from one place to the next. The type is the bundled display face,
  turned into outlines on the server (`opentype.js`), so it still needs no
  network.
- *Table* (`table-world.js`) for apps about shared money: a long wooden table
  at a beach shack after dinner, shot like a tabletop commercial —
  photographed wood, candlelight that flickers and casts real shadows, glass
  and ceramic, a string of bulbs out of focus against the dusk. Every problem
  happens on the table and is cleared from it: the bill arrives in its holder
  and its total is ringed in red; sticky-note IOUs and loose change pile up;
  the last notes are swept off as the phone arrives; four friends' coasters
  owe each other five payments, which become two; and place cards stand up, a
  name each. The camera tracks along the table like a slider shot. The table
  is in Goa and its bill in rupees unless the ad is for Britain (the *UK*
  chip, or a brief that says so): then it is on Brighton seafront, in pounds,
  with British names on the notes, coasters and cards.
- *Office* (`office-world.js`) for a company selling its services: one wall of
  a studio at night. A split-flap board, the kind railway stations had, hangs
  over a desk under a spot; a monitor on the desk shows the company's real
  work, a lamp burns warm, and the wall glows in the brand's colour. The board
  says whatever each scene's `labels` are — a row a label, `!` for the accent,
  a lone `/` to flip to a second message — and every flap turns through the
  alphabet to its letter. The pictures on the monitor are the ones the
  statement and icons scenes carry: a statement with pictures and no labels
  is shot on the monitor instead of the board, showing its own pictures in
  turn, and a picture on the end scene is the company's website, left on the
  screen above the end card. The board hangs high enough that it and the desk
  are never half in each other's shots.
- *Gallery* (`gallery-world.js`) for showing a company's best work: one long
  wall of a gallery at night. Every scene between the hook and the end card
  is an exhibit — a tall lightbox on a plinth under its own spot, a museum
  label beside it — and the camera walks from one to the next. A website is
  shown as a phone shows it, scrolled down the live page (a capture more than
  three times as tall as it is wide); an app turns through its App Store
  screenshots; a square picture is the product's icon, shown beside its name
  in the headline. A scene with no pictures is an empty exhibit, kept for the
  viewer. The hook opens on the gallery dark and the lights come on down the
  wall one by one; an empty exhibit's light comes on in its own scene.
- *Street* (`street-world.js`) for a service sold to local businesses: a
  British high street after closing time, in the rain — heritage shopfronts
  with gold-lettered fascias, brick above, lamp posts, a wet road with double
  yellow lines that holds the lights. Each scene between the hook and the end
  card is a shop, on alternate sides of the street, its first label the
  fascia; the camera crosses the road to each, turning through the length of
  the street on the way (a shot's `turn`). In the window, behind rain on the
  glass, a portrait display scrolls a live page or turns through store
  screenshots. A shop with no pictures is the viewer's own: a paper price tag
  (its next labels) swings in the window, and on the end card its neon OPEN
  sign strikes, the card on the door turns from CLOSED to OPEN and the bell
  rings.
- *Bedroom* (`bedroom-world.js`, `shadow-hands.js`) for Shadow Duel, the
  hand-shadow puppet game: a bedroom at night lit by one low lamp. Each
  scene's first label names one of the game's puppets; a pair of 3D hands,
  built round the 21 joints the game's own hand rig solves for that pose (its
  C# ported number for number, its puppet library converted to JSON), casts
  the real shadow on the wall. The shadow then comes out of the wall as the
  game's own animal (black and flat, filling out and taking its colours) and
  the camera holds on the shadow until it does, then follows it (a shot's
  `hold` and `arrive`), framing it from its measured size. Animals stay in the
  room; a scene labelled `zoo` brings in the rest under the big light. The
  furniture, textures, animals and their calls are the game's, staged by the
  ad into `captures/bedroom/` and `captures/sounds/`; `gltf-specgloss.js`
  reads the older Sketchfab materials three.js no longer does.

Every frame goes through a lens: ambient occlusion, depth of field focused on
the subject of the shot, a glow on real highlights, a colour grade and a slight
handheld drift. Feature tiles, the app icon and the phone stay pin-sharp.
Each scene sets the world's mood (clear, overcast, rain, golden hour, night) and
the camera glides between scenes instead of cutting. Scene kinds: hero,
statement, carousel, wall, device (a real 3D phone playing captures and
recordings, with an iOS status bar), features, icons (a 3D tile per feature)
and the end card with the stores' official badges.

**Everything to be read stays in the middle of the frame.** Phones are taller
than 9:16, and the apps fill their height by cropping the sides of a 9:16
video: about 886 of its 1080 pixels are left on a 9:19.5 screen. Headlines,
captions and rows keep inside the middle 840 (`SAFE` in `ad.js`) and start
below the apps' top bar (`TOP`, 240), and a world's camera should keep what
matters inside that box too: a whole object or none of it.

**The end card clears the apps' own furniture.** TikTok, Reels and Shorts lay
a caption and buttons over about the bottom quarter and the right-hand edge of
the frame, so the end card's name, button and store badge sit above and inside
them.

**Only the availability you type is ever named**, and only those stores' badges
are shown (`assets/badges/`, unmodified, per Apple's and Google's rules).

**Sound.** Kokoro (Apache-2.0) reads the voiceover. The soundtrack is written
for each ad by `server/scripts/ad-music.py` — nothing is licensed, so nothing
can be claimed. A mood is a family (Luxe, Desi, Upbeat, Pulse, Café, Gallery, Lo-fi, Whimsy, Calm),
not a track: the key, chords, melody, drum pattern and instruments come from the
ad's own seed, so no two ads share a piece, and *Auto* picks the family from
the ad's world and type. It is scored to the picture at 120 BPM, with every
scene boundary on a beat: a sparse opening, the full beat over the app, a
breakdown under a statement, a peak before the end card; the tone darkens
with the world's mood; and a world can name its own moments to be played — a
hit where something lands, a shutter, where the beat drops, a rising note for
each step of a climb, and for a world of real things their sounds: paper, a
note slapped down, coins and glass, a marker, a till, a split-flap board
turning and the chime before an announcement. Café is played by
hand — nylon guitar, electric piano, double bass, shaker, rim clicks and
finger snaps, with brushes in place of the whooshes and booms. Gallery is a
piano, a string section and a cello in a hall, with no drums or synthesisers:
it builds a step with each exhibit, falls to almost nothing for the last
scene before the end card and resolves on it, and the footsteps between
exhibits and the lights switching on are heard in the room. Lo-fi is a worn
electric piano on minor sevenths, a half-time beat swung lazily, a sub bass
and a record's crackle, all on wavering tape, with the street under it: rain,
cars through the wet, a neon sign and a shop bell. Whimsy is a music box come
to life: celesta and glockenspiel over pizzicato strings, with a bouncy beat
that is there from the first second and grows with each scene to a peak just
before the end card; a world can add a lamp's click, a magic run up the bells,
a heavy thud and recorded calls from the ad's own `captures/sounds/`. A voice-only
version is written alongside, for posting over a trending sound.

**Rendering.** Headless Chrome draws each frame on the GPU, about 0.3s a frame
here for the sky world: a 25-second ad in about 5 minutes, about 9 with motion
blur. Open an
ad's `output/ad-*/render/index.html?t=12` in Chrome (started with
`--allow-file-access-from-files`) to scrub it by hand.

## App Store previews

`npm run preview -- spec.json` makes an **App Store preview** instead of an
ad: the app's own screen recordings, captioned, voiced and scored, in the
format App Store Connect takes (`server/src/marketing/preview.ts`,
`template/preview/`).

It is its own mode because Apple's rules are strict (App Review Guideline
2.3.4): a preview may show only captures of the app itself, with text
overlays, voiceover and transitions — no 3D world, props, people or device
frame. So the recording is always the picture, and the motion is in how it
is shown: the screen floats in 3D, turns like a cube between scenes and
leans in to the action, and each caption flips up word by word with its
accent word "sewn" underneath. Output is 886x1920 (iPhone 6.9"/6.7") or
1200x1600 (iPad 13"), 15–30 s, 30 fps, H.264 High 4.0 at 10 Mbps,
standard-range BT.709, stereo AAC 256 kbps — timed to the voice and squeezed
into 30 s, never past it.

```json
{
  "name": "MyApp", "out": "~/Downloads/MyApp Preview", "device": "iphone",
  "voice": "af_heart", "bed": "assets/music/loop.wav", "font": "assets/fonts/Brand.ttf",
  "scenes": [
    { "clip": "footage/tutorial.mp4", "from": 0.6, "to": 3.0,
      "eyebrow": "How to play", "headline": "One button in\n*every* patch",
      "voice": "Every patch holds exactly one button.",
      "focus": { "x": 0.5, "y": 0.12, "zoom": 1.08 } }
  ]
}
```

`bed` loops the app's own music under the voice (else `mood` synthesises
one); `focus` leans in on part of the screen. `--stills` stops after one
still per scene, to check the look in a minute instead of six.

`--frame iphone` (or `"frame": "iphone"`) plays the recording on the ads'
real 3D iPhone instead — titanium, glass back and camera, thin bezels and a
Dynamic Island — which floats, leans and spins a full turn between scenes.
It looks richer, but Apple asks for previews to show "only content within
the app itself", so it may be turned away; the frameless one is the safe
submission, and the framed one suits social posts and Google Play.

`--social` makes a 1080x1920 cut for Reels, Shorts, TikTok and Google Play:
the 3D iPhone with a cartoon 3D hand (`template/preview/hand3d.js`) that
presses and drags exactly where the recording's finger was — read from
`<clip>.touches.json` beside each recording — and steps out of the way when
there is nothing to tap and before each spin. Never submit it to the App
Store: Apple asks previews not to show "fingers tapping the screen". Recordings should be the
device's screen shape (430x932pt for an iPhone preview); the status bar is
drawn over them. Quiltdoku's spec and footage recorder are examples:
`Quiltdoku/tool/app_preview.json`, `Quiltdoku/test/preview_footage_test.dart`.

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
                       studio-world.js, maths-world.js, table-world.js, office-world.js, gallery-world.js, street-world.js,
                       bedroom-world.js, shadow-hands.js, gltf-specgloss.js, phone3d.js, common3d.js
server/scripts/        ad-voice.py, ad-music.py
web/src/screens/       Marketing.tsx and marketing/*
assets/                display fonts (SIL OFL), store badges, photographed textures (CC0)
```
