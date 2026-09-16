# Mixamo motions

Drop `.fbx` files here. They are picked up automatically — no code change, no restart needed
beyond the next render.

## Filenames matter

The pipeline matches clips to script emotions **by filename**. Use exactly these names:

| Filename | Used when | Good Mixamo search |
|---|---|---|
| `idle.fbx` | listener, and fallback for everything | Breathing Idle |
| `talking.fbx` | speaker, any emotion with no specific clip | Talking |
| `excited.fbx` | emotion: excited | Excited / Cheering |
| `happy.fbx` | emotion: happy | Happy Idle / Laughing |
| `annoyed.fbx` | emotion: annoyed | Angry Gesture / Arguing |
| `surprised.fbx` | emotion: surprised | Surprised / Shaking Head No |
| `confused.fbx` | emotion: confused | Thinking / Head Scratch |
| `smug.fbx` | emotion: smug | Standing Arms Crossed / Look Around |
| `sad.fbx` | emotion: sad | Sad Idle / Defeated |
| `listening.fbx` | optional, listener only | Standing Listening |

Fallback order is: exact emotion → `talking` (speaker) or `listening` (listener) → `idle` → the
built-in procedural motion. A partial set works fine; start with `idle` and `talking`.

## Export settings on mixamo.com

With a character selected, choose the animation, then **Download**:

- **Format:** FBX Binary (.fbx)
- **Skin:** *Without Skin* — only the skeleton and animation are needed, and it's ~20x smaller
- **Frames per Second:** 30
- **Keyframe Reduction:** none
- Tick **In Place** for any looping idle or talking clip, or the character walks out of frame

Rename the download to the filename in the table above.

## Notes

- Clips are retargeted onto the VRM humanoid rig at load, including a hip-height rescale.
- While a clip is playing it owns the body; the procedural posture and hand gestures step
  aside so the two don't fight. Facial expressions, visemes and blinks still apply on top.
