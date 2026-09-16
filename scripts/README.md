# Hand-written scripts

Drop a `.txt` or `.md` file here and the pipeline can render it directly — no model call,
no cost, and you control every line.

## Format

```
TITLE: The Great Crisp Conspiracy
TOPIC: the rumour about the vending machine
SETTING: a school corridor lined with blue lockers, late afternoon light

Leo [excited]: The vending machine gives free crisps at three!
Mia [annoyed]: That is a fake rumour and you know it.
Leo [smug]: My brother saw the janitor reset it himself.
Mia [confused]: Why would anyone give away free food?
Leo [surprised]: To defeat the evil snack tax, obviously!
Mia [neutral]: I can see him refilling it right now.
Leo [sad]: So there is no glitch at all?
Mia [happy]: There is a glitch. It gives two if you press B four times.
```

## Rules

- **Speaker name** must match a cast member (case-insensitive), or use `Narrator`.
- **Emotion** in square brackets is optional; defaults to `neutral`. Valid values:
  `neutral`, `happy`, `excited`, `surprised`, `annoyed`, `confused`, `smug`, `sad`.
  The emotion drives the facial expression, the body motion clip, and the voice's
  pitch and pace — so vary it.
- **One line per shot.** Keep each to 6–14 words; each becomes a separate cut.
- `SETTING` is used to generate the photographic backdrop. Be specific about the place.
- Blank lines and lines starting with `#` are ignored.
- Aim for 14–20 lines and roughly 75–115 words total to land in the 28–45 second window.
  The pipeline still measures the real audio and adjusts delivery pace to fit.

## Rendering it

```
curl -X POST http://localhost:5173/api/jobs \
  -H 'Content-Type: application/json' \
  -d '{"topicMode":"file","scriptFile":"my-script.txt","clipProvider":"render3d"}'
```

`GET /api/jobs/scripts/available` lists what's in this folder.
