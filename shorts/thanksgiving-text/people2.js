/*
 * Better people for the auction-room Short: adult proportions (1.75 m), a jointed body (head, shoulders, elbows, lean)
 * so a crowd can look, gasp, hold up phones; standing or seated; suits, dresses and shirts in muted colours; real
 * skin and hair tones; shared geometry so sixty of them stay cheap.
 *   const p = buildPerson({ seed, seated, kind: 'suit' | 'dress' | 'staff' | 'auctioneer' });
 *   p.look(yaw, pitch)  p.lean(a)  p.arm('l'|'r', shoulderX, shoulderZ, elbowX)  p.rest()  p.holdPhone('r'|'l', on)
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './common3d.js';

const TAU = Math.PI * 2;
const mats = new Map();
const mat = (key, make) => (mats.has(key) ? mats.get(key) : (mats.set(key, make()), mats.get(key)));
const cloth = (c, rough = 0.85) => mat(`c|${c}|${rough}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: rough }));
const skinM = (c) => mat(`s|${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.62 }));
const hairM = (c) => mat(`h|${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
const SHOE = mat('shoe', () => new THREE.MeshStandardMaterial({ color: '#15110f', roughness: 0.4 }));
const EYE = mat('eye', () => new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.3 }));
const WHITE = mat('white', () => new THREE.MeshStandardMaterial({ color: '#f3f0ea', roughness: 0.4 }));
const LIP = (c) => mat(`lip|${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));

const geo = {
  head: new THREE.SphereGeometry(0.105, 24, 18).scale(0.92, 1.12, 1.0),
  neck: new THREE.CylinderGeometry(0.044, 0.05, 0.09, 12),
  chest: new RoundedBoxGeometry(0.4, 0.36, 0.23, 4, 0.085),
  belly: new RoundedBoxGeometry(0.34, 0.26, 0.21, 4, 0.08),
  hips: new RoundedBoxGeometry(0.36, 0.17, 0.22, 4, 0.07),
  jacketTail: new RoundedBoxGeometry(0.37, 0.2, 0.235, 4, 0.07),
  upper: new THREE.CapsuleGeometry(0.056, 0.2, 6, 12).translate(0, -0.15, 0),
  fore: new THREE.CapsuleGeometry(0.046, 0.19, 6, 12).translate(0, -0.14, 0),
  hand: new THREE.SphereGeometry(0.044, 12, 10),
  thigh: new THREE.CapsuleGeometry(0.075, 0.3, 6, 12),
  shin: new THREE.CapsuleGeometry(0.058, 0.3, 6, 12),
  shoe: new RoundedBoxGeometry(0.1, 0.07, 0.25, 3, 0.03),
  eye: new THREE.SphereGeometry(0.0125, 10, 8).scale(1, 0.8, 0.5),
  white: new THREE.SphereGeometry(0.0155, 12, 8).scale(1.1, 0.7, 0.5),
  brow: new THREE.BoxGeometry(0.036, 0.006, 0.008),
  mouth: new THREE.BoxGeometry(0.044, 0.006, 0.008),
  ear: new THREE.SphereGeometry(0.02, 8, 6).scale(0.5, 1, 0.8),
  nose: new THREE.SphereGeometry(0.019, 10, 8),
  hairCap: new THREE.SphereGeometry(0.111, 24, 14, 0, TAU, 0, Math.PI * 0.5).scale(0.94, 1.1, 1.02).rotateX(-0.55),
  hairLong: new THREE.CapsuleGeometry(0.095, 0.2, 6, 14),
  phone: new RoundedBoxGeometry(0.075, 0.15, 0.011, 2, 0.006),
  paddle: new THREE.BoxGeometry(0.17, 0.2, 0.005),
  stick: new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6),
};
const SKINS = ['#f1c9a5', '#e5b48f', '#d19a73', '#b27a54', '#8a5a3c', '#e8bd9a', '#c68863', '#6f4630'];
const HAIRS = ['#1b1512', '#3a2a1e', '#6b4a2a', '#a07a45', '#8c8c8c', '#cfcac0', '#2a1c14', '#593016'];
const SUITS = ['#1f2530', '#2b2d33', '#3a3d44', '#222b3a', '#3b2f2b', '#24302b'];
const SHIRTS = ['#e9edf2', '#cfdbe8', '#f1ebe0', '#dfe6e0'];
const DRESSES = ['#5a2d3a', '#2f4a5a', '#3b3b44', '#6a5a46', '#2b3a2f', '#7a3b34', '#40344f'];
const sh = (m, c = true) => { m.castShadow = c; m.receiveShadow = true; return m; };

export function buildPerson({ seed = 1, seated = false, kind = 'suit', female = null, hairColour = null, detail = true, skinColour = null, topColour = null, bottomColour = null, longHair = null, glasses = false, scale = 1 } = {}) {
  const r = rng(seed * 7919 + 13), pick = (a) => a[Math.floor(r() * a.length)];
  const isF = female ?? (kind === 'dress' || (kind === 'staff' && r() < 0.5));
  const skin0 = pick(SKINS), skin = skinColour ?? skin0, hair = hairColour ?? pick(HAIRS), suit = topColour ?? pick(SUITS), shirt = pick(SHIRTS), dress = topColour ?? pick(DRESSES);
  const top = kind === 'dress' || (isF && kind !== 'auctioneer') ? cloth(dress, 0.9) : cloth(suit, 0.8), bottom = bottomColour ? cloth(bottomColour, 0.85) : kind === 'dress' || isF ? cloth(pick(['#26262c', '#33302f', dress]), 0.9) : top;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hipY = seated ? 0.56 : 0.93;
  // Torso (leans from the hips).
  const torso = new THREE.Group(); torso.position.set(0, hipY, 0); body.add(torso);
  const put = (g, geometry, m, x, y, z, cast = true) => { const mesh = sh(new THREE.Mesh(geometry, m), cast); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  put(torso, geo.hips, bottom, 0, 0.0, 0);
  put(torso, geo.belly, top, 0, 0.2, 0);
  put(torso, geo.chest, top, 0, 0.45, 0);
  if (!isF && kind !== 'dress' && detail && !topColour) { put(torso, geo.jacketTail, top, 0, 0.1, 0); put(torso, new THREE.BoxGeometry(0.1, 0.22, 0.012), cloth(shirt, 0.7), 0, 0.5, 0.118, false); put(torso, new THREE.BoxGeometry(0.035, 0.2, 0.012), cloth(pick(['#6a1f2a', '#23406a', '#3a3a3a', '#5a4a1a']), 0.6), 0, 0.49, 0.124, false); }
  put(torso, geo.neck, skinM(skin), 0, 0.68, 0);
  // Head (turns and nods).
  const head = new THREE.Group(); head.position.set(0, 0.8, 0); torso.add(head);
  put(head, geo.head, skinM(skin), 0, 0, 0);
  if (detail) put(head, geo.nose, skinM(skin), 0, -0.012, 0.1, false);
  if (detail) for (const s of [-1, 1]) {
    put(head, geo.white, WHITE, s * 0.04, 0.02, 0.088, false); put(head, geo.eye, EYE, s * 0.04, 0.02, 0.096, false);
    put(head, geo.brow, hairM(hair), s * 0.04, 0.052, 0.093, false).rotation.z = s * -0.12;
    put(head, geo.ear, skinM(skin), s * 0.098, 0.0, 0.0, false);
  }
  if (detail) put(head, geo.mouth, LIP(isF ? '#9a4a4a' : '#8a5a52'), 0, -0.05, 0.094, false);
  if (longHair ?? (isF && r() < 0.7)) { put(head, geo.hairCap, hairM(hair), 0, 0.012, -0.006, false); put(head, geo.hairLong, hairM(hair), 0, -0.1, -0.05, false); }
  else put(head, geo.hairCap, hairM(hair), 0, 0.02, -0.008, false);
  if (glasses) for (const sx of [-1, 1]) put(head, new THREE.TorusGeometry(0.02, 0.0035, 6, 20), mat('glass', () => new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.4, metalness: 0.5 })), sx * 0.04, 0.02, 0.1, false);
  // Arms: shoulder pivot, upper arm, elbow pivot, forearm, hand.
  const arms = {};
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(s * 0.225, 0.56, 0); torso.add(shoulder);
    put(shoulder, geo.upper, top, 0, 0, 0);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.29, 0); shoulder.add(elbow);
    put(elbow, geo.fore, top, 0, 0, 0);
    const hand = put(elbow, geo.hand, skinM(skin), 0, -0.29, 0, false);
    arms[s < 0 ? 'l' : 'r'] = { shoulder, elbow, hand };
  }
  // Legs.
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.095, hipY, 0); body.add(hip);
    if (seated) {
      const thigh = put(hip, geo.thigh, bottom, 0, 0, 0.23); thigh.rotation.x = Math.PI / 2;
      const kn = new THREE.Group(); kn.position.set(0, 0, 0.45); hip.add(kn);
      const shin = put(kn, geo.shin, bottom, 0, -0.24, 0);
      put(kn, geo.shoe, SHOE, 0, -hipY + 0.035 + 0.0, 0.08, false);
    } else {
      const thigh = put(hip, geo.thigh, bottom, 0, -0.23, 0);
      const kn = new THREE.Group(); kn.position.set(0, -0.46, 0); hip.add(kn);
      put(kn, geo.shin, bottom, 0, -0.22, 0);
      put(kn, geo.shoe, SHOE, 0, -0.44, 0.05, false);
    }
    legs[s < 0 ? 'l' : 'r'] = hip;
  }
  const holds = {};
  root.scale.setScalar(scale);
  const api = {
    root, head, torso, arms, legs, isF, seated,
    /** Turn the head: yaw (+ left from the person's view is +y), pitch (+ looks down). */
    look(yaw = 0, pitch = 0) { head.rotation.set(pitch, yaw, 0); return api; },
    lean(a = 0) { torso.rotation.x = a; return api; },
    arm(side, sx = 0, sz = 0, ex = 0) { const a = arms[side]; a.shoulder.rotation.set(sx, 0, (side === 'l' ? 1 : -1) * sz); a.elbow.rotation.set(ex, 0, 0); return api; },
    rest() {
      if (seated) { api.arm('l', -0.1, 0.1, -1.1).arm('r', -0.1, 0.1, -1.1); }
      else { api.arm('l', 0, 0.06, -0.12).arm('r', 0, 0.06, -0.12); }
      return api.look(0, 0).lean(0);
    },
    /** A phone in a hand: held up to film or to the ear (`mode` 'film' | 'ear' | false). */
    phone(side, mode) {
      const a = arms[side]; holds[side] ??= sh(new THREE.Mesh(geo.phone, mat('phone', () => new THREE.MeshStandardMaterial({ color: '#0e1013', roughness: 0.25, metalness: 0.5 }))), false);
      const ph = holds[side]; if (ph.parent) ph.parent.remove(ph);
      if (!mode) return api;
      a.elbow.add(ph); ph.position.set(0, -0.31, mode === 'film' ? 0.05 : 0.035); ph.rotation.set(mode === 'film' ? -1.2 : 0, 0, 0);
      if (mode === 'film') api.arm(side, -1.25, side === 'r' ? 0.05 : -0.05, -1.25);
      else api.arm(side, -0.55, 0.1, -2.1);
      return api;
    },
    /** A numbered bidding paddle held up in a hand. */
    paddle(side, on, number = '12') {
      const a = arms[side]; if (!on && !holds[`p${side}`]) return api;
      holds[`p${side}`] ??= (() => {
        const g = new THREE.Group();
        const c = document.createElement('canvas'); c.width = 128; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#f4f2ea'; x.fillRect(0, 0, 128, 150); x.fillStyle = '#16202a'; x.font = '800 64px Montserrat, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(number, 64, 78);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const board = sh(new THREE.Mesh(geo.paddle, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })), false); board.position.y = 0.12; g.add(board);
        const stick = sh(new THREE.Mesh(geo.stick, cloth('#3a2a1e')), false); stick.position.y = -0.01; g.add(stick); return g;
      })();
      const pd = holds[`p${side}`]; if (pd.parent) pd.parent.remove(pd);
      if (!on) return api;
      a.elbow.add(pd); pd.position.set(0, -0.3, 0.02); pd.rotation.set(0, 0, 0);
      api.arm(side, -2.55 + 0.0, side === 'r' ? 0.12 : -0.12, -0.35);
      return api;
    },
  };
  api.rest();
  return api;
}
