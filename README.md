# Lab

A personal archive of electronics projects as interactive 3D models. Display only: no accounts, backend or database. Every page is generated at build time.

## Run it

Needs Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run preview -- <slug>` | Renders the still image for one project |

## Add a project with a GLB file

You add one data file, one registry line and one model file, then run one command for the still image.

### 1. Name the meshes in Blender

The site finds a part by its **object name**. That is the name in the Outliner next to the orange triangle, not the green mesh data name below it.

1. Double-click each object in the Outliner and give it a clear name, such as `esp32_board` or `case_lid`.
2. A part made of several objects can be listed two ways:
   - list every object name in `meshNames`, or
   - parent the objects to one Empty (select them, select the Empty last, then `Ctrl+P` > Object) and list only the Empty's name.
3. Each name may belong to one component only. Blender adds `.001` to copies, so rename those.
4. Prefer letters, numbers, `_` and `-`. Spaces and dots also work, as long as the data file has the same name that Blender shows.

Two things about materials:

- Parts may share a material. The site copies it per component.
- For a see-through case, lower **Alpha** in the Principled BSDF to about 0.2 and set the render method to **Blended**. A solid case also works: it fades when another part is highlighted.

### 2. Export

File > Export > glTF 2.0, with:

- Format: **glTF Binary (.glb)**
- Include: **Visible Objects** or **Selected Objects**, without cameras and lights
- Transform: **+Y Up** on
- Data > Mesh: **Apply Modifiers** on
- Compression: optional. Draco files work, but the decoder is then loaded from a Google server.

Any scale is fine: the model is resized to fit. The front of the model should face -Y in Blender. Save the file as `public/models/<name>.glb`. Try to stay under about 5 MB, so that it loads quickly on a phone.

### 3. Add the data file

Create `content/projects/plant-monitor.ts`:

```ts
import type { Project } from "@/content/types";

const project: Project = {
  slug: "plant-monitor",
  name: "Plant Monitor",
  summary: "Measures soil moisture and reports it over Wi-Fi.",
  status: "building", // "concept", "building" or "built"
  date: "2027-02-14", // numbered in date order; for a second one that day, add a time: "2027-02-14T15:00"
  model: { type: "glb", src: "/models/plant-monitor.glb" },
  components: [
    {
      id: "board",
      name: "ESP32 dev board",
      note: "Reads the probe and sends the result.",
      quantity: 1,
      meshNames: ["esp32_board"],
    },
    {
      id: "case",
      name: "Case",
      note: "Holds everything.",
      quantity: 1,
      meshNames: ["case_lid", "case_base"],
    },
  ],
};

export default project;
```

### 4. Register it

Add one line to `content/projects/index.ts`:

```ts
export { default as plantMonitor } from "./plant-monitor";
```

### 5. Check the names

Run `npm run dev`, open the project page and look at the browser console. It warns when:

- a name in `meshNames` is not in the file
- a mesh in the file belongs to no component

### 6. Render the still image

Stop the dev server first, then:

```bash
npm run preview -- plant-monitor
```

This saves `public/previews/plant-monitor.png`, which the index and the share card use. Commit it with the project. It needs Google Chrome; for another Chromium browser, set `CHROME_PATH` to its executable. Until you run this, the index shows "No preview yet".

## Add a procedural model

Write a React Three Fiber component as the default export of `models/<key>.tsx`, and use `model: { type: "procedural", key: "<key>" }` in the data file. Give each part's `<group>` or `<mesh>` a `name` that is listed in `meshNames`. Everything else works the same way. `models/desk-weather-station.tsx` is an example.

## How the highlight works

- `lib/highlight.ts` takes any loaded model, groups its meshes by component, and copies the materials of each component. It fades and lights those copies, never the originals.
- `lib/draw-order.ts` sorts the parts from back to front, so see-through parts blend in the right order.
- A part that surrounds most of the others counts as an enclosure, and so does a see-through part with something inside. The pointer reaches through it to the parts inside.
- `components/project-view.tsx` holds what is hovered, focused and locked. The list and the model both read from it.

## Deploy to lab.shxzd.dev

1. Push this repository to GitHub.
2. In Vercel, choose **Add New > Project** and import the repository. Vercel detects Next.js, so keep the default settings. No environment variables are needed.
3. In the new project, open **Settings > Domains**, add `lab.shxzd.dev` and connect it to Production.
4. If Vercel already manages DNS for `shxzd.dev`, that is all. If DNS is somewhere else, Vercel shows a CNAME record. Add it at your DNS provider with the name `lab` and the exact value Vercel shows.
5. Wait until the domain is marked as valid. Vercel then issues the HTTPS certificate by itself.

Each push to `main` publishes a new version.
