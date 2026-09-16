# Cartoon Shorts Generator

A local web app that turns a one-time character description into 45–60 second vertical
YouTube Shorts. Runs entirely on your machine. No deployment, no auth, no server.

**Cost per Short: ~1¢** (the script call). Everything else — images, narration,
animation, assembly — is free.

---

## Quick start

```bash
npm install
cp .env.example .env      # add your ANTHROPIC_API_KEY
npm run doctor            # verify every dependency
npm run dev               # → http://localhost:5173
```

`npm run smoke` renders a two-scene test video with **no API key and no spend** —
useful for checking the media pipeline on its own.

### Using it from a phone

```bash
npm run dev               # leave this running
npm run phone             # prints an https://….trycloudflare.com URL
```

Open that URL on the phone and the whole app is there — clipping, the editor,
renders and downloads all work, because they are still executing on this Mac.

There is no cloud deployment, and a serverless host such as Vercel cannot
provide one: the server shells out to `ffmpeg`, to `yt-dlp` inside a Python
venv, and to an ONNX matte in a second venv, writes generated media to disk,
and streams render progress for minutes at a time. Serverless functions offer
none of those — no arbitrary binaries, a read-only filesystem, a bundle limit
far below the 1.7 GB of vendored tooling, and an execution cap shorter than a
single clip download. Tunnelling to the machine that already has the toolchain
is the honest version of the same goal.

The trade-off is that the Mac must be awake with `npm run dev` running, and a
quick tunnel's URL changes every restart. A free Cloudflare account pins it to
a permanent hostname if that becomes annoying.

---

## How it works

**Set up once:**

1. **Character Studio** — describe the character, reroll until it's right, **Lock**.
   Locking freezes the seed and description that every future job inherits.
2. **Channel** — niche, tone, audience. Drives auto-topic selection.

**Then, per Short — one button:**

```
pick topic → script → images → narration → animation → captions → grade → final.mp4
```

Runs unattended (~3–5 min on this machine), then stops at the review screen.

**Review is also the repair bench.** Edit any scene's narration or image prompt and
rebuild only what you touched — seconds, not a full re-run. Upload is manual and
always private or unlisted.

---

## Stack

| Stage | Tool | Cost |
|---|---|---|
| Script + topics | Claude (`claude-sonnet-5`) via forced tool call | ~1¢ |
| Images | Pollinations.ai (Flux), seed-locked | free |
| Style enforcement | ffmpeg ELBG palette quantization | free |
| Narration | Piper TTS (MIT, local) | free |
| Animation | Ken Burns pan/zoom via ffmpeg `zoompan` | free |
| Assembly | ffmpeg — concat, ASS captions, colour grade | free |
| Upload | YouTube Data API v3 | free |

Set `SCRIPT_MODEL=claude-opus-5` in `.env` for a stronger script model.

---

## Google Flow — silent 30-second stories

A separate tab, and a separate pipeline. Where the main pipeline animates stills of a
cartoon cast, this one plans a **photoreal, silent, 30-second short film** and assembles
it from clips you generate in [Google Flow](https://labs.google/flow). No narration, no
captions, no music — only the sound the world makes.

```
topic → setting → story + cast → [you, in Flow] → drop clips → final.mp4
```

**Why there's a manual step.** Flow has no public API — it is a browser app behind a
Google login. Everything either side of that is automatic; the middle is copy-paste.
Driving it with Puppeteer would break its terms of service on the same Google account
your channel lives on, so it is deliberately not done.

**It is a story, not a loop.** The planner writes a logline first and is rejected if it
cannot: setup → turn → payoff, at **real-time speed**, in **distinct scenes joined by
hard cuts**. An earlier version optimised for seamlessness — one slow action stretched
across the whole runtime — and produced something technically clean and unwatchable.
Cuts, varied framing, and something actually happening are what hold a viewer.

**Characters are cast in Flow.** Every story has 1–3 characters. Their references are
generated *in Flow* and dropped back, because only a Flow-generated still can be handed
to Flow as an **Ingredient** — a Pollinations render has no standing in Flow's identity
system. The tab walks the cast stage before the scenes for that reason: a scene shot
without its Ingredient invents a different-looking person, and no prompt wording fixes
it afterwards. Characters are defined by clothing and silhouette rather than facial
detail, because that is what actually survives between separate generations.

**Continuity across cuts** is held by three things, all automatic:

1. **The setting**, written before the plan and copied byte-identically into every scene.
2. **Character descriptions**, likewise verbatim in every scene they appear in.
3. **Ingredient images**, uploaded once in Flow and reused throughout.

A fourth applies only where a scene is marked `continue`: the previous clip's last frame
is extracted and handed over as its start frame. That is used at most once per film —
handing Flow a start frame is an instruction to carry on, so offering one before a hard
cut would quietly undo the cut.

**The mix** departs from `assemble.ts` on purpose. Veo's native audio is kept rather than
stripped. Clips are never retimed (stretching audio turns a crisp tap into an underwater
thud). Joins are **hard cuts** — a 24ms audio-only fade to kill the splice click, no
picture dissolve — with a real blend only on a `continue`. A low-passed room-tone bed
masks the level mismatch between separately generated clips, and the mix is levelled to
**−18 LUFS** rather than the −14 music-led Shorts use.

**Builds accumulate.** Rebuilding appends `final-02.mp4`, `final-03.mp4` … rather than
overwriting, because rebuilding usually means you replaced one scene and want to compare.

**Credits.** The free tier grants 50/day — three 10-second generations. Character
references count too, so a two-hander in three scenes is five generations, about two
days. The form shows the cost before you commit.

```bash
npm run smoke:flow    # exercises the whole media path, no API key, no spend
```

---

## Known limits — read before you invest time

These are measured on this setup, not guesses.

**Images cap at 576×1024.** Pollinations' free tier silently ignores larger
`width`/`height` requests. Everything is upscaled to 1080×1920 with lanczos plus a
sharpening pass, and the flat style hides most of it — but the source is not HD.

**Flux fights the flat style.** Prompting alone could not get it off its default
glossy-3D look; three prompt orderings were tested (see the comment in
`providers/image.ts`). The flat look is therefore *imposed* in post via ELBG palette
quantization on each still, which works reliably. Tune `posterize` per preset in
`server/src/config.ts`.

**Character consistency is approximate.** Seed-locking plus a verbatim-repeated
character block gets you *consistent-ish*, not identical — Pollinations has no
character-reference input. Distinctive silhouette features (odd hat, one bold colour,
unusual proportions) survive far better than facial detail.

**Caption timings are estimated.** Piper emits audio only, no word boundaries, so
timings are distributed across the measured duration weighted by word length and
punctuation. Good to roughly ±150ms — fine for burned-in captions, not for lip-sync.

**One job at a time.** Deliberate: this is a dual-core machine. Flow videos are the
exception — they hold no render lock, because everything slow about them happens in
someone else's browser.

**Flow clips can't be automated.** No API, so the generation step is manual and always
will be until Google ships one. Two accounts to double the daily credits is worse than
it sounds: Ingredient libraries are per-account, so the cast comes back looking like
different people, and it risks the Google account your channel is on.

**Faces still drift a little.** Ingredients hold a character well across cuts but not
perfectly. Clothing, hair and silhouette survive; fine facial detail does not, which is
why the planner defines characters by outfit and why close-ups on faces are worth
avoiding.

---

## Insta Reels — beat-locked dance clips

A second output format, on its own tab. One avatar dancing through a sequence of Mixamo
clips, every move locked to a beat grid and every change landing on a downbeat. No script,
no narration, no captions — it shares the 3D renderer and nothing else.

```bash
npm run smoke:reel        # renders a short multi-move reel and asserts the sync
```

**How the sync works.** A dance loop represents some whole number of musical beats, so
playing it at `clipLength / (beats x 60/bpm)` puts its downbeat on the song's and keeps it
there. Every candidate clip runs continuously at its own rate against one shared clock,
muted to zero weight until its phrase — so a move change is a crossfade between two clips
that are *already* on the beat, not a restart from frame one. The phase is recomputed from
the global clock every frame rather than accumulated, which is why a camera cut mid-move is
invisible and why a re-render is frame-identical.

**Which moves, in what order.** Each clip is scored during retargeting by
silhouette-weighted mean angular speed — how big the movement actually reads, with a hip
swing counting for more than a toe. The default arrangement takes the highest-scoring clips
you picked and plays them in ascending order, so the reel builds and the biggest move lands
last. Measured scores show up in the picker after a clip's first render, and the resolved
running order is stored on every reel. Shuffle (seeded, so it stays reproducible) and
as-listed are also available.

Candidate count costs about a second of retargeting each and **nothing per frame** —
inactive clips are gated out of the mixer — so picking twenty is a setup cost, not a render
cost.

**Camera cuts are separate from move changes**, and default to the same cadence so they
land together as one decision. Set cuts to *never* for a single locked camera, which is
often right now that the choreography supplies the variety. There is one backdrop per reel
throughout; only the framing ever changed.

The one number that can't be derived is how many beats a clip *is*. It's guessed from the
clip's length assuming ~120 BPM authoring, rounded to whole bars; the resolved value is
reported per clip so you can pin it. See `assets/dances/README.md`.

**On looping.** Reel length always snaps up to a whole number of phrases. A single-move
reel with a pinned loop length is seamless — last frame's pose is the first frame's. With
several moves the wrap is necessarily a change from the last move back to the first; it
lands on a downbeat, so it reads as a beat-synced cut. The camera drift is a cycle rather
than a one-way push for the same reason.

**Tempo is entered by hand.** Detection (librosa: tempo, downbeat, per-bar energy) is the
next step and replaces exactly one function — everything downstream already runs off those
numbers.

**Audio is not embedded by default, and that's deliberate.** Meta's music licence covers a
track played through the Reels composer, not one baked into a file you uploaded. So the
render is silent and you add the song in the app: full catalogue, "original audio" credit,
no region-muting. Set the same start offset you took the BPM from and it lands on the beat.
The `embed` mode exists for audio you're actually cleared for — Meta Sound Collection,
YouTube Audio Library, or your own.

**Character requirement:** a humanoid-boned VRM. Retargeting maps Mixamo's skeleton onto
VRM's humanoid rig, so a bipedal panda works and a four-legged one has nowhere to send the
tracks.

Reels and shorts queue against each other — same Chrome, same two cores.

---

## Photo Studio — grading personal photos for the feed

A third output format, on its own tab, and the only one that starts from a photograph you
took rather than something generated. Drop a photo, get a 1080-wide post. Nothing leaves
the machine and nothing costs anything: the whole grade is one ffmpeg filter graph built
from the vendored binary, and the subject matte comes from the u2netp model already in
`vendor/seg-models` for the character cutouts.

```bash
npm run smoke:photo -- ~/Pictures/whatever.jpg    # grades it through all six looks
```

**What it measures first.** Corrections are derived, not guessed. Two raw pixel probes are
piped out of ffmpeg and read in Node: a 128x128 reduction for colour (channel means, 95th
percentiles, luma percentiles, saturation, skin fraction) and a native-resolution crop over
the subject for focus and noise — high-frequency measurements taken from a downscale would
be measuring the downscale. From those come a white balance, a black and white point, and
an exposure gamma, all of which are shown to you in words before they are applied.

The white balance combines grey-world and white-patch estimation, because each fails where
the other survives: grey-world breaks on a red jumper filling the frame, white-patch breaks
on a photo with no highlight in it. Their geometric mean is damped to 60% and clamped to
±16%, which matters more than the estimator does — a partial correction that is occasionally
wrong is recoverable, and a full one that is occasionally wrong turns skin green.

**The looks.** Six grades, defined as numbers in `server/src/photo/looks.ts`: tone curve,
split tone, temperature, contrast, saturation, bloom, plus defaults for the finish dials.
Every field has an identity value, so the strength slider interpolates the whole grade back
toward the untouched picture. That is the reason they are data rather than filter strings —
a filter string can be applied or not, but it cannot be applied at 40%. Ship at 60-70; the
tell of an amateur edit is a grade at 100.

**Dials.** Six of them — sharpen, denoise, skin, subject pop, vignette, grain — each with a
real auto state. Auto means the look decides, except for the two that are corrections rather
than taste: denoise follows the measured noise floor, and sharpening scales the look's amount
by the measured focus, because unsharp on a soft edge draws a halo instead of detail. What a
dial resolves to is computed once on the server and sent back with the render, so the number
beside the dial is the number the picture was made with rather than a second copy of the same
rule in the browser.

**Stage order is load-bearing** and is the order a retoucher would use: crop and resize
first so everything downstream runs at output size, denoise before anything amplifies it,
objective corrections, then taste, then masked local work (background blur behind the
matte, edge-preserving smoothing masked to skin tones, bloom lifted off the highlights),
then sharpen at final resolution, then vignette and grain over everything so they read as
one layer of film rather than an effect on the subject.

**Framing.** Crops centre on the subject's centre of mass, lifted by a twelfth of the frame
height — a person's centre of mass is at the chest, and a crop centred there cuts the top
of the head off. 4:5, 1:1, 9:16 and 1.91:1 are each rendered separately rather than resized
from one master, because the crop is what differs between them.

**Uploads return before anything is measured.** Analysis is five to fifteen seconds a photo,
and doing it inside the upload request meant a batch of twenty held one HTTP request open for
minutes — past Node's 300-second `requestTimeout`, at which point the socket is destroyed and
the browser reports a bare "Failed to fetch". So the request ends once the bytes are on disk,
a single background queue measures them in the order they were dropped, and the tab watches
until the queue is empty. Photos appear as each one finishes, and the first is editable while
the rest are still being measured. Anything interrupted by a restart is picked up on boot.

**On export**: 1080 wide (Instagram resamples anything else, undoing the sharpening),
yuv420p written once from the full-resolution grade rather than twice, and
`-map_metadata -1` — personal photos carry GPS, and nothing downstream needs it.

Drop `.cube` files into `assets/luts/` to add your own grades on top of the looks.

Not included, deliberately: posting. The Instagram Graph API only publishes for
Business/Creator accounts linked to a Facebook Page, and driving a personal account through
a browser is against their terms and gets accounts flagged. The pipeline ends at a folder
of finished JPEGs.

---

## Copyright posture

- **Voice** — Piper is MIT licensed and explicitly free for commercial use. `edge-tts`
  was rejected: it's an unofficial wrapper around a Microsoft endpoint whose terms
  don't clearly permit commercial use.
- **Font** — Bebas Neue (SIL OFL), bundled in `assets/fonts` with its licence. No
  system fonts are used.
- **Images** — purely AI-generated, so not copyrightable by anyone. A standing
  negative prompt blocks logos, brand marks, and recognizable characters, and you see
  every frame before it ships.
- **Music** — none by default. Drop a file in `assets/music/` to get an
  auto-ducked bed. Use the **YouTube Audio Library** — it's cleared by YouTube itself,
  so it can't Content-ID-strike you.
- **YouTube policy** — the real risk to an AI channel is the *inauthentic content*
  policy, not Content ID. The topic ledger, per-topic scripts, and a recurring
  character exist to keep output from reading as mass-produced.

---

## Upgrading to paid video later

Stage 4 sits behind one interface (`providers/clip/index.ts`):

```ts
ClipProvider.generate(scene, imagePath, duration, motionPrompt) → 1080x1920 mp4
```

Three implementations ship:

- `kenburns` — free, automatic (default)
- `manual` — free; drop `scene-01.mp4`, `scene-02.mp4` … into the job's `clips/`
  folder and they're normalized automatically
- `api` — **stub**. Deliberately not implemented: the exact fal.ai/Replicate model id
  and payload should come from their live catalog when you buy in, not from a guess.

`motionPrompt` is written to `job.json` from day one even though Ken Burns ignores it,
so every past job is re-renderable the moment you switch providers.

---

## Layout

```
server/src/
  config.ts          video specs, style presets
  pipeline.ts        stage orchestration + surgical rebuild
  settings.ts        character + channel config
  providers/         llm · image · tts · clip
  ffmpeg/            kenburns · captions · assemble · run
  reels/             beats · dances · plan · render · assemble · store
  photo/             ingest · analyse · looks · pipeline · job · store
  routes/            setup · jobs · reels · flow · photo · youtube
render3d/
  scene-vrm.js       dialogue + dance render paths
  dance.js           beat-lock retiming and dance framings
web/src/
  screens/           CastStudio · Create · Review · Reels · Flow · Photo

output/<jobId>/      job.json, images/, audio/, clips/, captions.ass, final.mp4
output/reel-<id>/    reel.json, clips/, final.mp4
output/photo-<id>/   photo.json, source.jpg, mask.png, preview.jpg, exports/
config/              character.json, channel.json   (hand-editable)
assets/dances/       Mixamo dance clips for reels
assets/luts/         optional .cube LUTs for the Photo Studio
vendor/              static ffmpeg + piper venv + voices
```

Every job is one self-contained folder. Delete it and nothing else breaks.

---

## YouTube setup (only needed for the upload button)

1. Google Cloud Console → new project → enable **YouTube Data API v3**
2. Credentials → OAuth client ID → **Desktop app**
3. Put the id/secret in `.env`, restart, then hit `/api/youtube/auth`

Default quota allows roughly **6 uploads/day**.
