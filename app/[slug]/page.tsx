import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectView } from "@/components/project-view";
import { TitleBlock } from "@/components/title-block";
import { previewPath } from "@/lib/preview";
import { getProject, projects } from "@/lib/projects";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const project = getProject((await params).slug);
  if (!project) return {};
  const { name: title, summary: description, slug } = project;
  return {
    title,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { type: "article", siteName: "Lab", title, description, url: `/${slug}` },
  };
}

export default async function ProjectPage({ params }: PageProps<"/[slug]">) {
  const project = getProject((await params).slug);
  if (!project) notFound();
  return (
    <ProjectView
      project={project}
      preview={previewPath(project.slug)}
      titleBlock={<TitleBlock project={project} />}
    />
  );
}
