import { useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function useReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCED_MOTION);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

let webgl: boolean | undefined;

function hasWebGL() {
  if (webgl === undefined) {
    const context = document.createElement("canvas").getContext("webgl2");
    webgl = context !== null;
    // Browsers allow only a few live contexts, so give this one back.
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl;
}

/** null while rendering on the server, where it cannot be known. */
export function useWebGL() {
  return useSyncExternalStore<boolean | null>(
    () => () => {},
    hasWebGL,
    () => null,
  );
}
