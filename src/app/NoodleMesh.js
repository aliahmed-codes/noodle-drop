import * as THREE from "three";

export default class NoodleMesh {
  constructor(points, material, sides = 10) {
    this.points = points;
    this.sides = sides;

    const count = points * sides + 2;
    this.positions = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    this.tangents = new Float32Array(points * 3);
    this.frame = new Float32Array(points * 6);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("normal", new THREE.BufferAttribute(this.normals, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(this.buildIndex());

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  buildIndex() {
    const { points, sides } = this;
    const index = [];
    const first = points * sides;
    const last = first + 1;

    for (let k = 0; k < points - 1; k++) {
      for (let s = 0; s < sides; s++) {
        const a = k * sides + s;
        const b = k * sides + ((s + 1) % sides);
        const c = a + sides;
        const d = b + sides;
        index.push(a, b, c, b, d, c);
      }
    }

    for (let s = 0; s < sides; s++) {
      index.push(first, (s + 1) % sides, s);
      const a = (points - 1) * sides + s;
      const b = (points - 1) * sides + ((s + 1) % sides);
      index.push(last, a, b);
    }

    return index;
  }

  computeFrames(pos, start) {
    const { points, tangents, frame } = this;

    for (let k = 0; k < points; k++) {
      const a = (start + Math.max(k - 1, 0)) * 3;
      const b = (start + Math.min(k + 1, points - 1)) * 3;
      let tx = pos[b] - pos[a];
      let ty = pos[b + 1] - pos[a + 1];
      let tz = pos[b + 2] - pos[a + 2];
      const len = Math.hypot(tx, ty, tz) || 1;
      tangents[k * 3] = tx / len;
      tangents[k * 3 + 1] = ty / len;
      tangents[k * 3 + 2] = tz / len;
    }

    let nx = 0;
    let ny = 0;
    let nz = 1;

    for (let k = 0; k < points; k++) {
      const tx = tangents[k * 3];
      const ty = tangents[k * 3 + 1];
      const tz = tangents[k * 3 + 2];

      if (k === 0 && Math.abs(tz) > 0.9) {
        nx = 1;
        nz = 0;
      }

      const d = nx * tx + ny * ty + nz * tz;
      nx -= tx * d;
      ny -= ty * d;
      nz -= tz * d;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const f = k * 6;
      frame[f] = nx;
      frame[f + 1] = ny;
      frame[f + 2] = nz;
      frame[f + 3] = ty * nz - tz * ny;
      frame[f + 4] = tz * nx - tx * nz;
      frame[f + 5] = tx * ny - ty * nx;
    }
  }

  update(pos, strand, radius) {
    const { points, sides, positions, normals, tangents, frame } = this;
    const start = strand * points;

    this.computeFrames(pos, start);

    for (let k = 0; k < points; k++) {
      const p = (start + k) * 3;
      const f = k * 6;
      const end = Math.min(k, points - 1 - k);
      const r = radius * (end === 0 ? 0.92 : 1);

      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const c = Math.cos(angle);
        const sn = Math.sin(angle);
        const ox = frame[f] * c + frame[f + 3] * sn;
        const oy = frame[f + 1] * c + frame[f + 4] * sn;
        const oz = frame[f + 2] * c + frame[f + 5] * sn;
        const v = (k * sides + s) * 3;

        positions[v] = pos[p] + ox * r;
        positions[v + 1] = pos[p + 1] + oy * r;
        positions[v + 2] = pos[p + 2] + oz * r;
        normals[v] = ox;
        normals[v + 1] = oy;
        normals[v + 2] = oz;
      }
    }

    const caps = [
      [0, -1],
      [points - 1, 1],
    ];

    caps.forEach(([k, dir], n) => {
      const p = (start + k) * 3;
      const v = (points * sides + n) * 3;
      const t = k * 3;

      positions[v] = pos[p] + tangents[t] * radius * 0.7 * dir;
      positions[v + 1] = pos[p + 1] + tangents[t + 1] * radius * 0.7 * dir;
      positions[v + 2] = pos[p + 2] + tangents[t + 2] * radius * 0.7 * dir;
      normals[v] = tangents[t] * dir;
      normals[v + 1] = tangents[t + 1] * dir;
      normals[v + 2] = tangents[t + 2] * dir;
    });

    const geometry = this.mesh.geometry;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  }
}
