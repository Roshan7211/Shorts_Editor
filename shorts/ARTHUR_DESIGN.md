# Arthur — Watch It Change's new real-man character

## The problem we're solving

Watch It Change's first four videos star **Bodge**, an animated ginger cat engineer. Bodge is charming, but a cat face doesn't stop a TikTok scroll the way a human face does. Matty Benedetto (@unnecessaryengineering, @unnecessaryinventions) opens every video with a **slow zoom into his own face** — a familiar human staring directly at the viewer. Khaby Lame built the biggest TikTok in history on the same principle: **face first, direct to camera, expressive and unmistakable**.

Arthur is our answer: a real man who speaks to camera, explains the problem, and becomes the recurring face viewers come back for. Bodge can still appear as the silent test subject / gag, but Arthur is the anchor.

---

## TikTok comparison: what the viral human-presenter channels do

| Channel | Face strategy | Signature visual | Why it works |
|---------|--------------|------------------|--------------|
| **@unnecessaryengineering** | Matty on camera, slow zoom open, problem in 6 seconds | Mustache, workshop apron, real 3D-printed builds | Human face = trust + scroll stop. "At what point did this become excessive?" captions. Comment bait (deliberately wrong details). |
| **@unnecessaryinventions** | Same Matty, infomercial energy ("But wait, there's more!") | Mustache, fake-commercial lighting, escalating absurdity | 5-second stitch/duet windows. Purposely wrong math ("16+16=36") forces comments. |
| **Khaby Lame** | Face fills frame, no words needed | Polo shirt, hand gestures, shoulder shrug, deadpan disbelief | Silent, global, expressive. Every video is a reaction to an overcomplicated "life hack" — exactly our genre. |
| **Mark Rober** | Friendly, direct-to-camera, thumbnail-face energy | Engineering t-shirt, clean workshop | Explains complex builds simply. Audience feels smart watching. |

### The gap we're filling
Unnecessary Engineering already does **"My ice cream kept melting… so I made a few upgrades"** — the exact premise of our Video #1. They beat us to 3D-animated overengineering on TikTok. Our differentiator is **Arthur**: a recurring human face they don't have. A real man explaining a stupid build with total conviction is more scroll-stopping and more commentable than a cat.

---

## Arthur's specification (built in Three.js, alongside Bodge)

### Physical appearance
- **Age / build:** Early 30s, average height, slightly rumpled — looks like he's been in a workshop all morning.
- **Hair:** Dark, always slightly messy, one cowlick that never lies flat.
- **Face:** Clean-shaven, expressive eyebrows, brown eyes. **Signature:** thick black-rimmed round glasses that slide down his nose when he looks down at a build.
- **Clothing:** Short-sleeve button-up shirt (untucked), navy suspenders, a tool belt with one comically large spanner, and a **giant digital wristwatch on his left wrist** that he checks constantly (visual gag about time/waiting).
- **Name tag:** A crooked laminated badge on his shirt that says "ARTHUR" — slightly peeled at one corner.

### Personality (on camera)
- **Deadpan sincere.** He genuinely believes each overengineered contraption is sensible. No winking at the audience.
- **Direct address.** Looks into the lens when delivering the hook and the punchline.
- **Shoulder shrug + palm-up gesture** when something goes wrong (Khaby energy).
- **Confidently wrong.** The comment bait: he states something obviously false ("uses zero electricity") and waits for the internet to correct him.

### Three.js rig notes (arthur.js)
- Stylized proportions like Bodge: about 0.62 tall to top of head, big head so facial expressions read on a phone.
- Face moods (exported like Bodge): `smile`, `grin`, `oh`, `flat`, `shrug`, `shock`, `smug`, `glassesDown`.
- Controls: `face(mood)`, `blink(p)`, `look(x, y)`, `glasses(p)` (slides down nose), `tongueOut(p)`, `wag(t, a)` (shoulder shrug), `rest()`, `shock(p)`, `angry(p)`.
- Limb rig: body, head, arms[{shoulder, elbow}], legs, so scenes can pose him the same way as Bodge.
- Glasses are a separate mesh hinged at the temples — `glassesDown(1)` pushes them onto his nose; `glassesDown(0)` rests them on his brow.

### When Arthur appears vs Bodge
- **0–2s:** Arthur's face, close-up, direct to camera. Hook line.
- **2–6s:** Arthur states the problem ("Your phone always dies…"), then "Let's fix that."
- **Rest of video:** Arthur builds/narrates while Bodge is the silent test subject wearing the contraption, or Arthur demonstrates it himself.
- **End:** Arthur delivers the deliberately wrong line, shrugs, and the video loops.
