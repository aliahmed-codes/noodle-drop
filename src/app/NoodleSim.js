import SpatialHash from "./SpatialHash";
import { SIM, BOWL } from "./config";

export default class NoodleSim {
  constructor(radius) {
    this.strands = SIM.strands;
    this.points = SIM.points;
    this.total = this.strands * this.points;
    this.pos = new Float32Array(this.total * 3);
    this.prev = new Float32Array(this.total * 3);
    this.weight = new Float32Array(this.total).fill(1);
    this.active = new Uint8Array(this.strands);
    this.order = [];
    this.ids = new Int32Array(this.total);
    this.idCount = 0;
    this.grabbed = -1;
    this.target = [0, 0, 0];
    this.friction = 0.55;
    this.setRadius(radius);
  }

  setRadius(radius) {
    this.radius = radius;
    this.hash = new SpatialHash(radius * 2.2, this.total);
  }

  reset() {
    this.active.fill(0);
    this.order = [];
    this.release();
  }

  spawn(x, z, top) {
    let strand = this.active.indexOf(0);

    if (strand === -1) {
      strand = this.order.shift();
      if (this.grabbed >= 0 && Math.floor(this.grabbed / this.points) === strand) this.release();
    }

    const dt = SIM.step;
    const vx = (Math.random() - 0.5) * 0.6;
    const vz = (Math.random() - 0.5) * 0.6;
    const sway = Math.random() * Math.PI * 2;

    for (let k = 0; k < this.points; k++) {
      const i = (strand * this.points + k) * 3;
      const wobble = Math.sin(k * 0.21 + sway) * 0.012;
      this.pos[i] = x + wobble;
      this.pos[i + 1] = top - k * SIM.segment;
      this.pos[i + 2] = z + wobble;
      this.prev[i] = this.pos[i] - vx * dt;
      this.prev[i + 1] = this.pos[i + 1] + 1.5 * dt;
      this.prev[i + 2] = this.pos[i + 2] - vz * dt;
    }

    this.active[strand] = 1;
    this.order.push(strand);
  }

  grab(index, target) {
    this.release();
    this.grabbed = index;
    this.weight[index] = 0;
    this.target = target;
  }

  move(target) {
    this.target = target;
  }

  release() {
    if (this.grabbed >= 0) this.weight[this.grabbed] = 1;
    this.grabbed = -1;
  }

  collectIds() {
    this.idCount = 0;

    for (let s = 0; s < this.strands; s++) {
      if (!this.active[s]) continue;
      for (let k = 0; k < this.points; k++) this.ids[this.idCount++] = s * this.points + k;
    }
  }

  integrate(dt) {
    const g = SIM.gravity * dt * dt;
    const { pos, prev, weight } = this;

    for (let n = 0; n < this.idCount; n++) {
      const p = this.ids[n];
      if (!weight[p]) continue;

      const i = p * 3;

      for (let a = 0; a < 3; a++) {
        const v = (pos[i + a] - prev[i + a]) * SIM.damping;
        prev[i + a] = pos[i + a];
        pos[i + a] += v;
      }

      pos[i + 1] += g;
    }
  }

  link(a, b, rest, stiffness) {
    const { pos, weight } = this;
    const i = a * 3;
    const j = b * 3;
    const wa = weight[a];
    const wb = weight[b];
    const sum = wa + wb;

    if (!sum) return;

    const dx = pos[j] - pos[i];
    const dy = pos[j + 1] - pos[i + 1];
    const dz = pos[j + 2] - pos[i + 2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const k = ((dist - rest) / dist / sum) * stiffness;

    pos[i] += dx * k * wa;
    pos[i + 1] += dy * k * wa;
    pos[i + 2] += dz * k * wa;
    pos[j] -= dx * k * wb;
    pos[j + 1] -= dy * k * wb;
    pos[j + 2] -= dz * k * wb;
  }

  links() {
    const seg = SIM.segment;

    for (let s = 0; s < this.strands; s++) {
      if (!this.active[s]) continue;

      const base = s * this.points;

      for (let k = 0; k < this.points - 1; k++) this.link(base + k, base + k + 1, seg, 1);
      for (let k = 0; k < this.points - 2; k++) this.link(base + k, base + k + 2, seg * 2, 0.5);
    }
  }

  contacts() {
    const { pos, weight, hash, points } = this;
    const min = this.radius * 2;

    hash.build(pos, this.ids, this.idCount);

    for (let n = 0; n < this.idCount; n++) {
      const a = this.ids[n];
      hash.query(pos, a, min);

      for (let q = 0; q < hash.foundCount; q++) {
        const b = hash.found[q];

        if (b <= a) continue;
        if (Math.floor(a / points) === Math.floor(b / points) && b - a <= 2) continue;

        const i = a * 3;
        const j = b * 3;
        const dx = pos[j] - pos[i];
        const dy = pos[j + 1] - pos[i + 1];
        const dz = pos[j + 2] - pos[i + 2];
        const d2 = dx * dx + dy * dy + dz * dz;

        if (d2 >= min * min || d2 === 0) continue;

        const wa = weight[a];
        const wb = weight[b];
        const sum = wa + wb;

        if (!sum) continue;

        const dist = Math.sqrt(d2);
        const k = (min - dist) / dist / sum;

        pos[i] -= dx * k * wa;
        pos[i + 1] -= dy * k * wa;
        pos[i + 2] -= dz * k * wa;
        pos[j] += dx * k * wb;
        pos[j + 1] += dy * k * wb;
        pos[j + 2] += dz * k * wb;
      }
    }
  }

  rub(i, nx, ny, nz) {
    const { pos, prev } = this;
    const dx = pos[i] - prev[i];
    const dy = pos[i + 1] - prev[i + 1];
    const dz = pos[i + 2] - prev[i + 2];
    const dn = dx * nx + dy * ny + dz * nz;
    const f = this.friction;

    prev[i] += (dx - dn * nx) * f;
    prev[i + 1] += (dy - dn * ny) * f;
    prev[i + 2] += (dz - dn * nz) * f;
  }

  bowl(friction) {
    const { pos, prev, radius: r } = this;
    const R = BOWL.radius;
    const inner = R - r;
    const outer = R + BOWL.thickness + r;
    const floor = BOWL.table + r;

    for (let n = 0; n < this.idCount; n++) {
      const p = this.ids[n];
      if (!this.weight[p]) continue;

      const i = p * 3;
      const x = pos[i];
      const y = pos[i + 1] - BOWL.center;
      const z = pos[i + 2];
      const dist = Math.sqrt(x * x + y * y + z * z) || 1e-6;

      if (pos[i + 1] < BOWL.rim) {
        const px = prev[i];
        const py = prev[i + 1] - BOWL.center;
        const pz = prev[i + 2];
        const wasInside = Math.sqrt(px * px + py * py + pz * pz) < R + BOWL.thickness * 0.5;

        if (wasInside && dist > inner) {
          const s = inner / dist;
          pos[i] = x * s;
          pos[i + 1] = BOWL.center + y * s;
          pos[i + 2] = z * s;
          if (friction) this.rub(i, -x / dist, -y / dist, -z / dist);
        } else if (!wasInside && dist < outer) {
          const s = outer / dist;
          pos[i] = x * s;
          pos[i + 1] = BOWL.center + y * s;
          pos[i + 2] = z * s;
          if (friction) this.rub(i, x / dist, y / dist, z / dist);
        }
      }

      if (pos[i + 1] < floor) {
        pos[i + 1] = floor;
        if (friction) this.rub(i, 0, 1, 0);
      }
    }
  }

  pull() {
    if (this.grabbed < 0) return;

    const i = this.grabbed * 3;
    this.pos[i] = this.target[0];
    this.pos[i + 1] = this.target[1];
    this.pos[i + 2] = this.target[2];
    this.prev[i] = this.pos[i];
    this.prev[i + 1] = this.pos[i + 1];
    this.prev[i + 2] = this.pos[i + 2];
  }

  step(dt = SIM.step) {
    this.collectIds();
    if (!this.idCount) return;

    this.integrate(dt);
    this.pull();

    for (let it = 0; it < SIM.iterations; it++) {
      this.links();
      if (it % 2 === 0) this.contacts();
      this.bowl(it === SIM.iterations - 1);
    }
  }
}
