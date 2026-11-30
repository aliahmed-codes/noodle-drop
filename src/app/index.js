import * as THREE from "three";
import Stage from "./Stage";
import Bowl from "./Bowl";
import NoodleSim from "./NoodleSim";
import NoodleMesh from "./NoodleMesh";
import Grabber from "./Grabber";
import { SIM, NOODLES } from "./config";

class App {
  constructor() {
    this.stage = new Stage(document.getElementById("stage"));
    this.type = 0;
    this.sim = new NoodleSim(NOODLES[this.type].radius);
    this.grabber = new Grabber(this.stage.canvas, this.stage.camera, this.sim);
    this.stage.createControls();
    this.grabber.controls = this.stage.controls;

    this.bowl = new Bowl(this.stage.scene);
    this.material = new THREE.MeshPhysicalMaterial({
      color: NOODLES[this.type].color,
      roughness: NOODLES[this.type].roughness,
      clearcoat: 0.35,
      clearcoatRoughness: 0.4,
      sheen: 0.4,
      sheenColor: new THREE.Color("#fff6dc"),
    });
    this.noodles = Array.from({ length: SIM.strands }, () => {
      const noodle = new NoodleMesh(SIM.points, this.material);
      this.stage.scene.add(noodle.mesh);
      return noodle;
    });

    this.ui = {
      type: document.querySelector("[data-type]"),
      pour: document.querySelector("[data-pour]"),
      reset: document.querySelector("[data-reset]"),
    };

    this.angle = 0;
    this.queue = 0;
    this.timer = 0;
    this.accumulator = 0;
    this.paused = false;
    this.last = performance.now();

    this.bind();
    this.resize();
    this.fill(10);
    requestAnimationFrame((now) => this.tick(now));
  }

  bind() {
    window.addEventListener("resize", () => this.resize());
    this.ui.pour.addEventListener("click", () => this.fill(3));
    this.ui.reset.addEventListener("click", () => this.reset());
    this.ui.type.addEventListener("click", () => this.nextType());

    window.addEventListener("keydown", (event) => {
      if (event.key === " ") this.paused = !this.paused;
      if (event.key === "p" || event.key === "P") this.fill(3);
      if (event.key === "r" || event.key === "R") this.reset();
      if (event.key === "c" || event.key === "C") this.nextType();
    });
  }

  fill(count) {
    this.queue += count;
  }

  pour() {
    this.angle += 2.399;
    const spread = 0.4 + Math.random() * 0.7;
    this.sim.spawn(Math.cos(this.angle) * spread, Math.sin(this.angle) * spread, 7.6);
  }

  reset() {
    this.sim.reset();
    this.queue = 0;
    this.fill(10);
  }

  nextType() {
    this.type = (this.type + 1) % NOODLES.length;
    const noodle = NOODLES[this.type];

    this.material.color.set(noodle.color);
    this.material.roughness = noodle.roughness;
    this.ui.type.textContent = noodle.name;
    this.sim.setRadius(noodle.radius);
    this.reset();
  }

  resize() {
    this.stage.resize();
  }

  simulate(dt) {
    this.timer -= dt;

    if (this.queue > 0 && this.timer <= 0) {
      this.pour();
      this.queue--;
      this.timer = 0.55;
    }

    this.sim.step();
  }

  tick(now) {
    const frame = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;

    if (!this.paused) {
      this.accumulator += frame;

      while (this.accumulator >= SIM.step) {
        this.simulate(SIM.step);
        this.accumulator -= SIM.step;
      }
    }

    const radius = NOODLES[this.type].radius;

    this.noodles.forEach((noodle, s) => {
      const visible = Boolean(this.sim.active[s]);
      noodle.mesh.visible = visible;
      if (visible) noodle.update(this.sim.pos, s, radius);
    });

    this.stage.render();
    requestAnimationFrame((time) => this.tick(time));
  }
}

new App();
