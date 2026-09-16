import * as THREE from 'three';
import {
  loadVRM, loadMixamoClip, makeActor,
  VISEME_MAP, EMOTION_MAP, POSTURE, GESTURES, GESTURE_SETS,
} from './vrm-actor.js';
import {
  resolveDanceSync, clipTime, frameDanceCamera, resolveArrangement, choreographyAt,
} from './dance.js';

/**
 * VRM renderer. Same contract as the procedural scene — `setup(plan)` once,
 * then `renderFrame(shotIndex, t)` per frame — so the Node driver is unchanged.
 *
 * Animation is layered, and the order matters: a Mixamo clip (if any) poses the
 * skeleton first, then procedural motion adds breathing and gesture on top,
 * then expressions and visemes drive the face. Each layer only touches what the
 * one below it left alone.
 */

/**
 * Render resolution. The canvas is drawn at SS times the output size and the
 * frame is downscaled during encoding — supersampling, which is the most
 * effective anti-aliasing available here. Hair strands and the thin lines on a
 * cel-shaded face alias badly at 1080p, and MSAA doesn't touch shader aliasing.
 *
 * At SS=2 that's 2160x3840 per frame. Roughly 4x the pixels and 4x the time,
 * which is affordable when a render may take an hour.
 */
const SS = Number(new URLSearchParams(location.search).get('ss') ?? 2);
const OUT_W = 1080;
const OUT_H = 1920;
const W = OUT_W * SS;
const H = OUT_H * SS;

let renderer, scene, camera, cast = [], shots = [], clock;
let backdropPlane = null, backdropTextures = [], activeBackdrop = -1;
/**
 * Set when the plan carries a `dance` block, which is how a reel identifies
 * itself. Its presence switches the whole renderer over: no dialogue, no
 * visemes, no shot grammar, and one continuous performance underneath the cuts.
 */
let danceGrid = null;
// Accumulated so the plate keeps moving forward across shots rather than
// snapping back to the start of the pan on every cut.
let walkScroll = 0;
const VIDEO_FPS = 30;

const SETS = {
  meadow:  { sky: 0x8fd3f4, ground: 0x6ab04c, fog: 0xa8dcf0, props: 'trees' },
  night:   { sky: 0x141c33, ground: 0x232a45, fog: 0x1d2440, props: 'trees' },
  lab:     { sky: 0xe6ecef, ground: 0xc3ccd4, fog: 0xe6ecef, props: 'boxes' },
  desert:  { sky: 0xf6cf94, ground: 0xdba86a, fog: 0xf2d5a8, props: 'rocks' },
  ocean:   { sky: 0x54b3d6, ground: 0x2b7fa6, fog: 0x6cc0dd, props: 'rocks' },
  indoors: { sky: 0x7a6250, ground: 0x8a6f57, fog: 0x7a6250, props: 'boxes' },
};

function buildSet(name, hasBackdrop) {
  const set = SETS[name] ?? SETS.meadow;
  const group = new THREE.Group();

  scene.background = new THREE.Color(set.sky);
  // Fog separates the cast from the backdrop and hides how shallow the set is.
  scene.fog = new THREE.Fog(set.fog, 5, 22);

  // With a photographic plate the ground becomes a shadow catcher only: a
  // coloured plane would cut a hard horizon across the photo, and the plate
  // already supplies the floor.
  const ground = hasBackdrop
    ? new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.34 }))
    : new THREE.Mesh(
        new THREE.PlaneGeometry(80, 80),
        new THREE.MeshStandardMaterial({ color: set.ground, roughness: 0.95 }),
      );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Primitive trees and boxes read as obvious CG in front of a photograph.
  if (hasBackdrop) return group;

  const rand = (i, m) => (((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1) + 1) % 1 * m;
  for (let i = 0; i < 18; i++) {
    const x = rand(i, 26) - 13;
    const z = -2.5 - rand(i + 40, 14);
    if (Math.abs(x) < 1.8) continue;

    let prop;
    if (set.props === 'trees') {
      prop = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.16, 1.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 }),
      );
      trunk.position.y = 0.65;
      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.75 + rand(i + 9, 0.45), 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.9 }),
      );
      crown.position.y = 1.7;
      prop.add(trunk, crown);
    } else if (set.props === 'rocks') {
      prop = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.42 + rand(i + 3, 0.5)),
        new THREE.MeshStandardMaterial({ color: 0x8a8079, roughness: 1 }),
      );
      prop.position.y = 0.25;
    } else {
      prop = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.1 + rand(i + 5, 0.9), 0.7),
        new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.8 }),
      );
      prop.position.y = 0.55;
    }
    prop.position.set(x, prop.position.y, z);
    prop.castShadow = true;
    group.add(prop);
  }

  return group;
}

export async function setup(plan) {
  // Declared up front: buildSet() below needs to know whether a photographic
  // plate will be present before the plate itself is loaded.
  const plates = plan.backdrops ?? [];
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Supersampling already resolves edges, so the device pixel ratio stays at 1
  // — raising both would multiply cost for no additional quality.
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, W / H, 0.05, 200);
  clock = new THREE.Clock();

  let backdropLighting = false;
  let ambientTint = null;
  const key = new THREE.DirectionalLight(0xfff2e0, 2.5);
  key.position.set(3, 6, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -2;
  key.shadow.bias = -0.0008;
  scene.add(key);
  const hemi = new THREE.HemisphereLight(0xcfe9ff, 0x4a3b2a, 1.0);
  scene.add(hemi);
  const rim = new THREE.DirectionalLight(0xa8dcff, 1.3);
  rim.position.set(-4, 3, -5);
  scene.add(rim);

  scene.add(buildSet(plan.set, plates.length > 0));

  // A generated photoreal plate behind the cast. Anime characters over a
  // photographic background is an established look, and it lifts the setting
  // far past what simple geometry can do. Set as scene.background so it sits
  // behind everything without competing for depth.
  if (plates.length) {
    try {
      // A plane at real depth rather than scene.background.
      //
      // scene.background paints in screen space, so it never shifts as the
      // camera moves — the eye reads it as a photo pinned behind the actors.
      // On a plane it takes perspective and parallax like everything else,
      // which is most of what makes it feel like a location.
      const loader = new THREE.TextureLoader();
      for (const url of plates) {
        const tex = await loader.loadAsync(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        // Source plates are portrait (the image service caps output at
        // 576x1024), so they're mapped onto a wide plane with mirrored
        // wrapping — that widens them without a visible seam.
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(2.2, 1);
        backdropTextures.push(tex);
      }

      const distance = 9;
      const height = 2 * distance * Math.tan((42 * Math.PI) / 360) * 1.5;
      backdropPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(height * 2.4, height),
        // toneMapped:false keeps ACES from desaturating the plate — it is
        // already graded, and tone mapping only greys it down. The slight grey
        // tint pushes it back in depth: distant things lose contrast, and
        // without that cue the background competes with the characters.
        new THREE.MeshBasicMaterial({
          map: backdropTextures[0],
          toneMapped: false,
          fog: false,
          // Only a whisper of grey — enough to sit the plate back in depth
          // without cancelling the saturation it was generated for.
          color: new THREE.Color(0xf2f4f6),
        }),
      );
      backdropPlane.position.set(0, height * 0.34, -distance);

      // Dance framings are lower, further back and much wider than any
      // dialogue shot — a full-length at 42 degrees sees several metres below
      // the plate's bottom edge, and what shows through is the bare scene
      // colour under the dancer's feet. Scaling the plate uniformly is what
      // fixes it without distorting the image: the plane's width is defined as
      // a multiple of its height, so one scale factor moves both and every
      // mirrored tile keeps its aspect ratio.
      if (plan.dance) {
        const DANCE_PLATE = 1.6;
        backdropPlane.scale.setScalar(DANCE_PLATE);
        // Bottom edge dropped well below the lowest framing's sightline; the
        // extra height it gains at the top is free, since nothing looks up.
        backdropPlane.position.y = (height * DANCE_PLATE) / 2 - height * 0.62;
      }

      scene.add(backdropPlane);

      scene.fog = null;
      backdropLighting = true;

      // Bounce light from the backdrop onto the cast. Sampling the plate's
      // average colour and feeding it into the hemisphere light means the
      // characters pick up the location's colour cast — the single strongest
      // cue that they are standing in the scene rather than in front of it.
      try {
        const probe = document.createElement('canvas');
        probe.width = 16;
        probe.height = 28;
        const ctx = probe.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(backdropTextures[0].image, 0, 0, probe.width, probe.height);
        const { data } = ctx.getImageData(0, 0, probe.width, probe.height);
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
        const n = data.length / 4;
        ambientTint = new THREE.Color(r / n / 255, g / n / 255, b / n / 255);
      } catch {
        ambientTint = null;
      }
    } catch (err) {
      console.warn('backdrop failed', err.message);
    }
  }

  // Load avatars sequentially: two 17MB VRMs in parallel spikes memory on an
  // 8GB machine, and load time is not the bottleneck here.
  cast = [];
  for (let i = 0; i < plan.cast.length; i++) {
    const c = plan.cast[i];
    const vrm = await loadVRM(c.avatar);
    const actor = makeActor(vrm, { id: c.id, seed: c.seed ?? i + 1 });

    const spread = plan.cast.length === 1 ? 0 : (i - (plan.cast.length - 1) / 2) * 0.92;
    actor.root.position.x = spread;
    actor.root.rotation.y = plan.cast.length === 1 ? 0 : -spread * 0.55;
    actor.homeX = spread;
    scene.add(actor.root);

    // Optional Mixamo clips, dropped into assets/motions and passed in the plan.
    actor.clips = {};
    actor.clipEnergy = {};
    for (const [name, url] of Object.entries(plan.motions ?? {})) {
      try {
        const { clip, energy } = await loadMixamoClip(url, vrm);
        actor.clips[name] = actor.mixer.clipAction(clip);
        actor.clipEnergy[name] = energy;
      } catch (err) {
        console.warn('motion failed', name, err.message);
      }
    }

    cast.push(actor);
  }

  window.__castRef = cast;
  if (backdropLighting) {
    key.intensity = 1.9;
    renderer.toneMappingExposure = 1.06;
    if (ambientTint) {
      // Sky colour from the plate, ground bounce a warmer, darker version.
      hemi.color.copy(ambientTint);
      hemi.groundColor.copy(ambientTint.clone().offsetHSL(0.02, 0.1, -0.35));
      hemi.intensity = 1.25;
      rim.color.copy(ambientTint.clone().offsetHSL(0, 0.15, 0.15));
    }
  }

  // Retiming and ranking both need facts that only exist once the FBX is
  // loaded — how long the clip is, and how much the retargeted skeleton
  // actually moves — so both are resolved here rather than in the plan, and
  // reported back so the server records what the render really did.
  let danceReport = null;
  if (plan.dance) {
    danceGrid = plan.dance;

    for (const actor of cast) {
      actor.danceSync = {};
      const scored = [];

      for (const name of plan.dance.clips) {
        const action = actor.clips?.[name];
        if (!action) continue;
        const sync = resolveDanceSync(action.getClip().duration, { ...plan.dance, clip: name });
        sync.energy = actor.clipEnergy[name] ?? 0;
        actor.danceSync[name] = sync;
        scored.push(sync);

        // Every candidate runs continuously for the whole reel, muted to zero
        // weight until its phrase. Playback is driven by writing `time`
        // directly rather than by a rate, so each clip can sit at its own
        // phase against one shared clock — which is what lets an incoming move
        // enter mid-flow on the beat instead of restarting from frame one.
        action.reset();
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
        action.timeScale = 1;
        action.weight = 0;
        action.enabled = false;
        action.play();
      }

      if (!scored.length) {
        throw new Error(`No dance clips loaded from: ${plan.dance.clips.join(', ')}`);
      }

      actor.arrangement = resolveArrangement(
        scored, Math.max(1, plan.dance.phrases), plan.dance.arrangement,
      );
      danceReport ??= { clips: scored, arrangement: actor.arrangement };
    }
  }

  shots = plan.shots;
  renderer.render(scene, camera);
  return {
    characters: cast.length,
    motions: Object.keys(plan.motions ?? {}),
    dance: danceReport,
  };
}

function actorById(id) {
  return cast.find((c) => c.id === id) ?? cast[0];
}

/**
 * Camera distance that fits a subject of `height` (and optionally `width`)
 * in frame at a given vertical FOV.
 *
 * Framing is computed rather than hardcoded because our characters are not the
 * same size — the two VRoid models differ by 26cm — so any fixed distance that
 * frames one of them correctly crops or shrinks the other. The portrait aspect
 * makes the horizontal field much narrower than the vertical, so a two-shot is
 * almost always limited by width, not height.
 */
function fitDistance(fovDeg, height, width = 0) {
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  const byHeight = (height / 2) / Math.tan(vFov / 2);
  if (!width) return byHeight;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  return Math.max(byHeight, (width / 2) / Math.tan(hFov / 2));
}

/**
 * Positions the cast for the shot, then hands over to the camera.
 *
 * Everyone normally stands on the same line facing the viewer, which is right
 * for singles and two-shots but makes an over-the-shoulder impossible: with no
 * one between the camera and the speaker there is no shoulder to shoot over,
 * and the shot comes out as a plain medium. For OTS the listener is pushed
 * downstage and both turn to face each other, which is how the shot is staged
 * for real. Every other shot type resets to the neutral line, so the staging
 * cannot leak into the next shot.
 */
/**
 * Over-the-shoulder geometry, in one place because the four values are a set —
 * moving the listener downstage without also moving the camera back turns their
 * hair into a wall across the frame.
 */
const OTS = {
  listenerZ: 0.85,     // how far downstage the listener stands
  camBack: 1.40,       // camera distance behind the listener's head
  lateral: 0.48,       // sideways nudge, to push the shoulder to the frame edge
  camLift: 0.14,       // camera height above the listener's eyeline
  speakerTurn: 0.30,   // the speaker only half-turns: turning them fully to the
                       // listener puts them in profile and loses the face
  listenerTurn: 1.10,  // the listener turns away almost fully — we see their back
};
// Tuning hook: these six values are interdependent, so they are swept together
// against rendered frames rather than adjusted one at a time in the source.
window.__setOTS = (o) => Object.assign(OTS, o);

function stageActors(shot, speaker) {
  const listener = cast.find((c) => c !== speaker);
  const ots = shot.type === 'overShoulder' && Boolean(listener);

  // Which way the listener lies from the speaker. This has to be measured
  // between the two of them once, not per actor: derived from an actor against
  // itself, Math.sign(0) is 0 and the speaker ends up turning a fixed direction
  // regardless of where the listener actually stands — right half the time and
  // backwards the other half, which showed up as the speaker filmed from behind.
  const side = ots ? (Math.sign(listener.homeX - speaker.homeX) || 1) : 1;

  for (const actor of cast) {
    // Mixamo clips carry their own body rotation, and while a clip is driving
    // the procedural layer leaves the hips alone — so "Telling A Secret", which
    // turns the character round to whisper, swung them away from camera and
    // filmed the back of their head. Subtracting the clip's yaw keeps the
    // performance (the lean, the gesture) while holding the staged facing.
    const clipYaw = actor.clipDriven && actor.hips ? actor.hips.rotation.y : 0;

    if (!ots) {
      actor.root.position.z = 0;
      actor.root.position.x = actor.homeX;
      actor.root.rotation.y = (cast.length === 1 ? 0 : -actor.homeX * 0.55) - clipYaw;
      continue;
    }

    const isListener = actor === listener;
    // The listener comes toward the camera and tightens in; the speaker stays
    // put and turns to meet them.
    actor.root.position.z = isListener ? OTS.listenerZ : 0;
    actor.root.position.x = isListener ? actor.homeX - side * 0.16 : actor.homeX;
    actor.root.rotation.y = (isListener
      ? -side * OTS.listenerTurn
      : side * OTS.speakerTurn) - clipYaw;
  }
}

/**
 * Where the speaker's eyes actually are this frame, rather than where they
 * were at rest. Clips move people: "Telling A Secret" leans the whole torso
 * down and forward, which drops the face out of a close shot framed on the
 * rest pose. Tracking the head bone keeps the performance in frame.
 */
function liveEye(actor) {
  const eyeOffset = actor.eyeY - actor.headY;
  const out = new THREE.Vector3();
  if (actor.head) {
    actor.head.getWorldPosition(out);
    out.y += eyeOffset;
    return out;
  }
  return out.set(actor.root.position.x, actor.eyeY, actor.root.position.z);
}

/**
 * The direction the actor's body is actually facing this frame, flattened to
 * the ground plane.
 *
 * Staging sets the root rotation, but a Mixamo clip animates the hips on top of
 * it — "Telling A Secret" turns the body most of the way round to whisper. A
 * camera placed from the ground plan alone ends up behind the shoulder of
 * someone who has turned away, which is how a close shot became the back of a
 * head. Reading the actual bone keeps the face toward camera whatever the clip
 * does. The chest is used rather than the head so a glance doesn't swing the
 * whole camera.
 */
function faceDir(actor) {
  const node = actor.chest ?? actor.spine ?? actor.hips ?? actor.root;
  const dir = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(node.getWorldQuaternion(new THREE.Quaternion()));
  dir.y = 0;
  return dir.lengthSq() < 1e-6 ? new THREE.Vector3(0, 0, 1) : dir.normalize();
}

function frameCamera(shot, t, speaker) {
  const push = 1 - Math.min(t / Math.max(shot.duration, 0.1), 1) * 0.05;
  const other = cast.find((c) => c !== speaker) ?? speaker;
  const head = speaker.headSize;

  // Close shots follow the head; wide shots stay locked to the ground plan, so
  // a gesture doesn't swing the whole frame around.
  const eye = liveEye(speaker);
  const target = new THREE.Vector3(eye.x, eye.y, eye.z);
  // Where the speaker is actually facing, and the horizontal perpendicular to
  // it — close shots are placed in this frame of reference rather than in world
  // axes, so they follow the performance.
  const fwd = faceDir(speaker);
  const rightOf = new THREE.Vector3(fwd.z, 0, -fwd.x);
  /** A camera spot `dist` in front of the face, swung `yaw` radians off-axis. */
  const inFront = (dist, yaw) => new THREE.Vector3()
    .addScaledVector(fwd, Math.cos(yaw) * dist)
    .addScaledVector(rightOf, Math.sin(yaw) * dist)
    .add(eye);

  switch (shot.type) {
    case 'full': {
      camera.fov = 40;
      // Headroom above the crown and clearance below the feet, or the shot
      // reads as a mistake rather than a full-length.
      const d = fitDistance(40, speaker.topY * 1.24, 0.95);
      camera.position.set(speaker.homeX + 0.1, speaker.topY * 0.56, d * push);
      target.set(speaker.homeX, speaker.topY * 0.48, 0);
      break;
    }
    case 'closeup': {
      // Head and a little shoulder, with the eyes a third down the frame —
      // the standard portrait placement.
      camera.fov = 30;
      const d = fitDistance(30, head * 2.0);
      // A few degrees off-axis so it is a portrait, not a passport photo.
      camera.position.copy(inFront(d * push, 0.20));
      camera.position.y = eye.y + 0.02;
      target.set(eye.x, eye.y - head * 0.16, eye.z);
      break;
    }
    case 'wide': {
      // Must fit *both* characters, so it is framed to the taller one and to
      // the full width of the pair — never to whoever happens to be speaking.
      camera.fov = 42;
      const tallest = Math.max(...cast.map((c) => c.topY));
      const xs = cast.map((c) => c.homeX);
      // Just enough width for both bodies plus a little air. Padding this
      // generously is what pushed the camera back far enough to make the
      // characters small and the frame mostly sky.
      // Wide enough for a raised arm: a waving gesture reaches well past the
      // body, and padding sized to the body alone cropped it at the edge.
      const spanX = (Math.max(...xs) - Math.min(...xs)) + 0.95;
      const d = fitDistance(42, tallest * 1.10, spanX);
      camera.position.set(0, tallest * 0.56, d * push);
      target.set(0, tallest * 0.46, 0);
      break;
    }
    case 'overShoulder': {
      // Placed behind the listener's head rather than swung off the speaker's
      // eyeline: at 9:16 the horizontal field is only about 20 degrees, so a
      // shoulder set off-axis falls straight out of frame. Directly behind
      // them, their head and shoulder hold the near corner.
      camera.fov = 36;
      const listener = new THREE.Vector3(
        other.root.position.x, other.eyeY, other.root.position.z,
      );
      const away = listener.clone().sub(eye).setY(0).normalize();
      const lateral = new THREE.Vector3(-away.z, 0, away.x)
        .multiplyScalar(OTS.lateral * (Math.sign(rightOf.dot(away)) || 1));

      camera.position.copy(listener)
        .addScaledVector(away, OTS.camBack * push)
        .add(lateral);
      camera.position.y = other.eyeY + OTS.camLift;
      break;
    }
    case 'lowAngle': {
      // Low enough to actually look up at the speaker.
      camera.fov = 42;
      const d = fitDistance(42, head * 4.6);
      camera.position.copy(inFront(d * push, 0.24));
      camera.position.y = eye.y * 0.30;
      target.set(eye.x, eye.y - head * 0.05, eye.z);
      break;
    }
    case 'walkTalk': {
      // A tracking three-quarter shot from slightly ahead, so both characters
      // stay in frame and the moving background is visible past them.
      camera.fov = 40;
      const tallest = Math.max(...cast.map((c) => c.topY));
      const d = fitDistance(40, tallest * 0.95, 1.5);
      camera.position.set(speaker.homeX * 0.4 + 0.55, speaker.eyeY - 0.18, d * push);
      target.set(speaker.homeX * 0.4, speaker.eyeY - 0.22, 0);
      break;
    }
    default: { // medium — waist up
      camera.fov = 36;
      const d = fitDistance(36, head * 4.6);
      camera.position.copy(inFront(d * push, 0.18));
      camera.position.y = eye.y - 0.06;
      target.set(eye.x, eye.y - head * 0.55, eye.z);
    }
  }

  camera.position.x += Math.sin(t * 0.7) * 0.02;
  camera.position.y += Math.cos(t * 0.9) * 0.015;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
}

/** Blends the viseme set for the cue active at time `t`. */
function applyVisemes(actor, cues, t, talking) {
  for (const name of ['aa', 'ih', 'ou', 'ee', 'oh']) actor.setExpression(name, 0);
  if (!talking) return 0;

  const cue = cues.find((q) => t >= q.start && t < q.end);
  const shapes = VISEME_MAP[cue?.value ?? 'X'] ?? {};
  let openness = 0;
  for (const [name, weight] of Object.entries(shapes)) {
    actor.setExpression(name, weight);
    openness = Math.max(openness, weight);
  }
  return openness;
}

/**
 * Picks the motion clip for an actor on a shot.
 *
 * Clips are matched by filename, so dropping `annoyed.fbx` into assets/motions
 * is all it takes to give that emotion its own body animation. Falls back
 * through emotion -> talking/idle -> nothing, so a partial set still works.
 */
function clipFor(actor, emotion, talking, walking, named) {
  const clips = actor.clips ?? {};
  // A clip named in the script wins over everything: the whole point of
  // writing it there is to override the automatic choice.
  if (named && clips[named]) return named;
  // On a walk-and-talk the legs must keep the walk cycle — an emotion clip
  // would plant the character mid-stride while the background keeps moving.
  if (walking && clips.walk) return 'walk';
  const order = talking
    ? [emotion, 'talking', 'idle']
    : [`${emotion}_listen`, 'listening', 'idle'];
  return order.find((name) => clips[name]) ?? null;
}

/**
 * Slow drift and plate swaps for the photographic backdrop.
 *
 * `absolute` is the clock the drift is keyed to. Dialogue passes the default,
 * which restarts per shot with a per-shot phase offset; reels pass their global
 * time so the pan carries straight through a cut instead of jumping.
 */
function updateBackdrop(shot, shotIndex, t, absolute = shotIndex * 3.1 + t) {
  // Real locations are never still, and a completely static background is the
  // strongest cue that a shot is fake. The pan is slower than the camera move
  // so it still reads as distant.
  if (backdropTextures.length && backdropPlane) {
    // Swap the plate when the shot calls for a different location.
    const index = Math.min(shot.backdrop ?? 0, backdropTextures.length - 1);
    if (index !== activeBackdrop) {
      backdropPlane.material.map = backdropTextures[index];
      backdropPlane.material.needsUpdate = true;
      activeBackdrop = index;
    }
    const tex = backdropTextures[index];

    if (shot.type === 'walkTalk') {
      // Scroll the plate fast enough to sell forward movement. Mirrored
      // wrapping means it can pan indefinitely without hitting a seam, and the
      // characters walk on the spot while the world slides past them.
      walkScroll += 0.055 / VIDEO_FPS;
      tex.offset.x = walkScroll;
      tex.offset.y = 0.004 * Math.sin(absolute * 0.4);
    } else {
      // Idle drift — real locations are never perfectly still.
      tex.offset.x = walkScroll + 0.02 * Math.sin(absolute * 0.035) + absolute * 0.0016;
      tex.offset.y = 0.006 * Math.sin(absolute * 0.021);
    }
  }
  if (backdropPlane) {
    backdropPlane.position.x = Math.sin(shotIndex * 3.1 + t * 0.05) * 0.15;
  }
}

/**
 * One frame of a dance reel.
 *
 * Structurally much simpler than the dialogue path: the clip owns the entire
 * body, so every procedural layer below the neck is skipped rather than
 * blended, and the only per-frame decisions are the loop phase and the camera.
 * All of it is keyed to `globalT` — the reel's own clock — so a cut between
 * camera setups is invisible to the performance underneath it.
 */
function renderDanceFrame(shot, shotIndex, t) {
  const globalT = (shot.tOffset ?? 0) + t;
  const actor = actorById(shot.speakerId);

  // Which move this phrase belongs to, and the crossfade into it. Every clip is
  // parked at its own phase on the shared clock; only the weights change, so a
  // move swap costs one blended frame rather than a restart.
  const choreo = choreographyAt(globalT, danceGrid, actor.arrangement);
  for (const [name, action] of Object.entries(actor.clips ?? {})) {
    let weight = 0;
    if (name === choreo.to) weight += choreo.blend;
    if (name === choreo.from) weight += 1 - choreo.blend;

    action.weight = weight;
    // Disabled actions are skipped by the mixer, so the other twenty-nine
    // candidates cost nothing per frame.
    action.enabled = weight > 0.001;
    if (action.enabled) action.time = clipTime(globalT, actor.danceSync[name], danceGrid);
  }
  // Zero delta: every action's time was just written absolutely, so the mixer
  // only has to evaluate and blend them. Advancing it by a delta instead would
  // make the output depend on how many frames had been drawn before this one.
  actor.mixer.update(0);
  actor.clipDriven = true;

  // The clip has the body, so the face is the only thing left to act with.
  // A held smile and blinks; no visemes, because nobody is speaking.
  actor.clearExpressions();
  actor.setExpression('happy', 0.75);
  const blink = (globalT + (actor.seed % 10)) % 4.6;
  if (blink < 0.14) actor.setExpression('blink', Math.sin((blink / 0.14) * Math.PI));

  // Staged at the origin, and the clip's own yaw is deliberately *not*
  // subtracted the way `stageActors` does it for dialogue: when a dance turns
  // the body that is the move, not a staging error to be corrected.
  actor.root.position.set(0, 0, 0);
  actor.root.rotation.y = 0;

  // Spring bones (hair, skirt) need a delta to simulate against — and on a
  // dance they are doing most of the work selling the motion.
  actor.vrm.update(1 / VIDEO_FPS);

  updateBackdrop(shot, shotIndex, t, globalT);
  // The clip has moved bones; the camera reads world positions off them.
  scene.updateMatrixWorld(true);
  frameDanceCamera(camera, shot, t, globalT, actor, danceGrid, liveEye(actor));
  renderer.render(scene, camera);
}

export function renderFrame(shotIndex, t) {
  const shot = shots[shotIndex];
  if (danceGrid) return renderDanceFrame(shot, shotIndex, t);

  const speaker = actorById(shot.speakerId);

  for (const actor of cast) {
    const talking = actor.id === shot.speakerId;
    const phase = (actor.seed % 10) + (actor.homeX + 1) * 3;

    // --- body animation clip (Mixamo), when one is installed ---
    // Rendering is frame-by-frame with an explicit time, so the mixer is driven
    // with setTime rather than update(delta) — otherwise output would depend on
    // wall-clock timing and stop being reproducible.
    const walking = shot.type === 'walkTalk';
    // Only the speaker follows a scripted clip; the listener stays reactive.
    const wanted = clipFor(actor, shot.emotion, talking, walking, talking ? shot.animation : null);
    if (wanted !== actor.activeClip) {
      for (const action of Object.values(actor.clips ?? {})) action.stop();
      if (wanted) {
        const action = actor.clips[wanted];
        // Play once, stretched to the length of the line, instead of looping.
        // A 1.5s clip on a 3s line used to run twice, which reads as a twitch
        // repeating rather than one continuous performance.
        action.reset();
        if (walking) {
          // A walk cycle is meant to repeat — stretching one step over a whole
          // line would be slow motion, and the feet would slide.
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.clampWhenFinished = false;
          action.timeScale = 1;
        } else {
          const clipLength = action.getClip().duration || shot.duration;
          const stretch = clipLength / Math.max(shot.duration, 0.2);
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
          // Clamped so a very short clip doesn't crawl, and a long one doesn't
          // race: below ~0.4 it looks frozen, above ~1.5 it looks sped up.
          action.timeScale = Math.min(Math.max(stretch, 0.4), 1.5);
        }
        action.play();
      }
      actor.activeClip = wanted;
    }
    if (wanted) actor.mixer.setTime(t);
    const clipDriven = Boolean(wanted);
    actor.clipDriven = clipDriven;

    actor.clearExpressions();

    // --- emotion layer ---
    const emotion = EMOTION_MAP[shot.emotion] ?? EMOTION_MAP.neutral;
    const strength = talking ? 1 : 0.4;
    for (const [name, weight] of Object.entries(emotion)) {
      actor.setExpression(name, weight * strength);
    }

    // --- viseme layer, on top of emotion ---
    const openness = applyVisemes(actor, shot.cues, t, talking);

    // --- blink ---
    const blinkCycle = (t + phase) % 4.6;
    if (blinkCycle < 0.14) {
      actor.setExpression('blink', Math.sin((blinkCycle / 0.14) * Math.PI));
    }

    // --- posture: emotion expressed through the whole body ---
    const post = POSTURE[shot.emotion] ?? POSTURE.neutral;
    const pStrength = talking ? 1 : 0.5;
    const breath = Math.sin(t * 1.5 + phase) * 0.012;

    if (actor.spine && !clipDriven) {
      actor.spine.rotation.x = breath + post.lean * pStrength;
      actor.spine.rotation.y = post.twist * pStrength;
    }
    if (actor.chest && !clipDriven) actor.chest.rotation.x = breath * 0.6 + post.lean * 0.4 * pStrength;
    if (actor.hips && !clipDriven) {
      actor.hips.position.y = actor.restHipsY + Math.sin(t * 1.5 + phase) * 0.006;
      // Weight shift from foot to foot, slow enough to read as idling.
      actor.hips.rotation.y = Math.sin(t * 0.55 + phase) * 0.04 + post.twist * 0.5 * pStrength;
      actor.hips.rotation.z = Math.sin(t * 0.38 + phase) * 0.02;
    }
    if (!clipDriven) {
      for (const key of ['leftShoulder', 'rightShoulder']) {
        const bone = actor.arms[key];
        if (bone) bone.rotation.z = (key === 'leftShoulder' ? -1 : 1) * post.shoulders * pStrength;
      }
    }

    // Head: the speaker addresses camera, the listener turns to the speaker.
    // Walking side by side, they glance across at each other rather than
    // turning fully, which would stop them facing where they're going.
    const lookAt = walking
      ? Math.sign(speaker.homeX - actor.homeX) * (talking ? 0.25 : 0.4)
      : talking ? 0 : Math.sign(speaker.homeX - actor.homeX) * 0.5;
    if (actor.head && !clipDriven) {
      actor.head.rotation.y = lookAt * 0.6 + Math.sin(t * 1.1 + phase) * 0.05;
      // Speech nods driven by mouth openness, so emphasis lands on loud vowels.
      actor.head.rotation.x = Math.sin(t * 0.8 + phase) * 0.03 + openness * 0.12;
      actor.head.rotation.z = post.headTilt * pStrength + Math.sin(t * 0.6 + phase) * 0.02;
    }
    if (actor.neck) actor.neck.rotation.y = lookAt * 0.4;

    // --- hand gestures ---
    // The speaker cycles through gestures suited to the emotion, holding each
    // for roughly a second and easing between them. A listener settles into the
    // emotion's first pose and stays there.
    const set = GESTURE_SETS[shot.emotion] ?? GESTURE_SETS.neutral;
    let pose;
    if (talking) {
      const beat = t / 1.15;
      const from = GESTURES[set[Math.floor(beat) % set.length]];
      const to = GESTURES[set[(Math.floor(beat) + 1) % set.length]];
      // Ease in/out of each hold so the arms never snap between poses.
      const k = beat % 1;
      const blend = k < 0.35 ? 0 : k > 0.75 ? 1 : (k - 0.35) / 0.4;
      const eased = blend * blend * (3 - 2 * blend);
      pose = {
        left: from.left.map((v, i) => v + (to.left[i] - v) * eased),
        right: from.right.map((v, i) => v + (to.right[i] - v) * eased),
      };
    } else {
      pose = GESTURES[set[0]];
    }

    const { arms, rest } = actor;
    // Speech adds a small live tremor on top of the held pose.
    const live = talking ? (0.35 + openness) * post.energy : 0;
    const sides = [
      ['leftUpper', 'leftLower', pose.left, -1],
      ['rightUpper', 'rightLower', pose.right, 1],
    ];
    // A Mixamo clip already animates the arms; layering our gestures on top
    // produces a fight between the two and looks broken.
    for (const [upperKey, lowerKey, target, dir] of clipDriven ? [] : sides) {
      const upper = arms[upperKey];
      const lower = arms[lowerKey];
      const amount = talking ? 1 : 0.55;
      if (upper) {
        upper.rotation.x = rest[upperKey].x + target[0] * amount
          + Math.sin(t * 2.6 + phase + dir) * 0.05 * live;
        upper.rotation.z = rest[upperKey].z + (target[1] + dir * post.armIn) * amount;
      }
      if (lower) {
        lower.rotation.z = rest[lowerKey].z + target[2] * amount
          + Math.cos(t * 2.9 + phase + dir) * 0.06 * live;
      }
    }

    // Spring bones (hair, clothing) need a delta to simulate against.
    actor.vrm.update(1 / 30);
  }

  updateBackdrop(shot, shotIndex, t);

  stageActors(shot, speaker);
  // Staging and the animation clips have both moved bones by now; the camera
  // reads world positions off them, so the matrices have to be current first.
  scene.updateMatrixWorld(true);
  frameCamera(shot, t, speaker);
  renderer.render(scene, camera);
}

window.Scene = { setup, renderFrame };
