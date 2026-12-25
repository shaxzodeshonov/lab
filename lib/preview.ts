import { existsSync } from "node:fs";
import { join } from "node:path";

export const PREVIEW_SIZE = { width: 1600, height: 1000 };

/** Public path of a project's still image, or null if it has not been rendered yet. */
export function previewPath(slug: string) {
  const path = `/previews/${slug}.png`;
  return existsSync(join(process.cwd(), "public", path)) ? path : null;
}
