import * as THREE from "three";

/** From the front, a little to the right and above. */
const HOME_DIRECTION = new THREE.Vector3(0.52, 0.5, 1).normalize();
const MARGIN = 1.2;

/** Closest camera position on the home direction that shows the whole box. */
export function homePosition(size: THREE.Vector3, target: THREE.Vector3, fov: number, aspect: number) {
  const forward = HOME_DIRECTION.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward);
  const tanY = Math.tan(THREE.MathUtils.degToRad(fov) / 2) / MARGIN;
  const tanX = tanY * aspect;

  let distance = 0;
  const corner = new THREE.Vector3();
  for (const x of [-0.5, 0.5]) {
    for (const y of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        corner.set(x * size.x, y * size.y, z * size.z);
        const depth = corner.dot(forward);
        distance = Math.max(
          distance,
          Math.abs(corner.dot(right)) / tanX - depth,
          Math.abs(corner.dot(up)) / tanY - depth,
        );
      }
    }
  }
  return HOME_DIRECTION.clone().multiplyScalar(distance).add(target);
}
