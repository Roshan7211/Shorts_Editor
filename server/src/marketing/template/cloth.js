/*
 * Washing that behaves like cloth: a grid of particles joined by springs,
 * held along the line between its pegs, pulled by gravity and pushed by the
 * wind across its surface — which is what makes cloth billow and flap rather
 * than wave.
 *
 * Solved with Verlet integration at a fixed step from t = 0, so the shape at
 * any t is always the same whatever order frames are asked for in: a render
 * steps forward a frame at a time, a still that jumps back replays from zero.
 */

/** 1/120s: every 30fps frame and every 60fps motion-blur sub-frame lands on a step. */
const DT = 1 / 120;
const GRAVITY = -9.81;
const DAMPING = 0.985;
const ITERATIONS = 6;

export class Cloth {
  /**
   * @param geometry a PlaneGeometry of (cols x rows) segments, hanging down from y = 0
   * @param cols, rows segment counts it was made with
   * @param pinned which of the top row's columns are held (between and at the pegs)
   * @param wind (t, out) => out: the wind velocity at time t, in the garment's space
   * @param preroll seconds simulated before t = 0, so the washing is already hanging naturally
   */
  constructor(geometry, cols, rows, pinned, wind, preroll = 2) {
    this.geometry = geometry;
    this.cols = cols;
    this.rows = rows;
    this.wind = wind;
    this.preroll = preroll;
    const pos = geometry.attributes.position.array;
    this.rest = Float32Array.from(pos);
    this.n = pos.length / 3;
    this.pinned = new Uint8Array(this.n);
    // PlaneGeometry lays out its vertices row by row from the top.
    for (let c = 0; c <= cols; c++) if (pinned(c / cols)) this.pinned[c] = 1;

    // Springs: structural (neighbours), shear (diagonals), bend (two apart).
    const links = [];
    const id = (c, r) => r * (cols + 1) + c;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (c < cols) links.push(id(c, r), id(c + 1, r));
        if (r < rows) links.push(id(c, r), id(c, r + 1));
        if (c < cols && r < rows) links.push(id(c, r), id(c + 1, r + 1), id(c + 1, r), id(c, r + 1));
        if (c < cols - 1) links.push(id(c, r), id(c + 2, r));
        if (r < rows - 1) links.push(id(c, r), id(c, r + 2));
      }
    }
    this.links = Uint16Array.from(links);
    this.length = new Float32Array(this.links.length / 2);
    for (let k = 0; k < this.length.length; k++) {
      const a = this.links[k * 2] * 3, b = this.links[k * 2 + 1] * 3;
      this.length[k] = Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]);
    }
    this.normal = new Float32Array(this.n * 3);
    this.windVec = { x: 0, y: 0, z: 0 };
    this.reset();
  }

  reset() {
    this.p = Float32Array.from(this.rest);
    this.prev = Float32Array.from(this.rest);
    this.step = 0;
    // Let it settle and start moving before the ad begins.
    this.advanceTo(0);
  }

  /** Moves the simulation to time t (seconds from the start of the ad). */
  advanceTo(t) {
    const target = Math.floor((t + this.preroll) / DT + 1e-6);
    if (target < this.step) this.reset();
    while (this.step < target) this.tick((this.step++) * DT - this.preroll);
  }

  tick(t) {
    const { p, prev, pinned, n } = this;
    const w = this.wind(t, this.windVec);
    this.normals();
    const dt2 = DT * DT;
    for (let i = 0; i < n; i++) {
      if (pinned[i]) continue;
      const k = i * 3;
      const vx = (p[k] - prev[k]) / DT, vy = (p[k + 1] - prev[k + 1]) / DT, vz = (p[k + 2] - prev[k + 2]) / DT;
      // The wind pushes on the cloth's face, in proportion to how square-on it meets it.
      const nx = this.normal[k], ny = this.normal[k + 1], nz = this.normal[k + 2];
      const push = ((w.x - vx) * nx + (w.y - vy) * ny + (w.z - vz) * nz) * 1.6;
      const ax = push * nx, ay = GRAVITY + push * ny, az = push * nz;
      for (let d = 0; d < 3; d++) {
        const cur = p[k + d];
        p[k + d] += (cur - prev[k + d]) * DAMPING + (d === 0 ? ax : d === 1 ? ay : az) * dt2;
        prev[k + d] = cur;
      }
    }
    for (let it = 0; it < ITERATIONS; it++) this.relax();
  }

  /** Pulls every spring back towards its rest length; pinned points don't move. */
  relax() {
    const { p, links, length, pinned } = this;
    for (let s = 0; s < length.length; s++) {
      const ia = links[s * 2], ib = links[s * 2 + 1];
      const a = ia * 3, b = ib * 3;
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const diff = (dist - length[s]) / dist;
      const wa = pinned[ia] ? 0 : pinned[ib] ? 1 : 0.5;
      const wb = pinned[ib] ? 0 : pinned[ia] ? 1 : 0.5;
      p[a] += dx * diff * wa; p[a + 1] += dy * diff * wa; p[a + 2] += dz * diff * wa;
      p[b] -= dx * diff * wb; p[b + 1] -= dy * diff * wb; p[b + 2] -= dz * diff * wb;
    }
  }

  /** Per-particle normals from the grid neighbours, for the wind. */
  normals() {
    const { p, normal, cols, rows } = this;
    const id = (c, r) => (Math.min(rows, Math.max(0, r)) * (cols + 1) + Math.min(cols, Math.max(0, c))) * 3;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const l = id(c - 1, r), rt = id(c + 1, r), u = id(c, r - 1), d = id(c, r + 1);
        const ax = p[rt] - p[l], ay = p[rt + 1] - p[l + 1], az = p[rt + 2] - p[l + 2];
        const bx = p[u] - p[d], by = p[u + 1] - p[d + 1], bz = p[u + 2] - p[d + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const len = Math.hypot(nx, ny, nz) || 1;
        const k = id(c, r);
        normal[k] = nx / len; normal[k + 1] = ny / len; normal[k + 2] = nz / len;
      }
    }
  }

  /** Writes the current shape into the geometry. */
  write() {
    const attr = this.geometry.attributes.position;
    attr.array.set(this.p);
    attr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
  }
}
