import * as THREE from 'three';
import { buildCharacter } from './character.js';

/**
 * The renderer half of the 3D pipeline. The Node driver loads this page, calls
 * `setup(plan)` once, then `renderFrame(t)` for every frame and screenshots the
 * canvas. All animation is a pure function of time, so any frame can be
 * re-rendered independently and a job stays reproducible.
 */

const W = 1080;
const H = 1920;

let renderer, scene, camera, cast = [], shots = [], sceneProps;

/** Distinct sets, chosen per scene so consecutive shots don't look identical. */
const SETS = {
  meadow:  { sky: 0x87ceeb, ground: 0x5fa855, fog: 0x9fd4e8, props: 'trees' },
  night:   { sky: 0x1b2340, ground: 0x2c3350, fog: 0x243055, props: 'trees' },
  lab:     { sky: 0xdfe6ea, ground: 0xb9c4cc, fog: 0xdfe6ea, props: 'boxes' },
  desert:  { sky: 0xf2c17b, ground: 0xd9a066, fog: 0xf0cfa0, props: 'rocks' },
  ocean:   { sky: 0x2f8fbf, ground: 0x1d6d94, fog: 0x2f8fbf, props: 'rocks' },
  indoors: { sky: 0x6b5544, ground: 0x8a6f57, fog: 0x7a6250, props: 'boxes' },
};

function buildSet(name) {
  const set = SETS[name] ?? SETS.meadow;
  const group = new THREE.Group();

  scene.background = new THREE.Color(set.sky);
  // Fog is doing real work here: it separates the characters from the backdrop
  // and hides the fact that the set is only a few metres deep.
  scene.fog = new THREE.Fog(set.fog, 6, 26);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: set.ground, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Scattered background props give parallax as the camera moves, which is
  // what sells depth far more than detail does.
  const rand = (i, m) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1 * m;
  for (let i = 0; i < 16; i++) {
    const x = rand(i, 30) - 15;
    const z = -3 - rand(i + 40, 16);
    if (Math.abs(x) < 2.2) continue;

    let prop;
    if (set.props === 'trees') {
      prop = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.18, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 }),
      );
      trunk.position.y = 0.7;
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.85 + rand(i + 9, 0.5), 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.9 }),
      );
      crown.position.y = 1.9;
      prop.add(trunk, crown);
    } else if (set.props === 'rocks') {
      prop = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.5 + rand(i + 3, 0.6)),
        new THREE.MeshStandardMaterial({ color: 0x8a8079, roughness: 1 }),
      );
      prop.position.y = 0.3;
    } else {
      prop = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.2 + rand(i + 5, 1), 0.8),
        new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.8 }),
      );
      prop.position.y = 0.6;
    }
    prop.position.x = x;
    prop.position.z = z;
    prop.castShadow = true;
    group.add(prop);
  }

  return group;
}

/** How far the jaw drops for each Preston Blair mouth shape. */
const VISEME_JAW = { X: 0, A: 0.02, B: 0.10, C: 0.22, D: 0.34, E: 0.18, F: 0.09, G: 0.14, H: 0.20 };

/**
 * Facial expression targets. On a face this stylised, brows and mouth curve do
 * nearly all the emotional work — pupil and lid tweaks are the finishing touch.
 *
 *   brow      raise/lower, in head units
 *   browTilt  inner-end angle: positive is angry, negative is worried
 *   smile     +1 full smile, -1 full frown
 *   lid       eye openness multiplier
 *   tilt      head roll, which reads as attitude
 */
const EXPRESSIONS = {
  neutral:   { brow: 0.00, browTilt:  0.00, smile:  0.15, lid: 1.00, tilt:  0.00 },
  happy:     { brow: 0.30, browTilt: -0.05, smile:  1.00, lid: 0.86, tilt:  0.04 },
  excited:   { brow: 0.55, browTilt: -0.10, smile:  1.00, lid: 1.18, tilt:  0.07 },
  surprised: { brow: 0.75, browTilt: -0.15, smile:  0.30, lid: 1.35, tilt: -0.03 },
  annoyed:   { brow: -0.30, browTilt: 0.45, smile: -0.55, lid: 0.80, tilt: -0.06 },
  confused:  { brow: 0.25, browTilt: -0.42, smile: -0.20, lid: 0.95, tilt:  0.12 },
  smug:      { brow: 0.20, browTilt:  0.22, smile:  0.75, lid: 0.72, tilt:  0.08 },
  sad:       { brow: 0.18, browTilt: -0.40, smile: -0.85, lid: 0.85, tilt: -0.10 },
};

function expressionFor(name) {
  return EXPRESSIONS[name] ?? EXPRESSIONS.neutral;
}

export function setup(plan) {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  // Soft shadows cost little here and remove the hard-edged CG look.
  renderer.shadowMap.type = THREE.VSMShadowMap;
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);

  const key = new THREE.DirectionalLight(0xfff4e0, 2.6);
  key.position.set(4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 3;
  key.shadow.bias = -0.0006;
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x4a3b2a, 0.85));
  // A cool rim from behind separates the characters from the backdrop.
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.1);
  rim.position.set(-5, 4, -6);
  scene.add(rim);

  cast = plan.cast.map((c, i) => {
    const built = buildCharacter(c.seed, c.kind ?? 'creature');
    // Spread the cast along x, facing slightly inward so they read as talking
    // to each other rather than both addressing the camera.
    const spread = plan.cast.length === 1 ? 0 : (i - (plan.cast.length - 1) / 2) * 1.15;
    built.root.position.x = spread;
    built.root.rotation.y = plan.cast.length === 1 ? 0 : -spread * 0.5;
    scene.add(built.root);
    return { id: c.id, ...built, homeX: spread };
  });

  sceneProps = buildSet(plan.set);
  scene.add(sceneProps);

  shots = plan.shots;
  renderer.render(scene, camera);
  return { characters: cast.length };
}

function characterById(id) {
  return cast.find((c) => c.id === id) ?? cast[0];
}

/** Places the camera for a shot type, framed on the speaker. */
function frameCamera(shot, t, speaker) {
  const target = new THREE.Vector3(speaker.homeX, speaker.headY, 0);
  // A slow push through the shot keeps even a static beat feeling alive.
  const push = 1 - Math.min(t / Math.max(shot.duration, 0.1), 1) * 0.06;

  switch (shot.type) {
    case 'full':
      // Whole body in frame — used for cast previews, not in videos.
      camera.position.set(speaker.homeX + 0.15, speaker.totalHeight * 0.62, 3.9);
      camera.fov = 40;
      target.set(speaker.homeX, speaker.totalHeight * 0.5, 0);
      break;
    case 'closeup':
      // Head and shoulders. Distances are set against the largest head the
      // generator can produce — a tighter framing crops big-headed characters
      // down to a single eye.
      camera.position.set(speaker.homeX + 0.20, target.y + 0.06, 1.95);
      camera.fov = 30;
      break;
    case 'wide':
      camera.position.set(0, speaker.totalHeight * 0.72, 5.2 * push);
      camera.fov = 42;
      target.set(0, speaker.totalHeight * 0.52, 0);
      break;
    case 'overShoulder': {
      const other = cast.find((c) => c !== speaker) ?? speaker;
      camera.position.set(other.homeX * 1.25, target.y + 0.24, 2.6 * push);
      camera.fov = 38;
      break;
    }
    case 'lowAngle':
      camera.position.set(speaker.homeX + 0.35, speaker.totalHeight * 0.3, 2.5 * push);
      camera.fov = 42;
      target.y -= 0.08;
      break;
    default: // medium — chest up
      camera.position.set(speaker.homeX + 0.18, target.y - 0.16, 2.9 * push);
      camera.fov = 38;
  }

  // A gentle handheld drift; entirely static camera work looks synthetic.
  camera.position.x += Math.sin(t * 0.7) * 0.035;
  camera.position.y += Math.cos(t * 0.9) * 0.025;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}

/** Renders the frame at absolute time `t` (seconds from the start of the shot). */
export function renderFrame(shotIndex, t) {
  const shot = shots[shotIndex];
  const speaker = characterById(shot.speakerId);

  for (const c of cast) {
    const talking = c.id === shot.speakerId;
    const phase = c.spec.seed % 10;

    // Idle: breathing plus a slow weight shift, offset per character so the
    // cast never moves in unison.
    c.root.position.y = Math.sin(t * 1.6 + phase) * 0.012;
    c.root.rotation.z = Math.sin(t * 0.9 + phase) * 0.012;

    // Expression: the speaker plays the line's emotion; the listener reacts to
    // it at reduced strength, which is what makes a two-shot feel like a scene
    // rather than two separate performances.
    const target = expressionFor(shot.emotion);
    const strength = talking ? 1 : 0.45;
    const ex = {
      brow: target.brow * strength,
      browTilt: target.browTilt * strength,
      smile: target.smile * strength,
      lid: 1 + (target.lid - 1) * strength,
      tilt: target.tilt * strength,
    };

    // Head follows the conversation: the speaker faces camera-ish, the
    // listener turns toward the speaker.
    const lookAt = talking ? 0 : Math.sign(speaker.homeX - c.homeX) * 0.42;
    c.head.rotation.y = lookAt + Math.sin(t * 1.1 + phase) * 0.05;
    c.head.rotation.x = Math.sin(t * 0.8 + phase) * 0.035;
    c.head.rotation.z = ex.tilt + Math.sin(t * 0.6 + phase) * 0.015;

    // Brows: raise/lower plus an inner-end tilt, with a small speech flicker so
    // they aren't frozen for the whole shot.
    for (const brow of c.brows) {
      const flicker = talking ? Math.sin(t * 5.5 + phase) * 0.012 : 0;
      brow.pivot.position.y = brow.restY + ex.brow * 0.055 + flicker;
      brow.pivot.rotation.z = -brow.side * ex.browTilt * 0.55;
    }

    // Mouth curve: flip the arc for a frown, and flatten it while the mouth is
    // open so the smile line doesn't fight the jaw.
    if (c.smileArc) {
      const smiling = ex.smile >= 0;
      c.smileArc.rotation.z = smiling ? Math.PI * 1.5 : Math.PI * 0.5;
      const mag = Math.min(Math.abs(ex.smile), 1);
      c.smileArc.scale.set(0.55 + mag * 0.7, 0.35 + mag * 0.85, 1);
    }

    // Jaw from the viseme track — this is the lip sync.
    let jawOpen = 0;
    if (talking) {
      const cue = shot.cues.find((q) => t >= q.start && t < q.end);
      jawOpen = VISEME_JAW[cue?.value ?? 'X'] ?? 0;
      // Speaking also drives a small head bob, which reads as emphasis.
      c.head.rotation.x += jawOpen * 0.25;
    }
    // Ease toward the target so the jaw doesn't snap between cues.
    c.jaw.rotation.x += (jawOpen - c.jaw.rotation.x) * 0.45;

    // Blink: a quick lid close roughly every four seconds, offset per character.
    // The expression's lid value biases how open the eyes sit between blinks.
    const blinkCycle = (t + phase) % 4.2;
    const blink = blinkCycle < 0.16 ? Math.sin((blinkCycle / 0.16) * Math.PI) : 0;
    const squint = Math.max(0, 1 - ex.lid) * 0.55;
    for (const eye of c.eyes) {
      eye.lid.scale.y = 0.02 + blink * 1.1 + squint;
      // Slow pupil drift, and a look toward the other character when listening.
      eye.irisPivot.rotation.y = (talking ? 0 : lookAt * 0.35) + Math.sin(t * 0.5 + phase) * 0.06;
      eye.irisPivot.rotation.x = Math.cos(t * 0.42 + phase) * 0.04;
    }

    // Gesture: the speaker's arms move with the speech, the listener's rest.
    for (const arm of c.arms) {
      const g = talking ? Math.sin(t * 3.1 + arm.side + phase) * 0.28 * (0.4 + jawOpen * 2) : 0;
      arm.group.rotation.x = -g;
      arm.group.rotation.z = arm.rest + Math.sin(t * 1.3 + arm.side) * 0.05;
    }
  }

  frameCamera(shot, t, speaker);
  renderer.render(scene, camera);
}

window.Scene = { setup, renderFrame };
