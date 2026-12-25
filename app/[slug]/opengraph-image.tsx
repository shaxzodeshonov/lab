import { getProject, projects } from "@/lib/projects";
import { SHARE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "The project's 3D model";
export const size = SHARE_SIZE;
export const contentType = "image/png";
export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getProject((await params).slug);
  return shareImage(project?.name ?? "Lab", project);
}
