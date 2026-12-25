import { projects } from "@/lib/projects";
import { SHARE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "Lab: electronics projects as 3D models";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage("Lab", projects.at(-1));
}
