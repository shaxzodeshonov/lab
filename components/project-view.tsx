"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { ComponentList } from "@/components/component-list";
import { StageBoundary } from "@/components/stage-boundary";
import { useReducedMotion, useWebGL } from "@/lib/browser";
import type { NumberedProject } from "@/lib/projects";

const Viewer = dynamic(() => import("@/components/viewer"), { ssr: false });

type Selection = {
  /*
   * Hover in the list and hover in the model are kept apart. When the pointer
   * jumps from one to the other, the "enter" can arrive before the "leave", and
   * with a single field the late "leave" would wipe out the new hover.
   */
  inList: string | null;
  inModel: string | null;
  /** Holds keyboard focus. */
  focused: string | null;
  locked: string | null;
};

type Action =
  | { type: "inList" | "inModel" | "focused"; id: string | null }
  | { type: "select"; id: string | null }
  | { type: "clear" };

const NOTHING: Selection = { inList: null, inModel: null, focused: null, locked: null };

function reduce(state: Selection, action: Action): Selection {
  switch (action.type) {
    case "inList":
    case "inModel":
    case "focused":
      return state[action.type] === action.id ? state : { ...state, [action.type]: action.id };
    case "select":
      return { ...state, locked: action.id === state.locked ? null : action.id };
    case "clear":
      return NOTHING;
  }
}

export function ProjectView({
  project,
  preview,
  titleBlock,
}: {
  project: NumberedProject;
  preview: string | null;
  titleBlock: ReactNode;
}) {
  const [{ inList, inModel, focused, locked }, dispatch] = useReducer(reduce, NOTHING);
  const [resetCount, setResetCount] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const reducedMotion = useReducedMotion();
  const webgl = useWebGL();
  const list = useRef<HTMLOListElement>(null);

  // A locked part stays lit whatever the pointer does.
  const active = locked ?? inList ?? inModel ?? focused;
  const has3D = webgl !== false && !failed;

  const onListHover = useCallback((id: string | null) => dispatch({ type: "inList", id }), []);
  const onModelHover = useCallback((id: string | null) => dispatch({ type: "inModel", id }), []);
  const onFocus = useCallback((id: string | null) => dispatch({ type: "focused", id }), []);
  const onSelect = useCallback((id: string | null) => dispatch({ type: "select", id }), []);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dispatch({ type: "clear" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // A part picked in the model may have its row off screen.
  useEffect(() => {
    if (!locked) return;
    list.current
      ?.querySelector(`[data-component="${CSS.escape(locked)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
  }, [locked, reducedMotion]);

  return (
    <main className="lg:grid lg:min-h-svh lg:grid-cols-[minmax(0,1fr)_26rem] lg:grid-rows-[auto_1fr] lg:[grid-template-areas:'stage_nav'_'stage_panel']">
      <nav className="px-4 sm:px-8 lg:px-7 lg:[grid-area:nav]">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center text-sm text-muted transition-colors hover:text-text lg:mt-2"
        >
          All projects
        </Link>
      </nav>

      <section
        aria-label="3D model"
        data-stage
        data-stage-ready={ready || undefined}
        className="sticky top-0 z-10 h-[46svh] border-y bg-stage lg:h-svh lg:border-y-0 lg:border-r lg:[grid-area:stage]"
      >
        {has3D ? (
          <>
            {webgl && (
              <StageBoundary onError={onError}>
                <div
                  role="img"
                  aria-label={`3D model of ${project.name}. The component list describes its parts.`}
                  className={`size-full cursor-grab touch-none transition-opacity duration-300 active:cursor-grabbing ${ready ? "" : "opacity-0"}`}
                >
                  <Viewer
                    slug={project.slug}
                    model={project.model}
                    components={project.components}
                    activeId={active}
                    reducedMotion={reducedMotion}
                    resetCount={resetCount}
                    onHover={onModelHover}
                    onSelect={onSelect}
                    onReady={onReady}
                  />
                </div>
              </StageBoundary>
            )}
            {!ready && (
              <p role="status" className="absolute inset-0 grid place-items-center text-sm text-muted">
                <span className="[@media(scripting:none)]:hidden">Loading model</span>
                <noscript>The 3D model needs JavaScript. All parts are listed.</noscript>
              </p>
            )}
            <div
              data-stage-controls
              className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-4 pb-2 text-[0.8125rem] text-muted sm:px-6 lg:pb-4"
            >
              <p>
                <span className="pointer-coarse:hidden">Drag to rotate, scroll to zoom</span>
                <span className="hidden pointer-coarse:inline">Tap a part, drag to rotate</span>
              </p>
              <button
                type="button"
                onClick={() => setResetCount((n) => n + 1)}
                disabled={!ready}
                className="pointer-events-auto -mr-2 min-h-11 px-2 text-text underline-offset-4 hover:underline disabled:text-muted"
              >
                Reset view
              </button>
            </div>
          </>
        ) : (
          <>
            {preview && (
              // A plain still: next/image adds nothing on a path that rarely runs.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt={`Still image of ${project.name}`} className="size-full object-contain" />
            )}
            <p role="status" className="absolute inset-x-0 bottom-0 px-4 pb-4 text-sm text-muted sm:px-6">
              {failed
                ? "The 3D model could not be loaded. All parts are listed."
                : "The 3D model needs WebGL, which this browser does not offer. All parts are listed."}
            </p>
          </>
        )}
      </section>

      <div className="flex flex-col gap-10 px-4 pt-6 pb-10 sm:px-8 lg:gap-8 lg:px-7 lg:pt-4 lg:pb-7 lg:[grid-area:panel]">
        <header>
          <h1 className="text-[2rem] leading-[1.05] font-medium tracking-[-0.03em] text-balance">
            {project.name}
          </h1>
          <p className="mt-3 max-w-[48ch] leading-relaxed text-muted">{project.summary}</p>
        </header>
        <ComponentList
          ref={list}
          components={project.components}
          active={active}
          locked={locked}
          showAllNotes={!has3D}
          onHover={onListHover}
          onFocus={onFocus}
          onSelect={onSelect}
        />
        <div className="lg:mt-auto">{titleBlock}</div>
      </div>
    </main>
  );
}
