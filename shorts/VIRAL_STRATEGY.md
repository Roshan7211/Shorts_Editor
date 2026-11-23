# Watch It Change — Video 5 viral strategy (TikTok / Reels / Shorts)

## The goal
Make Video 5 the channel's first video to break out on TikTok. We do that by copying the exact mechanics that make @unnecessaryengineering and Khaby Lame viral, then adding our own edge: **Arthur, a real human face.**

---

## Why Unnecessary Engineering goes viral (Matty Benedetto's own breakdown)

From Matty Benedetto's LinkedIn post (50M+ views across channels) and the Tubefilter / Shopify profiles:

1. **Start with something highly recognizable — a human face.** Slow zoom into the face stops the scroll. Familiarity makes people pause.
2. **Harsh cut within 2 seconds.** Keeps attention after the face stops the scroll.
3. **Crystal clear within 6 seconds.** Viewer knows the problem, the invention, and what it solves before any deeper explanation.
4. **5-second stitch/duet window.** The quick opening explanation is a perfect clip for others to stitch/duet, pushing the video into new feeds.
5. **Easy comment bait.** Purposely wrong details (food left on the table, "16 + 16 = 36"). People can't resist correcting him.
6. **"At what point did this become excessive?"** Framing that invites debate.
7. **Infomercial energy.** "But wait, there's more!" escalation as each new part is added.

---

## Side-by-side: Watch It Change vs Unnecessary Engineering

| Element | Unnecessary Engineering | Watch It Change (before Arthur) | Watch It Change (Video 5) |
|---------|------------------------|--------------------------------|---------------------------|
| Face | Matty, real human, direct to camera | Bodge, animated cat, no camera address | **Arthur, real man, face 0–1s** |
| Opening | Face zoom → harsh cut <2s | Cat + scene, slow build | **Face zoom → harsh cut to problem** |
| Problem clarity | <6 seconds | Good but could be punchier | **<6 seconds, stated by Arthur** |
| Voice | Matty talking to camera | Narrator voiceover (off-camera) | **Arthur direct to camera + narrator** |
| Comment bait | Deliberately wrong details | Too polished — nothing to correct | **"Uses zero electricity"** (false) |
| Stitch/duet bait | Yes — 5-second windows | No | **Yes — opening hook is stitchable** |
| Caption hook | "At what point did this become excessive?" | Functional | **Same hook + loopable ending** |

---

## Video 5 structure (the "phone-charging suit")

| Time | Beat | Viral mechanic |
|------|------|----------------|
| **0–1s** | Arthur's face, close-up, direct to camera. Hook: "Why does your phone always die when you need it most?" | Human face stops scroll (Matty) |
| **1–2s** | Harsh cut to phone dying in someone's hand | Retention cut (Matty) |
| **2–6s** | Arthur: problem stated + "Let's fix that" + strap a power bank to your chest | Crystal clear in 6s (Matty) |
| **6–30s** | Build escalates: cable holder, phone mount, stalk, periscope, mirror | "But wait, there's more!" escalation |
| **30–40s** | Arthur: "We've invented the phone suit. It uses zero electricity. Even when plugged in." | **Comment bait — deliberately false** |
| **40–45s** | Arthur shrugs (Khaby gesture). Last line loops back to "power bank." | Loop = extra watch time |

### Caption strategy
- **TikTok:** "Phone dying is way too much effort 💀 Had to find a better solution. At what point did this become excessive? 😂👇 #phone #engineering #overengineered #funny #watchitchange #3danimation"
- **YouTube:** Title "Your phone always dies… so I fixed it 🔋😂", description with same hook + "#shorts #engineering #overengineered"
- **Instagram:** Same hook, comment-bait CTA "What would YOU add?"

### Why this will loop
The final line ("We'll need a power bank") requires the first fix (strap a power bank to your chest), so the video naturally restarts. TikTok counts re-watches as watch time, boosting the algorithm.

---

## Production checklist

- [ ] Arthur rig built in `shorts/phone-suit/arthur.js` (face moods, glasses slide, shrug)
- [ ] Scene built in `shorts/phone-suit/scene.js` (Arthur face 0–1s, then build)
- [ ] Script recorded with `make.ts phone-suit --voice` (narrator-lively.wav for Arthur's spoken lines? Or record Arthur's real voice — see note below)
- [ ] Post.json saved with TikTok caption + schedule
- [ ] Render with `make.ts phone-suit`
- [ ] Upload manually to TikTok (publish.ts/queue.ts post to Silly True Stories — do NOT run them on this)

### Voice note
The existing Watch It Change videos use `narrator-lively.wav` (Chatterbox Turbo). For Video 5, Arthur speaks direct to camera. Options:
- **Best for viral:** Record Arthur's actual voice (a real human speaking) for the hook and punchline, narrator for the build montages.
- **Fallback:** Use narrator-lively for everything, but keep Arthur's face on camera for the hook.
