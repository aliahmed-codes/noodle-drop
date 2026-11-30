import * as THREE from "three";
import { BOWL } from "./config";

export default class Bowl {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.add(this.createBowl(), this.createRim(), this.createTable(), this.createChopsticks());
    scene.add(this.group);
  }

  createBowl() {
    const { radius: R, center, rim, thickness: t, table } = BOWL;
    const top = Math.acos((center - rim) / R);
    const profile = [];
    const steps = 40;

    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * top;
      profile.push(new THREE.Vector2(R * Math.sin(a) + 0.0001, center - R * Math.cos(a)));
    }

    for (let i = steps; i >= 0; i--) {
      const a = (i / steps) * top;
      const outer = R + t;
      const x = outer * Math.sin(a);
      const y = center - outer * Math.cos(a);
      if (x < 1.25) break;
      profile.push(new THREE.Vector2(x, y));
    }

    profile.push(new THREE.Vector2(1.25, table + 0.02));
    profile.push(new THREE.Vector2(0.0001, table + 0.02));

    const material = new THREE.MeshPhysicalMaterial({
      color: "#f3efe6",
      roughness: 0.28,
      clearcoat: 0.7,
      clearcoatRoughness: 0.2,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  createRim() {
    const { radius: R, center, rim, thickness: t } = BOWL;
    const ring = Math.sqrt(R * R - (center - rim) ** 2) + t * 0.5;
    const material = new THREE.MeshPhysicalMaterial({ color: "#c63f2b", roughness: 0.35, clearcoat: 0.5 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(ring, t * 0.62, 16, 120), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = rim;
    mesh.castShadow = true;
    return mesh;
  }

  createTable() {
    const material = new THREE.MeshStandardMaterial({ color: "#d9c9ae", roughness: 0.9 });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(40, 64), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = BOWL.table;
    mesh.receiveShadow = true;
    return mesh;
  }

  createChopsticks() {
    const group = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: "#4e3324", roughness: 0.6 });
    const rest = new THREE.MeshPhysicalMaterial({ color: "#c63f2b", roughness: 0.4, clearcoat: 0.4 });

    [-0.18, 0.18].forEach((offset) => {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 6.2, 12), wood);
      stick.rotation.x = Math.PI / 2;
      stick.rotation.z = offset * 0.25;
      stick.position.set(4.4 + offset, BOWL.table + 0.3, 0.4);
      stick.castShadow = true;
      group.add(stick);
    });

    const holder = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 12), rest);
    holder.rotation.z = Math.PI / 2;
    holder.position.set(4.4, BOWL.table + 0.14, -2.2);
    holder.castShadow = true;
    group.add(holder);

    return group;
  }
}
