import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function material(color, roughness, metalness = 0, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...options });
}

export function mesh(parent, geometry, finish, x, y, z) {
  const part = new THREE.Mesh(geometry, finish);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

export function box(parent, finish, w, h, d, x, y, z, radius = .02) {
  return mesh(parent, radius ? new RoundedBoxGeometry(w, h, d, 3, radius)
    : new THREE.BoxGeometry(w, h, d), finish, x, y, z);
}

export function cylinder(parent, finish, radius, length, x, y, z) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, length, 48), finish, x, y, z);
}

export function rod(parent, finish, radius, length, x, y, z) {
  const part = cylinder(parent, finish, radius, length, x, y, z);
  part.rotation.z = Math.PI / 2;
  return part;
}
