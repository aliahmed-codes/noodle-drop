import * as THREE from "three";

export default class Grabber {
  constructor(canvas, camera, sim) {
    this.canvas = canvas;
    this.camera = camera;
    this.sim = sim;
    this.controls = null;
    this.plane = new THREE.Plane();
    this.ray = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.point = new THREE.Vector3();
    this.probe = new THREE.Vector3();
    this.reach = 30;
    this.active = false;

    canvas.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", () => this.up());
    window.addEventListener("pointercancel", () => this.up());
  }

  pick(event) {
    const { sim } = this;
    const rect = this.canvas.getBoundingClientRect();
    let best = -1;
    let bestScore = this.reach * this.reach;
    let bestDepth = Infinity;

    for (let s = 0; s < sim.strands; s++) {
      if (!sim.active[s]) continue;

      for (let k = 0; k < sim.points; k++) {
        const p = s * sim.points + k;
        const i = p * 3;
        this.probe.set(sim.pos[i], sim.pos[i + 1], sim.pos[i + 2]).project(this.camera);

        const x = (this.probe.x * 0.5 + 0.5) * rect.width + rect.left;
        const y = (-this.probe.y * 0.5 + 0.5) * rect.height + rect.top;
        const d = (x - event.clientX) ** 2 + (y - event.clientY) ** 2;

        if (d < bestScore || (d < bestScore + 60 && this.probe.z < bestDepth)) {
          best = p;
          bestScore = Math.min(d, bestScore);
          bestDepth = this.probe.z;
        }
      }
    }

    return best;
  }

  aim(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.ray.setFromCamera(this.mouse, this.camera);
    return this.ray.ray.intersectPlane(this.plane, this.point);
  }

  down(event) {
    const index = this.pick(event);

    if (index < 0) return;

    const i = index * 3;
    const { sim } = this;
    this.point.set(sim.pos[i], sim.pos[i + 1], sim.pos[i + 2]);

    const normal = new THREE.Vector3();
    this.camera.getWorldDirection(normal);
    this.plane.setFromNormalAndCoplanarPoint(normal.negate(), this.point);

    sim.grab(index, [this.point.x, this.point.y, this.point.z]);
    this.active = true;
    if (this.controls) this.controls.enabled = false;
    document.body.classList.add("is-grabbing");
  }

  move(event) {
    if (!this.active) {
      document.body.classList.toggle("can-grab", this.pick(event) >= 0);
      return;
    }

    if (this.aim(event)) {
      this.sim.move([this.point.x, Math.max(this.point.y, -0.2), this.point.z]);
    }
  }

  up() {
    if (!this.active) return;

    this.active = false;
    this.sim.release();
    if (this.controls) this.controls.enabled = true;
    document.body.classList.remove("is-grabbing");
  }
}
