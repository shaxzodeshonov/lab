import * as THREE from "three";
import type { Component } from "@/content/types";
import { ACCENT } from "@/lib/theme";
import { backToFront } from "@/lib/draw-order";

/** Opacity of everything that is not the highlighted part. */
const FADED = 0.12;
const DURATION_MS = 200;
const EMISSIVE_STRENGTH = 0.42;
const TINT = 0.6;
/** A clear part gains a little body when lit, or its glow would barely show. */
const CLEAR_LIT_OPACITY = 0.12;
/** Leaves room below for the floor shadow, which must draw first. */
const FIRST_RENDER_ORDER = 10;

type PartMaterial = {
  material: THREE.Material;
  /** Same shader, but writes only depth. Sharing the shader keeps depths equal. */
  depthOnly: THREE.Material;
  opacity: number;
  /** See-through by design, such as a clear case. It never writes depth. */
  clear: boolean;
  color: THREE.Color | null;
  emissive: THREE.Color | null;
};

type Part = {
  /** null for meshes that belong to no component: they fade, nothing else. */
  id: string | null;
  meshes: THREE.Mesh[];
  materials: PartMaterial[];
  depthTwins: THREE.Mesh[];
  /** Far walls of a clear enclosure, see splitEnclosure. */
  farWalls: THREE.Mesh[];
  box: THREE.Box3;
  enclosure: boolean;
  /** 0..1 glow and 0..1 fade, eased from wherever they were. */
  glow: number;
  fade: number;
  fromGlow: number;
  fromFade: number;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const accent = new THREE.Color(ACCENT);
const nothing = () => {};

/** GLTFLoader rewrites names this way, so the data file must be read the same way. */
function toMeshName(name: string) {
  return THREE.PropertyBinding.sanitizeNodeName(name);
}

/**
 * Makes a material draw only the half of a hollow box that is nearer to, or
 * farther from, the eye. The split is halfway along each line of sight through
 * the box, so it always falls in the empty middle and never shows.
 */
function keepHalf(material: THREE.Material, box: THREE.Box3, half: "near" | "far") {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.halfBoxMin = { value: box.min };
    shader.uniforms.halfBoxMax = { value: box.max };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHalfPosition;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvHalfPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vHalfPosition;
        uniform vec3 halfBoxMin;
        uniform vec3 halfBoxMax;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        {
          // Distances are in units of eye-to-fragment, so the fragment is at 1.
          vec3 ray = vHalfPosition - cameraPosition;
          vec3 a = (halfBoxMin - cameraPosition) / ray;
          vec3 b = (halfBoxMax - cameraPosition) / ray;
          vec3 near = min(a, b);
          vec3 far = max(a, b);
          float middle = 0.5 * (max(max(near.x, near.y), near.z) + min(min(far.x, far.y), far.z));
          if (${half === "near" ? "middle < 1.0" : "middle >= 1.0"}) discard;
        }`,
      );
  };
  material.customProgramCacheKey = () => `half-${half}`;
}

/**
 * Lights up one component of a loaded model and fades the rest.
 *
 * Works on any object tree, so GLB files and procedural models share it. Parts
 * are found by the name of a mesh or of any of its parents.
 *
 * Transparency: every material stays in three's transparent pass for its whole
 * life, and draw order is set per component from its bounding box. While a part
 * is see-through, an invisible depth-only twin is drawn just before it, so the
 * part blends as one surface and not as a stack of its own inner faces. That
 * makes 99% opacity look the same as 100%, so nothing pops when a fade starts.
 */
export class Highlighter {
  private parts: Part[] = [];
  private originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private partOf = new Map<THREE.Object3D, Part>();
  private raycaster = new THREE.Raycaster();
  private active: string | null = null;
  private startedAt: number | null = null;
  private moving = false;

  constructor(
    root: THREE.Object3D,
    components: Component[],
    /** Name used in development warnings. */
    label: string,
  ) {
    root.updateWorldMatrix(true, true);
    this.collect(root, components, label);
    this.findEnclosures();
    for (const part of this.parts) if (part.enclosure) this.splitEnclosure(part);
    this.apply();
  }

  private collect(root: THREE.Object3D, components: Component[], label: string) {
    const idByName = new Map<string, string>();
    for (const { id, meshNames } of components) {
      for (const name of meshNames) idByName.set(toMeshName(name), id);
    }

    const found = new Set<string>();
    const orphans: string[] = [];
    const byId = new Map<string | null, THREE.Mesh[]>();

    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      let id: string | null = null;
      for (let node: THREE.Object3D | null = object; node; node = node.parent) {
        const match = idByName.get(node.name);
        if (match) {
          id = match;
          found.add(node.name);
          break;
        }
        if (node === root) break;
      }
      if (!id) orphans.push(object.name || "(unnamed mesh)");
      byId.set(id, [...(byId.get(id) ?? []), object]);
    });

    for (const [id, meshes] of byId) this.parts.push(this.createPart(id, meshes));

    if (process.env.NODE_ENV === "development") {
      for (const { id, meshNames } of components) {
        for (const name of meshNames) {
          if (!found.has(toMeshName(name))) {
            console.warn(
              `[${label}] Component "${id}" lists mesh "${name}", but the model has no mesh with that name.`,
            );
          }
        }
      }
      for (const name of orphans) {
        console.warn(`[${label}] Mesh "${name}" belongs to no component. Add it to a meshNames list.`);
      }
    }
  }

  private createPart(id: string | null, meshes: THREE.Mesh[]): Part {
    const clones = new Map<THREE.Material, PartMaterial>();
    const cloneOf = (source: THREE.Material) => {
      const known = clones.get(source);
      if (known) return known.material;
      const material = source.clone();
      const clear = source.transparent && source.opacity < 1;
      const { color, emissive } = material as Partial<THREE.MeshStandardMaterial>;
      material.transparent = true;
      material.depthWrite = !clear;
      const depthOnly = material.clone();
      depthOnly.colorWrite = false;
      clones.set(source, {
        material,
        depthOnly,
        opacity: source.opacity,
        clear,
        color: color ? color.clone() : null,
        emissive: emissive
          ? emissive.clone().multiplyScalar((material as THREE.MeshStandardMaterial).emissiveIntensity)
          : null,
      });
      if (emissive) (material as THREE.MeshStandardMaterial).emissiveIntensity = 1;
      return material;
    };

    const box = new THREE.Box3();
    const meshBox = new THREE.Box3();
    const depthTwins: THREE.Mesh[] = [];
    const part: Part = {
      id,
      meshes,
      materials: [],
      depthTwins,
      farWalls: [],
      box,
      enclosure: false,
      glow: 0,
      fade: 0,
      fromGlow: 0,
      fromFade: 0,
    };

    for (const mesh of meshes) {
      const source = mesh.material;
      this.originals.set(mesh, source);
      this.partOf.set(mesh, part);
      mesh.material = Array.isArray(source) ? source.map(cloneOf) : cloneOf(source);
      // Not expandByObject: that would include child objects of other parts.
      mesh.geometry.computeBoundingBox();
      box.union(meshBox.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld));

      const materials = Array.isArray(source) ? source : [source];
      if (materials.every((m) => clones.get(m)!.clear)) continue;
      const twins = materials.map((m) => clones.get(m)!.depthOnly);
      const twin = new THREE.Mesh(mesh.geometry, Array.isArray(source) ? twins : twins[0]);
      twin.raycast = nothing;
      twin.visible = false;
      mesh.add(twin);
      depthTwins.push(twin);
    }

    part.materials = [...clones.values()];
    return part;
  }

  /** A part that contains most of the others, such as a case, or a clear part with something in it. */
  private findEnclosures() {
    const named = this.parts.filter((part) => part.id);
    const center = new THREE.Vector3();
    for (const part of named) {
      const others = named.filter((other) => other !== part);
      const inside = others.filter((other) => part.box.containsPoint(other.box.getCenter(center)));
      const clear = part.materials.some((m) => m.clear);
      part.enclosure = others.length > 1 && inside.length > (clear ? 0 : others.length / 2);
    }
  }

  /**
   * The far walls of a clear case are behind its contents and the near walls in
   * front, so they cannot share one place in the draw order. This draws each
   * clear mesh twice: far half before the contents, near half after them.
   */
  private splitEnclosure(part: Part) {
    const farOf = new Map<THREE.Material, THREE.Material>();
    for (const known of [...part.materials]) {
      if (!known.clear) continue;
      const far = known.material.clone();
      keepHalf(known.material, part.box, "near");
      keepHalf(far, part.box, "far");
      farOf.set(known.material, far);
      part.materials.push({ ...known, material: far });
    }
    for (const mesh of part.meshes) {
      const far = Array.isArray(mesh.material) ? undefined : farOf.get(mesh.material);
      if (!far) continue;
      const wall = new THREE.Mesh(mesh.geometry, far);
      wall.raycast = nothing;
      wall.renderOrder = FIRST_RENDER_ORDER;
      mesh.add(wall);
      part.farWalls.push(wall);
    }
  }

  setActive(id: string | null) {
    if (id === this.active) return;
    this.active = id;
    this.startedAt = null;
    this.moving = true;
    for (const part of this.parts) {
      part.fromGlow = part.glow;
      part.fromFade = part.fade;
    }
  }

  /** Advances the fade. Returns true while there is more to draw. */
  update(now: number, instant: boolean): boolean {
    if (!this.moving) return false;
    // The clock starts on the first drawn frame, not when the pointer moved.
    this.startedAt ??= now;
    const t = instant ? 1 : Math.min((now - this.startedAt) / DURATION_MS, 1);
    const k = easeOut(t);
    for (const part of this.parts) {
      const lit = this.active !== null && part.id === this.active;
      const glow = lit ? 1 : 0;
      const fade = this.active === null || lit ? 0 : 1;
      part.glow = part.fromGlow + (glow - part.fromGlow) * k;
      part.fade = part.fromFade + (fade - part.fromFade) * k;
    }
    this.apply();
    this.moving = t < 1;
    return this.moving;
  }

  private apply() {
    for (const part of this.parts) {
      for (const { material, opacity, clear, color, emissive } of part.materials) {
        const faded = Math.min(opacity, FADED);
        const body = clear ? CLEAR_LIT_OPACITY * part.glow : 0;
        material.opacity = opacity + (faded - opacity) * part.fade + body;
        if (!clear) material.depthWrite = part.fade === 0;
        const { color: liveColor, emissive: liveEmissive } =
          material as Partial<THREE.MeshStandardMaterial>;
        if (color && liveColor) liveColor.copy(color).lerp(accent, TINT * part.glow);
        if (emissive && liveEmissive) {
          liveEmissive.copy(accent).multiplyScalar(EMISSIVE_STRENGTH * part.glow).add(emissive);
        }
      }
      for (const twin of part.depthTwins) twin.visible = part.fade > 0;
    }
  }

  /** Call once per drawn frame, before rendering. */
  sort(eye: THREE.Vector3) {
    const inOrder = (parts: Part[]) =>
      backToFront(
        parts.map((part) => part.box),
        // See-through parts are never solid, so they go after all others.
        parts.map((part) => (part.materials.some((m) => m.clear) ? 2 : part.fade)),
        eye,
      ).map((i) => parts[i]!);
    const order = [
      ...inOrder(this.parts.filter((part) => !part.enclosure)),
      // Enclosures wrap the other parts, so they always go last.
      ...inOrder(this.parts.filter((part) => part.enclosure)),
    ];
    order.forEach((part, rank) => {
      const base = FIRST_RENDER_ORDER + 1 + rank * 3;
      for (const twin of part.depthTwins) twin.renderOrder = base;
      for (const mesh of part.meshes) {
        const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        const clear = part.materials.find((m) => m.material === material)?.clear;
        mesh.renderOrder = base + (clear ? 2 : 1);
      }
    });
  }

  /**
   * The component under a point. Parts inside an enclosure win over it, so the
   * enclosure itself is only hit where nothing lies behind it.
   */
  pick(pointer: THREE.Vector2, camera: THREE.Camera): string | null {
    this.raycaster.setFromCamera(pointer, camera);
    const hits = this.raycaster.intersectObjects(this.parts.flatMap((p) => p.meshes), false);
    let enclosure: string | null = null;
    for (const { object } of hits) {
      const part = this.partOf.get(object);
      if (!part?.id) continue;
      if (!part.enclosure) return part.id;
      enclosure ??= part.id;
    }
    return enclosure;
  }

  /** Puts the original materials back and frees the clones. */
  dispose() {
    for (const [mesh, material] of this.originals) mesh.material = material;
    for (const part of this.parts) {
      for (const extra of [...part.depthTwins, ...part.farWalls]) extra.removeFromParent();
      for (const { material, depthOnly } of part.materials) {
        material.dispose();
        depthOnly.dispose();
      }
    }
  }
}
