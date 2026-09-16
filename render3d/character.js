import * as THREE from 'three';

/**
 * Procedural cartoon characters, built from a seed.
 *
 * Rigid parts rather than skinned meshes — a stop-motion puppet, not a rigged
 * mesh. That buys no skinning cost per frame, no rigging step, and no external
 * model files to license. A character is a pure function of its seed, so the
 * cast auto-generates and stays reproducible.
 *
 * `kind` selects the body plan: 'boy'/'girl' are humans, 'creature' is animal.
 */

/**
 * Deterministic PRNG. splitmix32 rather than xorshift: xorshift has weak
 * avalanche on small inputs, so seeds like 101/202/303 produced near-identical
 * first outputs and the whole cast came out one colour.
 */
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x9e3779b9) | 0;
    let t = s ^ (s >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

const FURS = [0xf2913d, 0x8c5a3c, 0xe8e4dc, 0x4a4a52, 0xd9534f, 0x6ba368, 0x5b7fbd, 0xc9a227];
const SKINS = [0xf6d5bb, 0xecc0a0, 0xd9a074, 0xb87c50, 0x8d5a34, 0x6b4227];
const HAIRS = [0x241812, 0x3d2417, 0x6b4423, 0xa9713a, 0xd8b25c, 0x14141a, 0x8c3b2f];
const ACCENTS = [0xfff3d6, 0xffe0b2, 0xf6f6f6, 0xffd9e0];
const CLOTHES = [0x2e5f8a, 0xc0392b, 0x27795b, 0x7d4b9e, 0xd68910, 0x36485c, 0x2c9c8f, 0xe0668a];

const SNOUTS = ['round', 'long', 'flat'];
const EARS = ['round', 'pointed', 'floppy'];
const BOY_HAIR = ['short', 'messy', 'curtain'];
const GIRL_HAIR = ['long', 'ponytail', 'bunches', 'bob'];

export function characterSpec(seed, kind = 'creature') {
  const r = rng(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const human = kind === 'boy' || kind === 'girl';

  return {
    seed, kind, human,
    skin: human ? pick(SKINS) : pick(FURS),
    hair: pick(HAIRS),
    hairStyle: kind === 'girl' ? pick(GIRL_HAIR) : pick(BOY_HAIR),
    belly: pick(ACCENTS),
    clothing: pick(CLOTHES),
    trousers: pick(CLOTHES),
    ears: pick(EARS),
    snout: pick(SNOUTS),
    /**
     * Head-to-body ratio drives the whole read. Roughly 1:5 looks like a
     * stylised child; the old 1:3 read as a toy. Kept as an explicit ratio so
     * proportions stay coherent when other dimensions change.
     */
    headRatio: human ? 0.205 + r() * 0.03 : 0.26 + r() * 0.05,
    build: 0.9 + r() * 0.22,
    eyeScale: human ? 1.0 + r() * 0.22 : 0.85 + r() * 0.5,
    earScale: 0.8 + r() * 0.6,
    hasGlasses: r() > 0.72,
    hasHat: !human && r() > 0.65,
    hatColor: pick(CLOTHES),
    lashes: kind === 'girl',
  };
}

/** Skin: soft, slightly waxy, with a touch of sheen so it isn't flat plastic. */
function skinMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.7, sheen: 0.35,
    sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.18), sheenRoughness: 0.8,
  });
}

/** Hair: darker, glossier, with a specular sheen along the strands. */
function hairMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.35,
    sheen: 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.4,
  });
}

/** Cloth: matte, with sheen to suggest woven fibre rather than painted plastic. */
function clothMaterial(color) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.92, sheen: 0.5,
    sheenColor: new THREE.Color(color).offsetHSL(0, -0.1, 0.25), sheenRoughness: 0.9,
  });
}

function basic(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...opts });
}

/**
 * A head, not a ball.
 *
 * Starts from a sphere and displaces vertices: the lower half tapers to a jaw,
 * the chin pushes forward, the cranium widens and flattens at the back, and the
 * brow ridge comes forward slightly. This single function is most of what
 * separates a character from a snowman.
 */
function headGeometry(radius, thetaLength = Math.PI) {
  const geo = new THREE.SphereGeometry(radius, 40, 32, 0, Math.PI * 2, 0, thetaLength);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ny = v.y / radius;          // -1 bottom .. +1 top
    const nz = v.z / radius;

    // Vertical stretch — heads are taller than they are wide.
    v.y *= 1.16;

    // Jaw taper: narrow the lower half, more sharply toward the very bottom.
    if (ny < 0) {
      const t = Math.pow(-ny, 1.35);
      const narrow = 1 - t * 0.42;
      v.x *= narrow;
      v.z *= narrow * 0.94;
    }

    // Chin: push the lower-front forward so there's a profile.
    if (ny < -0.25 && nz > 0.1) {
      v.z += radius * 0.14 * Math.pow(-ny, 1.6) * nz;
      v.y -= radius * 0.05 * Math.pow(-ny, 2);
    }

    // Cranium: a touch wider above the eyeline, and flatter at the back.
    if (ny > 0.15) v.x *= 1 + (ny - 0.15) * 0.10;
    if (nz < -0.3) v.z *= 0.9;

    // Brow ridge, just above the eyes.
    if (ny > -0.05 && ny < 0.35 && nz > 0.55) v.z += radius * 0.045;

    // Cheeks.
    if (ny > -0.45 && ny < -0.05 && nz > 0.2) v.x *= 1.05;

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * One lock of hair: a tapered tube swept along a curve. Building hair from
 * several of these — rather than a single scaled dome — is what gives it
 * silhouette and catches light along the strand.
 */
function hairLock(points, thickness, taper = 0.25) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, 20, thickness, 8, false);

  // Taper toward the tip so locks end in a point instead of a cut-off cylinder.
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const tubular = 20;
  for (let i = 0; i < pos.count; i++) {
    const seg = Math.floor(i / 9) / tubular;
    const scale = 1 - seg * (1 - taper);
    v.fromBufferAttribute(pos, i);
    const centre = curve.getPointAt(Math.min(seg, 1));
    v.sub(centre).multiplyScalar(scale).add(centre);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildCharacter(seed, kind = 'creature') {
  const s = characterSpec(seed, kind);
  const root = new THREE.Group();

  const skinMat = skinMaterial(s.skin);
  const hairMat = hairMaterial(s.hair);
  const shirtMat = clothMaterial(s.clothing);
  const trouserMat = clothMaterial(s.trousers);
  const bellyMat = basic(s.belly, { roughness: 0.7 });

  // ---- proportion system ----
  // Everything derives from total height and the head ratio, so a change to
  // one dimension can't silently desync the rest of the body.
  const total = s.human ? 1.62 * (0.94 + (s.headRatio - 0.205) * 2) : 1.35;
  const headR = (total * s.headRatio) / 2;
  const neckY = total - headR * 2.05;
  const shoulderY = neckY - headR * 0.34;
  const hipY = total * (s.human ? 0.46 : 0.4);
  const shoulderW = headR * (s.human ? 1.42 : 1.7) * s.build;

  // ---- torso ----
  const torsoH = shoulderY - hipY;
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(shoulderW * 0.62, torsoH * 0.72, 10, 28),
    s.human ? shirtMat : skinMat,
  );
  torso.position.y = hipY + torsoH * 0.55;
  torso.scale.z = 0.78;
  torso.castShadow = true;
  root.add(torso);

  // Shoulder caps round off the top of the torso.
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(shoulderW * 0.3, 18, 14),
      s.human ? shirtMat : skinMat,
    );
    cap.position.set(side * shoulderW * 0.56, shoulderY - headR * 0.1, 0);
    cap.scale.z = 0.8;
    cap.castShadow = true;
    root.add(cap);
  }

  if (!s.human) {
    const belly = new THREE.Mesh(new THREE.SphereGeometry(shoulderW * 0.46, 24, 20), bellyMat);
    belly.position.set(0, hipY + torsoH * 0.5, shoulderW * 0.3);
    belly.scale.set(1, 1.2, 0.5);
    root.add(belly);
  }

  // Hip / hem block.
  const hips = new THREE.Mesh(
    new THREE.CapsuleGeometry(shoulderW * 0.58, torsoH * 0.16, 8, 20),
    s.human ? trouserMat : shirtMat,
  );
  hips.position.y = hipY + torsoH * 0.05;
  hips.scale.z = 0.8;
  hips.castShadow = true;
  root.add(hips);

  // ---- head ----
  const head = new THREE.Group();
  head.position.y = neckY + headR * 0.95;
  root.add(head);

  const skull = new THREE.Mesh(headGeometry(headR), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(headR * 0.32, headR * 0.4, headR * 0.55, 16),
    skinMat,
  );
  neck.position.y = -headR * 1.02;
  head.add(neck);

  // ---- muzzle (creatures) / nose (humans) ----
  if (!s.human) {
    const shape =
      s.snout === 'long' ? [0.9, 0.8, 1.5] : s.snout === 'flat' ? [1.25, 0.75, 0.75] : [1, 0.9, 1];
    const snout = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.4, 20, 16), bellyMat);
    snout.scale.set(...shape);
    snout.position.set(0, -headR * 0.16, headR * 0.82);
    head.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.14, 14, 12), basic(0x2b2b30, { roughness: 0.35 }));
    nose.position.set(0, -headR * 0.06, headR * (0.82 + 0.4 * shape[2]));
    head.add(nose);
  } else {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.1, 16, 14), skinMat);
    nose.scale.set(0.9, 1.15, 1.1);
    nose.position.set(0, -headR * 0.06, headR * 0.9);
    head.add(nose);
  }

  // ---- jaw, mouth, smile arc ----
  const jaw = new THREE.Group();
  jaw.position.set(0, -headR * 0.5, headR * 0.42);
  head.add(jaw);

  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(headR * (s.human ? 0.19 : 0.27), 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    basic(0x3a1a1f, { roughness: 0.65 }),
  );
  mouth.rotation.x = Math.PI;
  mouth.scale.set(1.2, 0.85, 0.65);
  mouth.position.set(0, -headR * 0.02, headR * 0.26);
  jaw.add(mouth);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.12, 12, 10), basic(0xd4646e, { roughness: 0.5 }));
  tongue.scale.set(1, 0.4, 1.1);
  tongue.position.set(0, -headR * 0.08, headR * 0.28);
  jaw.add(tongue);

  const smileArc = new THREE.Mesh(
    new THREE.TorusGeometry(headR * 0.22, headR * 0.03, 8, 24, Math.PI * 0.85),
    basic(0x8a4a48, { roughness: 0.55 }),
  );
  smileArc.position.set(0, -headR * 0.42, headR * 0.83);
  head.add(smileArc);

  // ---- eyes ----
  const eyes = [];
  const eyeR = headR * (s.human ? 0.2 : 0.27) * s.eyeScale;
  const eyeY = headR * 0.04;
  const eyeZ = headR * 0.9;
  const eyeX = headR * (s.human ? 0.33 : 0.38);

  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * eyeX, eyeY, eyeZ);
    head.add(eye);

    const white = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR, 22, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xfdfdfd, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    );
    white.scale.z = 0.8;
    eye.add(white);

    const irisPivot = new THREE.Group();
    eye.add(irisPivot);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.52, 18, 16),
      new THREE.MeshPhysicalMaterial({
        color: s.human ? 0x4a6fa5 : 0x2f6b3f, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03,
      }),
    );
    iris.position.z = eyeR * 0.56;
    iris.scale.z = 0.55;
    irisPivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.24, 14, 12), basic(0x0d0d12, { roughness: 0.1 }));
    pupil.position.z = eyeR * 0.76;
    pupil.scale.z = 0.5;
    irisPivot.add(pupil);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    glint.position.set(eyeR * 0.3, eyeR * 0.32, eyeR * 0.74);
    irisPivot.add(glint);

    // Lid shells shaped to the eye, so a blink slides rather than squashes.
    const lid = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 1.04, 20, 16), skinMat);
    lid.scale.set(1, 0.02, 0.85);
    lid.position.y = eyeR * 0.55;
    eye.add(lid);

    if (s.lashes) {
      const lash = new THREE.Mesh(
        new THREE.TorusGeometry(eyeR * 0.95, eyeR * 0.07, 6, 18, Math.PI * 0.85),
        basic(0x191016, { roughness: 0.45 }),
      );
      lash.position.set(0, eyeR * 0.42, eyeR * 0.3);
      lash.rotation.set(-0.35, 0, Math.PI);
      eye.add(lash);
    }

    eyes.push({ group: eye, lid, irisPivot });
  }

  // ---- eyebrows ----
  const brows = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * eyeX, eyeY + eyeR * 1.5, eyeZ * 0.94);
    head.add(pivot);

    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(eyeR * 0.11, eyeR * 1.15, 4, 8),
      basic(s.human ? s.hair : 0x2b2b30, { roughness: 0.85 }),
    );
    brow.rotation.z = Math.PI / 2;
    brow.scale.set(1, 1, 0.6);
    pivot.add(brow);

    brows.push({ pivot, side, restY: pivot.position.y });
  }

  // ---- hair ----
  if (s.human) {
    // Scalp is a dome, not a shell. Built from the same displaced head profile
    // so it hugs the skull, then tipped back so the front edge lands above the
    // brows as a hairline — a full sphere here just encloses the face.
    const scalp = new THREE.Mesh(headGeometry(headR * 1.04, Math.PI * 0.46), hairMat);
    // Tipped back only slightly: any more and the front edge drops over the
    // eyes, which reads as a blindfold rather than a fringe.
    scalp.rotation.x = -0.10;
    scalp.position.y = headR * 0.02;
    scalp.castShadow = true;
    head.add(scalp);

    // Back-of-head coverage, so the scalp dome doesn't end in a bald crown.
    const back = new THREE.Mesh(
      new THREE.SphereGeometry(headR * 1.0, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    back.rotation.x = -0.5;
    back.position.z = -headR * 0.16;
    head.add(back);

    const locks = [];
    const R = headR;

    if (s.hairStyle === 'messy' || s.hairStyle === 'short') {
      const n = s.hairStyle === 'messy' ? 9 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const lean = s.hairStyle === 'messy' ? 0.55 : 0.25;
        locks.push(hairLock([
          [Math.cos(a) * R * 0.5, R * 0.85, Math.sin(a) * R * 0.5],
          [Math.cos(a) * R * 0.7, R * 1.15, Math.sin(a) * R * 0.7],
          [Math.cos(a) * R * (0.8 + lean), R * 1.32, Math.sin(a) * R * (0.8 + lean)],
        ], R * 0.13));
      }
    } else if (s.hairStyle === 'curtain') {
      for (const side of [-1, 1]) {
        locks.push(hairLock([
          [0, R * 0.95, R * 0.4],
          [side * R * 0.45, R * 0.72, R * 0.8],
          [side * R * 0.8, R * 0.25, R * 0.62],
        ], R * 0.17));
      }
    } else if (s.hairStyle === 'long' || s.hairStyle === 'bob') {
      const len = s.hairStyle === 'long' ? 2.6 : 1.15;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.15 + (i / 6) * 0.7);
        const x = -Math.cos(a) * R * 0.92;
        const z = -Math.sin(a) * R * 0.55 - R * 0.15;
        locks.push(hairLock([
          [x * 0.7, R * 0.7, z * 0.7],
          [x, R * 0.05, z * 1.05],
          [x * 1.05, -R * len * 0.55, z * 1.1],
          [x * 0.95, -R * len, z * 0.9],
        ], R * 0.19));
      }
    } else if (s.hairStyle === 'ponytail') {
      locks.push(hairLock([
        [0, R * 0.7, -R * 0.8],
        [0, R * 0.3, -R * 1.3],
        [0, -R * 0.6, -R * 1.5],
        [0, -R * 1.5, -R * 1.25],
      ], R * 0.3, 0.35));
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(R * 0.26, R * 0.06, 8, 16),
        basic(0xe0668a, { roughness: 0.6 }),
      );
      band.position.set(0, R * 0.6, -R * 0.85);
      band.rotation.y = Math.PI / 2;
      head.add(band);
    } else if (s.hairStyle === 'bunches') {
      for (const side of [-1, 1]) {
        locks.push(hairLock([
          [side * R * 0.8, R * 0.5, -R * 0.3],
          [side * R * 1.15, R * 0.1, -R * 0.45],
          [side * R * 1.2, -R * 0.7, -R * 0.4],
        ], R * 0.24, 0.4));
      }
    }

    for (const geo of locks) {
      const lock = new THREE.Mesh(geo, hairMat);
      lock.castShadow = true;
      head.add(lock);
    }

    // Ears.
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.15, 14, 12), skinMat);
      ear.scale.set(0.45, 1.05, 0.75);
      ear.position.set(side * headR * 0.94, -headR * 0.04, -headR * 0.02);
      head.add(ear);
    }
  } else {
    for (const side of [-1, 1]) {
      let geo;
      const er = headR * 0.34 * s.earScale;
      if (s.ears === 'pointed') geo = new THREE.ConeGeometry(er * 0.8, er * 2.4, 14);
      else if (s.ears === 'floppy') geo = new THREE.CapsuleGeometry(er * 0.55, er * 1.6, 6, 12);
      else geo = new THREE.SphereGeometry(er, 18, 14);

      const ear = new THREE.Mesh(geo, skinMat);
      ear.castShadow = true;
      ear.position.set(side * headR * 0.74, headR * (s.ears === 'floppy' ? 0.42 : 0.8), 0);
      if (s.ears === 'pointed') ear.rotation.z = side * 0.28;
      if (s.ears === 'floppy') ear.rotation.z = side * 1.1;
      head.add(ear);
    }
  }

  // ---- accessories ----
  if (s.hasGlasses) {
    const frame = new THREE.MeshPhysicalMaterial({ color: 0x22222a, roughness: 0.25, metalness: 0.7 });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(eyeR * 1.18, eyeR * 0.09, 10, 24), frame);
      rim.position.set(side * eyeX, eyeY, eyeZ * 1.08);
      head.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(eyeX * 0.9, eyeR * 0.09, eyeR * 0.09), frame);
    bridge.position.set(0, eyeY, eyeZ * 1.08);
    head.add(bridge);
  }

  if (s.hasHat) {
    const hatMat = clothMaterial(s.hatColor);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.6, headR * 0.68, headR * 0.6, 22), hatMat);
    crown.position.y = headR * 0.95;
    crown.castShadow = true;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.02, headR * 1.02, headR * 0.07, 24), hatMat);
    brim.position.y = headR * 0.66;
    head.add(brim);
  }

  // ---- arms, with a real elbow ----
  const arms = [];
  const upperLen = (shoulderY - hipY) * 0.52;
  const foreLen = upperLen * 0.92;

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderW * 0.62, shoulderY - headR * 0.12, 0);
    root.add(shoulder);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(shoulderW * 0.16, upperLen, 8, 14),
      s.human ? shirtMat : skinMat,
    );
    upper.position.y = -upperLen * 0.5;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -upperLen;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(shoulderW * 0.135, foreLen, 8, 14), skinMat);
    fore.position.y = -foreLen * 0.5;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(shoulderW * 0.19, 16, 14), skinMat);
    hand.scale.set(0.85, 1.1, 0.6);
    hand.position.y = -foreLen - shoulderW * 0.06;
    elbow.add(hand);

    shoulder.rotation.z = side * (s.human ? 0.12 : 0.2);
    elbow.rotation.x = -0.18;
    arms.push({ group: shoulder, elbow, side, rest: side * (s.human ? 0.12 : 0.2) });
  }

  // ---- legs, with a knee ----
  const thighLen = hipY * 0.52;
  const shinLen = hipY * 0.44;
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * shoulderW * 0.3, hipY, 0);
    root.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(shoulderW * 0.21, thighLen, 8, 14), trouserMat);
    thigh.position.y = -thighLen * 0.5;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -thighLen;
    hip.add(knee);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(shoulderW * 0.17, shinLen, 8, 14),
      s.human ? trouserMat : skinMat,
    );
    shin.position.y = -shinLen * 0.5;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(shoulderW * 0.24, 16, 14), basic(0x2b2b33, { roughness: 0.5 }));
    shoe.scale.set(0.85, 0.5, 1.45);
    shoe.position.set(0, -shinLen - shoulderW * 0.06, shoulderW * 0.12);
    knee.add(shoe);
  }

  return {
    root, head, jaw, eyes, brows, arms, smileArc, spec: s,
    // Framing needs the real head position, not a guess derived from body size.
    headY: head.position.y,
    totalHeight: total,
    bodyHeight: total,
  };
}
