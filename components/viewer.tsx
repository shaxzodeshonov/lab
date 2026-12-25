"use client";

import {
  createElement,
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { Component, ProjectModel } from "@/content/types";
import { homePosition } from "@/lib/framing";
import { Highlighter } from "@/lib/highlight";
import { STAGE } from "@/lib/theme";

const FOV = 28;
/** Every model is scaled so its longest side is this many scene units. */
const MODEL_SIZE = 2;
const RESET_MS = 450;
/** Travel in px before a press counts as a drag. Fingers wobble more. */
const DRAG_PX = { mouse: 4, touch: 10 };

export type ViewerProps = {
  slug: string;
  model: ProjectModel;
  components: Component[];
  activeId: string | null;
  reducedMotion: boolean;
  /** Changes each time the view should go back to the start. */
  resetCount: number;
  onHover: (id: string | null) => void;
  /** A click or tap. null means empty space. */
  onSelect: (id: string | null) => void;
  onReady: () => void;
};

export default function Viewer(props: ViewerProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 0.1, far: 60, position: [2, 2, 5] }}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}
    >
      <color attach="background" args={[STAGE]} />
      <Suspense fallback={null}>
        <Stage {...props}>
          {props.model.type === "glb" ? (
            <GlbModel src={props.model.src} />
          ) : (
            <ProceduralModel name={props.model.key} />
          )}
        </Stage>
      </Suspense>
      <StudioLight />
    </Canvas>
  );
}

function GlbModel({ src }: { src: string }) {
  const { scene } = useGLTF(src);
  // The loader caches the scene, so work on a copy.
  const copy = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={copy} />;
}

const proceduralModels = new Map<string, Promise<ReactNode>>();

/** The import is cached, because `use` needs the same promise on every render. */
function loadProcedural(name: string) {
  let model = proceduralModels.get(name);
  if (!model) {
    model = import(`../models/${name}.tsx`).then((module: { default: ComponentType }) =>
      createElement(module.default),
    );
    proceduralModels.set(name, model);
  }
  return model;
}

function ProceduralModel({ name }: { name: string }) {
  return use(loadProcedural(name));
}

function Stage({ children, ...props }: ViewerProps & { children: ReactNode }) {
  const { slug, components, activeId, reducedMotion, onReady } = props;
  const model = useRef<THREE.Group>(null);
  const highlighter = useRef<Highlighter | null>(null);
  const [size, setSize] = useState<THREE.Vector3 | null>(null);
  const invalidate = useThree((state) => state.invalidate);
  const announced = useRef(false);

  // Scale and place the model on the floor, then hand it to the highlighter.
  useEffect(() => {
    const group = model.current!;
    group.scale.setScalar(1);
    group.position.set(0, 0, 0);
    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    const extent = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = MODEL_SIZE / Math.max(extent.x, extent.y, extent.z);
    group.scale.setScalar(scale);
    group.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    const instance = new Highlighter(group, components, slug);
    highlighter.current = instance;
    setSize(extent.multiplyScalar(scale));
    return () => {
      instance.dispose();
      highlighter.current = null;
    };
  }, [components, slug]);

  useEffect(() => {
    highlighter.current?.setActive(activeId);
    invalidate();
  }, [activeId, size, invalidate]);

  useFrame(({ camera }) => {
    if (!highlighter.current || !size) return;
    if (highlighter.current.update(performance.now(), reducedMotion)) invalidate();
    highlighter.current.sort(camera.position);
    if (!announced.current) {
      announced.current = true;
      onReady();
    }
  });

  usePointer(highlighter, props);

  return (
    <>
      <group ref={model}>{children}</group>
      {size && (
        <>
          <CameraRig size={size} resetCount={props.resetCount} reducedMotion={reducedMotion} />
          <ContactShadows
            // Baked once: the model itself never moves.
            frames={1}
            scale={MODEL_SIZE * 2.4}
            far={MODEL_SIZE * 0.6}
            resolution={512}
            blur={2.2}
            opacity={0.75}
            position-y={-0.002}
          />
        </>
      )}
    </>
  );
}

/** Hover for a mouse, tap for touch, and never a selection at the end of a drag. */
function usePointer(
  highlighter: RefObject<Highlighter | null>,
  { onHover, onSelect }: Pick<ViewerProps, "onHover" | "onSelect">,
) {
  const canvas = useThree((state) => state.gl.domElement);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    let press: { id: number; x: number; y: number; dragged: boolean } | null = null;
    const down = new Set<number>();
    let hoverFrame = 0;

    const pick = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const point = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      return highlighter.current?.pick(point, camera) ?? null;
    };

    const onDown = (event: PointerEvent) => {
      down.add(event.pointerId);
      if (down.size > 1) {
        // A second finger means pinch zoom.
        if (press) press.dragged = true;
        return;
      }
      if (event.button !== 0) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    };

    const onMove = (event: PointerEvent) => {
      if (press) {
        const limit = event.pointerType === "touch" ? DRAG_PX.touch : DRAG_PX.mouse;
        if (
          event.pointerId === press.id &&
          Math.hypot(event.clientX - press.x, event.clientY - press.y) > limit
        ) {
          press.dragged = true;
        }
        return;
      }
      if (event.pointerType === "touch" || event.buttons !== 0) return;
      cancelAnimationFrame(hoverFrame);
      hoverFrame = requestAnimationFrame(() => onHover(pick(event)));
    };

    const onUp = (event: PointerEvent) => {
      down.delete(event.pointerId);
      if (!press || press.id !== event.pointerId) return;
      const { dragged } = press;
      press = null;
      if (!dragged) onSelect(pick(event));
    };

    const onCancel = (event: PointerEvent) => {
      down.delete(event.pointerId);
      if (press?.id === event.pointerId) press = null;
    };

    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cancelAnimationFrame(hoverFrame);
      onHover(null);
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(hoverFrame);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [canvas, camera, highlighter, onHover, onSelect]);
}

function CameraRig({
  size,
  resetCount,
  reducedMotion,
}: {
  size: THREE.Vector3;
  resetCount: number;
  reducedMotion: boolean;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const target = useMemo(() => new THREE.Vector3(0, size.y / 2, 0), [size]);
  const home = useMemo(() => homePosition(size, target, FOV, aspect), [size, target, aspect]);
  const distance = home.distanceTo(target);
  /** True once the visitor has turned or zoomed the model. */
  const touched = useRef(false);
  const flight = useRef<{ from: THREE.Spherical; startedAt: number | null } | null>(null);

  // First frame, and again on resize as long as the view is untouched.
  useEffect(() => {
    if (touched.current) return;
    camera.position.copy(home);
    controls.current?.update();
    invalidate();
  }, [camera, home, invalidate]);

  useEffect(() => {
    if (resetCount === 0) return;
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    flight.current = { from, startedAt: null };
    invalidate();
    // Only a press of the button starts a flight, not a change of the home view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetCount]);

  useFrame(() => {
    if (!flight.current) return;
    const { from } = flight.current;
    flight.current.startedAt ??= performance.now();
    const t = reducedMotion
      ? 1
      : Math.min((performance.now() - flight.current.startedAt) / RESET_MS, 1);
    const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const to = new THREE.Spherical().setFromVector3(home.clone().sub(target));
    // Take the short way round.
    const turn = THREE.MathUtils.euclideanModulo(to.theta - from.theta + Math.PI, Math.PI * 2) - Math.PI;
    camera.position
      .setFromSphericalCoords(
        from.radius + (to.radius - from.radius) * k,
        from.phi + (to.phi - from.phi) * k,
        from.theta + turn * k,
      )
      .add(target);
    if (controls.current) {
      // Updating without damping drops any momentum left from the last drag.
      const { enableDamping } = controls.current;
      controls.current.enableDamping = false;
      controls.current.update();
      controls.current.enableDamping = enableDamping;
    }
    if (t === 1) {
      flight.current = null;
      touched.current = false;
    }
    invalidate();
  });

  const onStart = useCallback(() => {
    touched.current = true;
    flight.current = null;
  }, []);

  return (
    <OrbitControls
      ref={controls}
      target={target}
      enablePan={false}
      enableDamping={!reducedMotion}
      dampingFactor={0.12}
      minDistance={distance * 0.45}
      maxDistance={distance * 1.5}
      minPolarAngle={0.1}
      // Stops just above the floor.
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={onStart}
    />
  );
}

/** Neutral softboxes, rendered once into the environment map. No image files. */
function StudioLight() {
  return (
    <>
      <Environment frames={1} resolution={256}>
        <color attach="background" args={["#34373c"]} />
        <Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[8, 6, 1]} />
        <Lightformer form="rect" intensity={2} position={[-6, 2.5, 3]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[6, 2.5, 2]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[0, 2, 8]} rotation-y={Math.PI} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[0, 3, -8]} scale={[8, 2, 1]} />
      </Environment>
      <directionalLight position={[3, 6, 4]} intensity={1.1} />
    </>
  );
}
