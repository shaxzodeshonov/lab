export type Component = {
  id: string;
  name: string;
  /** One line on what the part does. Shown when the part is selected. */
  note: string;
  quantity: number;
  /** Names of the meshes, or of parent objects, that make up this part. */
  meshNames: string[];
};

export type ProjectStatus = "concept" | "building" | "built";

export type ProjectModel =
  /** `src` is a path under /public, for example "/models/clock.glb". */
  | { type: "glb"; src: string }
  /** `key` is the file name in /models, without the extension. */
  | { type: "procedural"; key: string };

export type Project = {
  slug: string;
  name: string;
  summary: string;
  status: ProjectStatus;
  /** YYYY-MM-DD. Projects are numbered in date order; add THH:MM to order two from one day. */
  date: string;
  model: ProjectModel;
  components: Component[];
};
