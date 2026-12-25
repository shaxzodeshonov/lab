import Image from "next/image";
import Link from "next/link";
import { TitleBlock } from "@/components/title-block";
import { PREVIEW_SIZE, previewPath } from "@/lib/preview";
import { projects } from "@/lib/projects";

export default function IndexPage() {
  return (
    <main className="mx-auto max-w-[1600px] px-4 pb-16 sm:px-8 lg:px-12">
      <header className="flex flex-col gap-x-12 gap-y-2 py-8 sm:flex-row sm:items-baseline lg:py-10">
        <h1 className="text-2xl font-medium tracking-tight">Lab</h1>
        <p className="max-w-[52ch] text-muted">
          Electronics projects as 3D models. Open one to see where each part sits and what it does.
        </p>
      </header>
      <ol className="space-y-12 lg:space-y-16">
        {projects.map((project, i) => {
          const preview = previewPath(project.slug);
          return (
            <li key={project.slug}>
              <Link
                href={`/${project.slug}`}
                className="group grid border lg:grid-cols-[minmax(0,1fr)_23rem]"
              >
                <div className="relative aspect-[8/5] overflow-hidden border-b bg-stage lg:border-r lg:border-b-0">
                  {preview ? (
                    <Image
                      src={preview}
                      alt=""
                      {...PREVIEW_SIZE}
                      priority={i === 0}
                      sizes="(min-width: 1024px) 70vw, 100vw"
                      className="size-full object-cover"
                    />
                  ) : (
                    <p className="p-4 text-sm text-muted">No preview yet</p>
                  )}
                </div>
                <div className="flex flex-col justify-between gap-10">
                  <div className="px-5 pt-5 lg:px-6 lg:pt-6">
                    <h2 className="text-3xl leading-[1.05] font-medium tracking-[-0.03em] text-balance underline-offset-[0.2em] decoration-1 group-hover:underline lg:text-[2.5rem]">
                      {project.name}
                    </h2>
                    <p className="mt-4 max-w-[40ch] leading-relaxed text-muted">{project.summary}</p>
                  </div>
                  <div className="-mr-px -mb-px -ml-px">
                    <TitleBlock project={project} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
