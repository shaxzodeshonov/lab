import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { previewPath } from "@/lib/preview";
import { STATUS_LABEL, type NumberedProject } from "@/lib/projects";
import { BASE, LINE, MUTED, STAGE, TEXT } from "@/lib/theme";

export const SHARE_SIZE = { width: 1200, height: 630 };

const FONTS = join(process.cwd(), "node_modules/geist/dist/fonts/geist-sans");

/** The card shown when a link is shared: the model above, its title block below. */
export async function shareImage(title: string, project: NumberedProject | undefined) {
  const [regular, medium] = await Promise.all([
    readFile(join(FONTS, "Geist-Regular.ttf")),
    readFile(join(FONTS, "Geist-Medium.ttf")),
  ]);
  const preview = project && previewPath(project.slug);
  const image = preview && (await readFile(join(process.cwd(), "public", preview)));
  const facts = project
    ? [STATUS_LABEL[project.status], `${project.components.length} components`]
    : [];

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          backgroundColor: BASE,
          color: TEXT,
          fontFamily: "Geist",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: 500,
            overflow: "hidden",
            backgroundColor: STAGE,
          }}
        >
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              width={880}
              height={550}
              src={`data:image/png;base64,${image.toString("base64")}`}
            />
          )}
        </div>
        <div
          style={{
            display: "flex",
            flexGrow: 1,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 48px",
            borderTop: `1px solid ${LINE}`,
          }}
        >
          <div style={{ fontSize: 48, fontWeight: 500, letterSpacing: -1.5 }}>{title}</div>
          <div style={{ display: "flex", gap: 36, fontSize: 26, color: MUTED }}>
            {facts.map((fact) => (
              <div key={fact}>{fact}</div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: "Geist", data: regular, weight: 400 },
        { name: "Geist", data: medium, weight: 500 },
      ],
    },
  );
}
