import type { Project } from "@/content/types";

/** For parts the design has several of: ids("felt", 3) is felt_0, felt_1, felt_2. */
const ids = (name: string, count: number) => Array.from({ length: count }, (_, i) => `${name}_${i}`);

const project: Project = {
  slug: "smart-piano",
  name: "Smart Piano",
  summary:
    "Plays one octave on twelve keys, with its own speaker, screen and volume knob. Wiring is not shown in the model.",
  status: "concept",
  date: "2026-12-25T10:15",
  model: { type: "glb", src: "/models/smart-piano.glb" },
  components: [
    {
      id: "esp32",
      name: "ESP32-S3 board",
      note: "Reads the keys and the knob, and controls the sound and the screen.",
      quantity: 1,
      meshNames: ["esp32", "clips_0", "clip_screws_0"],
    },
    {
      id: "buttons",
      name: "6 mm push button",
      note: "One under each key. It closes when the key is pressed.",
      quantity: 12,
      meshNames: ids("buttons", 12),
    },
    {
      id: "amp",
      name: "MAX98357A amplifier",
      note: "Turns the board's digital sound into a signal for the speaker.",
      quantity: 1,
      meshNames: ["amp"],
    },
    {
      id: "speaker",
      name: "40 mm speaker",
      note: "Plays the notes through the holes in the top.",
      quantity: 1,
      meshNames: ["speaker", "clips_3", "clips_4", "clip_screws_3", "clip_screws_4"],
    },
    {
      id: "screen",
      name: "Screen",
      note: "Shows the note being played and the volume.",
      quantity: 1,
      meshNames: ["screen", "clips_1", "clips_2", "clip_screws_1", "clip_screws_2"],
    },
    {
      id: "encoder",
      name: "Rotary encoder",
      note: "Turn the knob to change the volume.",
      quantity: 1,
      meshNames: ["encoder", "encoder_shaft", "knob"],
    },
    {
      id: "white-keys",
      name: "White key",
      note: "C to B. Each one rocks on a rail at the back.",
      quantity: 7,
      meshNames: ["key_c", "key_d", "key_e", "key_f", "key_g", "key_a", "key_b"],
    },
    {
      id: "black-keys",
      name: "Black key",
      note: "The five sharps, on the same rail as the white keys.",
      quantity: 5,
      meshNames: ["key_c_sharp", "key_d_sharp", "key_f_sharp", "key_g_sharp", "key_a_sharp"],
    },
    {
      id: "springs",
      name: "Spring comb",
      note: "One printed finger per key pushes it back up and protects its button.",
      quantity: 1,
      meshNames: ["spring_comb", ...ids("comb_screws", 4)],
    },
    {
      id: "hinge-bar",
      name: "Hinge bar",
      note: "Keeps the keys on their rail.",
      quantity: 1,
      meshNames: ["hinge_bar", ...ids("bar_screws", 5)],
    },
    {
      id: "case",
      name: "Case",
      note: "Base, body and top panel. Felt pads on the base quiet the keys.",
      quantity: 1,
      meshNames: [
        "base",
        "body",
        "panel",
        ...ids("felt", 12),
        ...ids("feet", 4),
        ...ids("body_screws", 6),
        ...ids("panel_screws", 4),
      ],
    },
  ],
};

export default project;
