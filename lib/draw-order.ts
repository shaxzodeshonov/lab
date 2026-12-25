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
 *
 * Boxes that do intersect have no exact order. There the less faded part goes
 * first: a solid part may always be drawn before the see-through ones, while
 * the other way round a faded part would cut holes in the lit one.
 */
export function backToFront(boxes: Box3[], fades: number[], eye: Vector3): number[] {
  const goesBefore = (a: number, b: number) =>
    canHide(boxes[b]!, boxes[a]!, eye) &&
    (!canHide(boxes[a]!, boxes[b]!, eye) || fades[a]! < fades[b]!);

  const left = boxes
    .map((_, i) => i)
    .sort((a, b) => centerDistance(boxes[b]!, eye) - centerDistance(boxes[a]!, eye));
  const order: number[] = [];
  while (left.length > 0) {
    // Next is the farthest part that no other has to go before. If they wait
    // for each other in a loop, take the least faded.
    let next = left.findIndex((a) => !left.some((b) => goesBefore(b, a)));
    if (next < 0) next = left.indexOf(left.reduce((a, b) => (fades[b]! < fades[a]! ? b : a)));
    order.push(...left.splice(next, 1));
  }
  return order;
}
