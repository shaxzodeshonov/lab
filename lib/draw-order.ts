import type { Box3, Vector3 } from "three";

const AXES = ["x", "y", "z"] as const;

/**
 * Can `a` hide any of `b` from this eye position? Not if a gap separates the
 * two boxes along some axis and the eye is on b's side of it.
 */
function canHide(a: Box3, b: Box3, eye: Vector3) {
  for (const axis of AXES) {
    if (a.max[axis] <= b.min[axis]) {
      if (eye[axis] >= (a.max[axis] + b.min[axis]) / 2) return false;
    } else if (b.max[axis] <= a.min[axis]) {
      if (eye[axis] <= (b.max[axis] + a.min[axis]) / 2) return false;
    }
  }
  return true;
}

function centerDistance(box: Box3, eye: Vector3) {
  return Math.hypot(
    (box.min.x + box.max.x) / 2 - eye.x,
    (box.min.y + box.max.y) / 2 - eye.y,
    (box.min.z + box.max.z) / 2 - eye.z,
  );
}

/**
 * Back-to-front order of boxes, as indices.
 *
 * Sorting by distance to the center gives wrong answers for long parts next to
 * small ones, and the order flips while they visibly overlap, which reads as
 * popping. For boxes that do not intersect this order is exact, and it only
 * changes at the moment neither box covers the other.
 */
export function backToFront(boxes: Box3[], eye: Vector3): number[] {
  const left = boxes
    .map((_, i) => i)
    .sort((a, b) => centerDistance(boxes[b]!, eye) - centerDistance(boxes[a]!, eye));
  const order: number[] = [];
  while (left.length > 0) {
    // Next is a part that covers none of the others still waiting. If they
    // cover each other in a loop, or intersect, fall back to the farthest.
    const next = left.findIndex((a) =>
      left.every(
        (b) =>
          a === b ||
          !canHide(boxes[a]!, boxes[b]!, eye) ||
          canHide(boxes[b]!, boxes[a]!, eye),
      ),
    );
    order.push(...left.splice(Math.max(next, 0), 1));
  }
  return order;
}
