# Dance clips

Drop `.fbx` files here. They show up in the **Insta Reels** tab automatically — no code
change, no restart.

Filenames don't matter, unlike `assets/motions`. Nothing is matched to an emotion slot
here; you pick the clip by name in the UI.

## Why this folder exists

`assets/motions` is scanned by `discoverMotions()`, which claims files into emotion slots
by filename. A dance dropped in there would silently become somebody's "happy" reaction in
a dialogue short. Keeping them apart is the whole point.

Anything already in `assets/motions` with **dance** in its filename is offered here too, so
a clip you downloaded earlier works without being moved.

## Export settings on mixamo.com

With a humanoid character selected, choose the dance, then **Download**:

- **Format:** FBX Binary (.fbx)
- **Skin:** *Without Skin* — only the skeleton and animation are used, and it's ~20x smaller
- **Frames per Second:** 30
- **Keyframe Reduction:** none
- **In Place:** tick it

In Place matters more here than anywhere else. Horizontal hip motion is stripped at load
anyway (`vrm-actor.js`), so a travelling dance gets flattened into a shuffle — better to
have Mixamo bake the loop properly.

## Picking several

Pick as many as you like — the renderer scores them and assigns one per phrase. Each
candidate costs about a second of retargeting before the first frame and nothing per frame
after that, so a wide selection is a setup cost, not a render cost.

The score is silhouette-weighted mean angular speed: how big the movement reads, with hips
and upper arms counting for more than hands and toes. It is measured on the *retargeted*
skeleton at the tempo the clip will be played at, so it reflects what actually ends up on
screen. Scores appear in the picker once a clip has been through one render.

For reference, from this library at 100 BPM: the bboy and breakdance clips score around
2.2–2.5, generic `Dancing` around 1.5, and `Bellydancing` around 0.8 — which is correct,
not a bug. Bellydancing is deliberately small and controlled; it will lose to a breakdance
every time on this metric. If you want it, use the **As listed** arrangement.

## Beats per loop

The one number the renderer can't work out for itself is how many *musical beats* one loop
of the dance represents. It guesses by assuming the clip was authored near 120 BPM and
rounding to whole bars, which is usually right.

Every render records what it resolved per clip — length, beats per loop, playback rate. If
the guess was wrong, pin the correct value in **Beats per loop** and re-render. Pinned
values are obeyed exactly, and apply to every clip in the reel, so pin it when you are
working with a single move rather than a mixed set.

Rules of thumb for the guess being wrong: a clip that visibly speeds up or crawls, or a
move that lands on the off-beat every second repeat (that one means the loop isn't a whole
number of bars).

## Character requirements

The avatar must be a **humanoid-boned VRM**. Retargeting maps Mixamo's skeleton onto VRM's
humanoid rig, so a true quadruped has nowhere to send the tracks. A bipedal panda works; a
four-legged one does not.

VRM files carry a `meta` block with commercial-use flags. Check it before you post.
