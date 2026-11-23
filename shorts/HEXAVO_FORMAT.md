# HEXAVO videos: "Everyday tech, explained"

The format for every informative video on TikTok **@hexavo.co.uk** (HEXAVO, a freelance team that builds apps and
websites; audience: UK first, also US). First video: `shorts/hx-tap/` (how one contactless tap pays). Each new video
copies that folder's shape; only the topic, script and 3D world change.

## The recipe (one folder per video: `shorts/hx-<topic>/`)

| File | What it holds |
|---|---|
| `script.js` | The narration, line by line, with every fact's source written above it (date checked). |
| `world.js` | The one real-looking 3D place and its props (all made up, no brands). |
| `scene.js` | The shots, cut to the voice; keyword labels; sounds; the end card. |
| `post.json` | Captions and titles for TikTok (and YouTube/Instagram if used). |

Shared pieces in `shorts/kit/`: `hexavo.js` (brand colours, keyword label, hook headline, end card with logo,
follow button and question), `hexavo-logo.png`, plus the usual kit (stage, narration, sound, render).

Commands (run from `server/`, with `/usr/local/bin` on PATH):

```
npx tsx ../shorts/kit/make.ts hx-<topic> --voice           record the narrator (about 1 min a line)
npx tsx ../shorts/kit/make.ts hx-<topic> --info            timings
npx tsx ../shorts/kit/make.ts hx-<topic> --stills 0,2,5    check the picture, shot by shot
npx tsx ../shorts/kit/make.ts hx-<topic> --sound           check the soundtrack alone
npx tsx ../shorts/kit/make.ts hx-<topic>                   the one full render
```

## The shape of every video (40–55 s)

1. **Hook, 0–4 s:** a surprising true fact as a question ("Your card has no battery. So how does it pay?"). Motion and
   sound from frame 0; the headline pops in with the voice and is the cover.
2. **How it works, 4–5 beats:** one idea per beat, each with a picture that *shows* it and a keyword label.
3. **The twist:** the one fact most people don't know, saved for the end (it is the reason to watch to the end).
4. **End card, ~3 s:** HEXAVO logo, "We build apps & websites", hexavo.co.uk, follow button, and the question spoken
   and shown ("Did you know? Yes or no 👇"). One gentle ask, no bait.

Voice: the calm British narrator (`SPEAKER = { engine: 'turbo', ref: 'narrator.wav' }`), ~3.5 words a second.
The name "HEXAVO" is shown, not spoken. Labels, not full captions; a label is 1–4 words.
Look: sunny, detailed, real-looking 3D, whole objects in frame, everything inside x 117–963, y 240–1540.
Music: a soft bed from `ad-music.py` (pick a mood that fits the place), sounds in the pauses.

## Topic rules

- Everyday tech that everyone in the UK and US uses (payments, phones, the web, apps), or small-business tech
  (websites, scams, AI tools). Demand first: topics people already search for.
- Not a sales pitch. The only promotion is the end card.

## Must pass before recording (legal and safety)

- **Every fact checked** against a primary or reputable source, dated, and written in `script.js`. If sources
  disagree, leave it out or say less ("a few centimetres", not "4 cm"). Rules that change (limits, prices, laws)
  are left out unless checked that week.
- **UK advertising rules (ASA/CAP Code)** apply to the account: nothing misleading, every claim provable. HEXAVO is
  "a team" / "we", never a registered company, never "Ltd", no made-up stats, reviews or testimonials (DMCC Act 2024).
- **No other company's logo or trade dress**, and no brand named unless the fact needs it (then say it plainly, no
  logo). Generic devices, made-up apps, no official symbols (e.g. the contactless mark).
- **Never criticise or "roast" a real business or person.** Redesign examples use made-up businesses labelled "concept".
- **No personal data**: no real names, numbers or emails on screen (use 07700 900xxx and example.com).
- **Security topics**: only how to stay safe, never how to commit fraud.
- **Offence check**: no politics, religion, groups, money-shaming or scare stories; would anyone in the UK or US be
  upset by any line or picture?
- **TikTok**: AI-generated label ON (AI voice and realistic 3D), own music only, no #fyp.

## Before handing over

Stills of every beat with the safe box drawn; the soundtrack measured; one full render; then the finished file
checked again (length, frames, labels match the voice, sound, colour, size) and the post texts read through.
Nothing is posted until Roshan has watched it and approved it.
