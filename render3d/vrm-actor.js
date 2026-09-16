import * as THREE from 'three';
import { GLTFLoader } from './jsm/loaders/GLTFLoader.js';
import { FBXLoader } from './jsm/loaders/FBXLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './three-vrm.module.js';

/**
 * Loads a VRM avatar and exposes the same handle shape the procedural
 * characters used, so the scene code doesn't care which kind it's driving.
 *
 * VRM carries two things the procedural rig had to fake: a standard humanoid
 * skeleton (so body motion is retargetable) and named expressions including
 * visemes, so lip sync drives real mouth shapes rather than a hinged jaw.
 */

/**
 * Rhubarb emits Preston Blair mouth shapes; VRM exposes Japanese-style vowel
 * visemes. This is the bridge between them. Values are weights, not booleans —
 * several shapes read best as a blend.
 */
const VISEME_MAP = {
  X: {},                        // rest
  A: {},                        // closed (M/B/P)
  B: { ih: 0.5 },               // slightly open
  C: { aa: 0.55, ih: 0.2 },     // open
  D: { aa: 1.0 },               // wide open
  E: { oh: 0.7 },               // rounded
  F: { ou: 0.85 },              // puckered
  G: { ee: 0.5, ih: 0.3 },      // F/V teeth
  H: { ee: 0.7 },               // L
};

/**
 * Our eight script emotions onto VRM's preset expression names.
 * Weights run near 1.0 — VRM preset expressions are subtle by design, and
 * anything below ~0.8 simply doesn't read at Shorts size.
 */
const EMOTION_MAP = {
  neutral:   {},
  happy:     { happy: 1.0 },
  excited:   { happy: 1.0, surprised: 0.45 },
  surprised: { surprised: 1.0 },
  annoyed:   { angry: 1.0 },
  confused:  { sad: 0.5, surprised: 0.5 },
  smug:      { happy: 0.7, relaxed: 0.8 },
  sad:       { sad: 1.0 },
};

/**
 * Whole-body attitude per emotion. Facial expression alone reads as a talking
 * head; posture is what makes an emotion legible in a wide or medium shot.
 *
 *   lean      spine pitch — forward is engaged, back is recoiling
 *   twist     hip/spine yaw, for turning away or squaring up
 *   shoulders raise, for a shrug or a slump
 *   headTilt  roll, which carries attitude more than any other single value
 *   armIn     arms pulled toward the body (defensive) or opened out
 *   energy    multiplies gesture amplitude while speaking
 */
const POSTURE = {
  neutral:   { lean:  0.00, twist:  0.00, shoulders:  0.00, headTilt:  0.00, armIn: 0.00, energy: 1.0 },
  happy:     { lean:  0.05, twist:  0.00, shoulders:  0.05, headTilt:  0.07, armIn: -0.052, energy: 1.4 },
  excited:   { lean:  0.12, twist:  0.00, shoulders:  0.10, headTilt:  0.10, armIn: -0.122, energy: 2.1 },
  surprised: { lean: -0.14, twist:  0.00, shoulders:  0.16, headTilt: -0.05, armIn: -0.105, energy: 1.6 },
  annoyed:   { lean:  0.07, twist: -0.14, shoulders: -0.05, headTilt: -0.10, armIn:  0.30, energy: 1.2 },
  confused:  { lean: -0.05, twist:  0.10, shoulders:  0.08, headTilt:  0.20, armIn:  0.10, energy: 0.9 },
  smug:      { lean: -0.07, twist:  0.12, shoulders: -0.04, headTilt:  0.14, armIn:  0.25, energy: 0.8 },
  sad:       { lean:  0.13, twist:  0.00, shoulders: -0.16, headTilt: -0.16, armIn:  0.20, energy: 0.6 },
};

/**
 * Hand gestures, as offsets from the rest pose: [upperX, upperZ, lowerZ].
 *
 * The key to these reading as natural rather than as a T-pose: real people
 * gesture with their **forearms**, elbows staying close to the ribs. So upperZ
 * (which swings the whole arm out sideways) is kept small, while upperX (arm
 * forward) and lowerZ (elbow bend) do the work. An earlier version had large
 * upperZ values and every pose looked like a scarecrow.
 */
const GESTURES = {
  rest:      { left: [0.00, 0.00, -0.10], right: [0.00, 0.00, 0.10] },
  // Forearms up and open in front of the chest — the default "explaining" pose.
  present:   { left: [-0.32, 0.10, -0.80], right: [-0.32, -0.10, 0.80] },
  // One hand raised, elbow tucked.
  pointUp:   { left: [0.00, 0.02, -0.20], right: [-0.55, -0.12, 1.15] },
  // Point across at the other character.
  pointAt:   { left: [0.00, 0.02, -0.20], right: [-0.62, -0.20, 0.55] },
  // Palms up, elbows in — a shrug is forearms, not shoulders.
  shrug:     { left: [-0.22, 0.16, -0.95], right: [-0.22, -0.16, 0.95] },
  // Emphatic downbeat on a word.
  chop:      { left: [0.00, 0.02, -0.20], right: [-0.40, -0.08, 0.95] },
  // Folded arms sit low and tight.
  crossed:   { left: [-0.30, 0.26, -1.35], right: [-0.30, -0.26, 1.35] },
  handsHip:  { left: [-0.05, 0.30, -1.25], right: [-0.05, -0.30, 1.25] },
};

/** Which gestures suit which emotion, cycled through while a character speaks. */
const GESTURE_SETS = {
  neutral:   ['rest', 'present'],
  happy:     ['present', 'pointUp', 'rest'],
  excited:   ['pointUp', 'present', 'chop'],
  surprised: ['shrug', 'present'],
  annoyed:   ['crossed', 'pointAt', 'handsHip'],
  confused:  ['shrug', 'rest'],
  smug:      ['crossed', 'handsHip'],
  sad:       ['rest', 'crossed'],
};

const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => new VRMLoaderPlugin(parser));

const fbxLoader = new FBXLoader();

/** Mixamo bone names → VRM humanoid bone names. */
const MIXAMO_TO_VRM = {
  mixamorigHips: 'hips', mixamorigSpine: 'spine', mixamorigSpine1: 'chest',
  mixamorigSpine2: 'upperChest', mixamorigNeck: 'neck', mixamorigHead: 'head',
  mixamorigLeftShoulder: 'leftShoulder', mixamorigLeftArm: 'leftUpperArm',
  mixamorigLeftForeArm: 'leftLowerArm', mixamorigLeftHand: 'leftHand',
  mixamorigRightShoulder: 'rightShoulder', mixamorigRightArm: 'rightUpperArm',
  mixamorigRightForeArm: 'rightLowerArm', mixamorigRightHand: 'rightHand',
  mixamorigLeftUpLeg: 'leftUpperLeg', mixamorigLeftLeg: 'leftLowerLeg',
  mixamorigLeftFoot: 'leftFoot', mixamorigLeftToeBase: 'leftToes',
  mixamorigRightUpLeg: 'rightUpperLeg', mixamorigRightLeg: 'rightLowerLeg',
  mixamorigRightFoot: 'rightFoot', mixamorigRightToeBase: 'rightToes',
};

export async function loadVRM(url) {
  const gltf = await gltfLoader.loadAsync(url);
  const vrm = gltf.userData.vrm;

  // Frustum culling on skinned meshes causes limbs to pop out of frame during
  // close-ups; combining morphs is a straight performance win.
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; if (o.isMesh) o.castShadow = true; });

  // VRM faces -Z by default; rotate so the avatar looks down +Z toward camera.
  VRMUtils.rotateVRM0(vrm);

  return vrm;
}

/**
 * How much each bone contributes to how *big* a movement looks.
 *
 * Used to score dance clips so the choreographer can rank them. A bone's
 * rotation speed is not the same as its visual impact: a hip swing reads across
 * the whole silhouette, an identical rotation of a toe reads as nothing. These
 * are silhouette weights, not physics.
 */
const ENERGY_WEIGHT = {
  hips: 3, spine: 2, chest: 2, upperChest: 1.5, neck: 0.5, head: 0.6,
  leftShoulder: 1, rightShoulder: 1,
  leftUpperArm: 2, rightUpperArm: 2, leftLowerArm: 1.5, rightLowerArm: 1.5,
  leftHand: 0.3, rightHand: 0.3,
  leftUpperLeg: 2, rightUpperLeg: 2, leftLowerLeg: 1.5, rightLowerLeg: 1.5,
  leftFoot: 0.4, rightFoot: 0.4, leftToes: 0.1, rightToes: 0.1,
};

/**
 * Retargets a Mixamo FBX clip onto a VRM's normalised humanoid rig.
 *
 * Mixamo animates in its own skeleton and scale, so tracks have to be renamed
 * to VRM bone names and positional tracks rescaled by the hip-height ratio —
 * otherwise the avatar either doesn't move or launches into the sky.
 *
 * Returns the clip alongside an `energy` score — mean silhouette-weighted
 * angular speed, in radians per second. It is computed here rather than
 * anywhere downstream because this is the only place that still knows which
 * VRM bone each track belongs to: by the time the tracks are named they carry
 * the model's own node names, which differ between avatars.
 */
export async function loadMixamoClip(url, vrm) {
  const asset = await fbxLoader.loadAsync(url);
  const clip = asset.animations[0];
  if (!clip) throw new Error(`No animation track in ${url}`);

  const tracks = [];
  const restRotation = new THREE.Quaternion();
  const parentRestRotation = new THREE.Quaternion();
  const _q = new THREE.Quaternion();
  const _qa = new THREE.Quaternion();
  const _qb = new THREE.Quaternion();
  let energyWeighted = 0;
  let energyDivisor = 0;

  const mixamoHips = asset.getObjectByName('mixamorigHips');
  const vrmHips = vrm.humanoid.getNormalizedBoneNode('hips');
  if (!mixamoHips || !vrmHips) throw new Error('Missing hips bone for retargeting.');

  const motionHipsHeight = mixamoHips.position.y;
  const vrmHipsHeight = Math.abs(vrmHips.getWorldPosition(new THREE.Vector3()).y);
  const scale = vrmHipsHeight / motionHipsHeight;

  for (const track of clip.tracks) {
    const [mixamoName, prop] = track.name.split('.');
    const vrmBoneName = MIXAMO_TO_VRM[mixamoName];
    const node = vrm.humanoid.getNormalizedBoneNode(vrmBoneName);
    if (!node) continue;

    const source = asset.getObjectByName(mixamoName);
    source.getWorldQuaternion(restRotation);
    source.parent.getWorldQuaternion(parentRestRotation);

    if (track instanceof THREE.QuaternionKeyframeTrack) {
      const values = Float32Array.from(track.values);
      for (let i = 0; i < values.length; i += 4) {
        _q.fromArray(values, i);
        _q.premultiply(parentRestRotation).multiply(restRotation.clone().invert());
        _q.toArray(values, i);
      }

      // Total rotation travelled, measured on the rebased values — the motion
      // the avatar actually performs, not what the source skeleton did.
      const weight = ENERGY_WEIGHT[vrmBoneName];
      if (weight) {
        let travelled = 0;
        for (let i = 4; i < values.length; i += 4) {
          _qa.fromArray(values, i - 4);
          _qb.fromArray(values, i);
          // Quaternion double-cover: q and -q are the same rotation, so the
          // dot product is taken absolute or every other keyframe reads as a
          // 180-degree flip.
          travelled += 2 * Math.acos(Math.min(1, Math.abs(_qa.dot(_qb))));
        }
        energyWeighted += weight * travelled;
        energyDivisor += weight;
      }

      tracks.push(new THREE.QuaternionKeyframeTrack(`${node.name}.quaternion`, track.times, values));
    } else if (track instanceof THREE.VectorKeyframeTrack && prop === 'position') {
      const values = Float32Array.from(track.values).map((v) => v * scale);

      // Strip horizontal root motion. Even clips Mixamo calls "in place" carry
      // some hip translation, and over a shot that drifts the character across
      // the set — in a close-up it walks straight into the camera. Vertical
      // motion is kept, since that's the weight shift that makes an idle read
      // as alive.
      if (vrmBoneName === 'hips') {
        for (let i = 0; i < values.length; i += 3) {
          values[i] = 0;      // x
          values[i + 2] = 0;  // z
        }
      }

      tracks.push(new THREE.VectorKeyframeTrack(`${node.name}.position`, track.times, values));
    }
  }

  const retargeted = new THREE.AnimationClip(clip.name, clip.duration, tracks);
  const energy = energyDivisor > 0 && retargeted.duration > 0
    ? energyWeighted / energyDivisor / retargeted.duration
    : 0;

  return { clip: retargeted, energy };
}

/**
 * Wraps a loaded VRM in the handle interface the renderer expects, and adds
 * procedural body motion so avatars are alive even with no Mixamo clip loaded.
 */
export function makeActor(vrm, { id, seed = 1 } = {}) {
  const humanoid = vrm.humanoid;
  const bone = (n) => humanoid.getNormalizedBoneNode(n);

  const head = bone('head');
  const neck = bone('neck');
  const chest = bone('upperChest') ?? bone('chest');
  const spine = bone('spine');
  const hips = bone('hips');

  const arms = {
    leftUpper: bone('leftUpperArm'), leftLower: bone('leftLowerArm'),
    rightUpper: bone('rightUpperArm'), rightLower: bone('rightLowerArm'),
    leftShoulder: bone('leftShoulder'), rightShoulder: bone('rightShoulder'),
  };

  // Rest pose: VRM's T-pose has arms straight out, which looks wrong standing
  // still. Bring them down and slightly in. Signs are negative-left /
  // positive-right — inverted, the arms lift into a victory pose.
  const REST = {
    leftUpper: new THREE.Euler(0.06, 0, -1.24),
    rightUpper: new THREE.Euler(0.06, 0, 1.24),
    leftLower: new THREE.Euler(0, -0.3, -0.12),
    rightLower: new THREE.Euler(0, 0.3, 0.12),
  };
  for (const [key, euler] of Object.entries(REST)) arms[key]?.rotation.copy(euler);

  // Matrices must be current before reading world positions. The hips' rest
  // height also has to be captured: assigning hips.position.y absolutely, rather
  // than offsetting from rest, drops the whole body through the floor.
  vrm.scene.updateMatrixWorld(true);
  const restHipsY = hips ? hips.position.y : 0;

  const headHeight = head ? head.getWorldPosition(new THREE.Vector3()).y : 1.4;

  // The head *bone* sits at the base of the skull, not at the face. Aiming a
  // closeup there puts the eyes in the top half and crops the crown, so measure
  // the two heights that actually matter for framing:
  //   eyeY  - where a closeup should look
  //   topY  - the real crown, including hair, for fitting a whole body in frame
  // VRoid models vary a lot in height (our two differ by 26cm), so nothing here
  // can be a shared constant.
  const eyeBone = humanoid.getNormalizedBoneNode?.('leftEye')
    ?? humanoid.getNormalizedBoneNode?.('rightEye');
  const eyeY = eyeBone
    ? eyeBone.getWorldPosition(new THREE.Vector3()).y
    : headHeight + (head ? 0.06 : 0.1);

  const bounds = new THREE.Box3().setFromObject(vrm.scene);
  const topY = Number.isFinite(bounds.max.y) ? bounds.max.y : headHeight + 0.2;
  const totalHeight = topY;
  // Head size drives closeup distance, so a short character isn't framed wider
  // than a tall one at the same camera range.
  const headSize = Math.max(0.16, (topY - headHeight) * 1.7);

  const expressions = vrm.expressionManager;
  const available = new Set(expressions?.expressions?.map((e) => e.expressionName) ?? []);

  return {
    id, seed, vrm, humanoid,
    root: vrm.scene,
    head, neck, chest, spine, hips, arms, rest: REST, restHipsY,
    expressions, available,
    headY: headHeight,
    eyeY,
    topY,
    headSize,
    totalHeight,
    mixer: new THREE.AnimationMixer(vrm.scene),
    currentAction: null,
    /** Sets an expression weight, ignoring names this model doesn't have. */
    setExpression(name, weight) {
      if (available.has(name)) expressions.setValue(name, weight);
    },
    clearExpressions() {
      for (const n of available) expressions.setValue(n, 0);
    },
  };
}

export { VISEME_MAP, EMOTION_MAP, POSTURE, GESTURES, GESTURE_SETS };
