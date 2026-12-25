import * as registry from "@/content/projects";
import type { Project, ProjectStatus } from "@/content/types";

export type NumberedProject = Project & { number: number };

function assertUnique(values: string[], what: string) {
  const repeated = values.find((value, i) => values.indexOf(value) !== i);
  if (repeated) throw new Error(`Duplicate ${what}: "${repeated}"`);
}

function check(projects: Project[]) {
  assertUnique(projects.map((p) => p.slug), "project slug");
  for (const { slug, date, components } of projects) {
    if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(date)) {
      throw new Error(`${slug}: date must be YYYY-MM-DD or YYYY-MM-DDTHH:MM, got "${date}"`);
    }
    assertUnique(components.map((c) => c.id), `component id in ${slug}`);
    assertUnique(components.flatMap((c) => c.meshNames), `mesh name in ${slug}`);
  }
  return projects;
}

/** Oldest first, so a project keeps its number when newer ones are added. */
export const projects: NumberedProject[] = check(Object.values(registry))
  .toSorted((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug))
  .map((project, i) => ({ ...project, number: i + 1 }));

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  concept: "Concept",
  building: "Building",
  built: "Built",
};

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso.slice(0, 10)));
}
