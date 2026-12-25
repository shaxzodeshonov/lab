import type { Ref } from "react";
import type { Component } from "@/content/types";

export function ComponentList({
  ref,
  components,
  active,
  locked,
  showAllNotes,
  onHover,
  onFocus,
  onSelect,
}: {
  ref: Ref<HTMLOListElement>;
  components: Component[];
  active: string | null;
  locked: string | null;
  /** Without a 3D model there is nothing to select, so every note is open. */
  showAllNotes: boolean;
  onHover: (id: string | null) => void;
  onFocus: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <section aria-labelledby="components-heading">
      <h2 id="components-heading" className="pb-2 text-sm text-muted">
        Components
      </h2>
      <ol
        ref={ref}
        className="border-t"
        // On the list, not the rows: moving between rows never passes through "nothing".
        onPointerLeave={(event) => event.pointerType !== "touch" && onHover(null)}
      >
        {components.map(({ id, name, note, quantity }, i) => {
          const lit = id === active;
          const open = showAllNotes || id === locked;
          const label = (
            <>
              <span
                className={`w-7 shrink-0 font-mono text-[0.8125rem] transition-colors duration-200 ${lit ? "text-accent" : "text-muted"}`}
              >
                {i + 1}
              </span>
              <span className="grow">{name}</span>
              {quantity > 1 && <span className="font-mono text-[0.8125rem] text-muted">×{quantity}</span>}
            </>
          );
          return (
            <li
              key={id}
              data-component={id}
              data-lit={lit || undefined}
              className={`relative scroll-mt-[calc(46svh+0.5rem)] scroll-mb-4 border-b transition-colors duration-200 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent before:transition-opacity before:duration-200 lg:scroll-mt-4 ${
                lit ? "before:opacity-100" : "before:opacity-0"
              } ${active && !lit ? "text-muted" : "text-text"} ${id === locked ? "bg-stage" : ""}`}
              onPointerEnter={(event) => event.pointerType !== "touch" && onHover(id)}
            >
              {showAllNotes ? (
                <div className="flex items-baseline px-3 pt-3">{label}</div>
              ) : (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`note-${id}`}
                  onClick={() => onSelect(id)}
                  // Only for keyboard focus. A mouse click also focuses, and
                  // would leave the part lit after the pointer has gone.
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && onFocus(id)}
                  onBlur={() => onFocus(null)}
                  className="flex min-h-12 w-full items-baseline px-3 py-3 text-left"
                >
                  {label}
                </button>
              )}
              <div
                id={`note-${id}`}
                className={`grid transition-[grid-template-rows,visibility] duration-200 [@media(scripting:none)]:visible [@media(scripting:none)]:grid-rows-[1fr] ${
                  open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
                }`}
              >
                <p className="overflow-hidden pr-3 pl-10 text-[0.9375rem] text-muted">
                  <span className="block pb-3">{note}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
