import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/*
 * All sizes are millimetres. x runs left to right, y up, z towards the front.
 * The case is 108 x 50 x 64 with 2 mm walls, standing on y = 0.
 *
 *   back    battery . . . . . . . . . . .  boost converter
 *   front   ESP32, screen above it . . .  charger, switch above it
 *   left wall: vent and sensor            right wall: USB port
 */

type Vec3 = [number, number, number];

const box = (size: Vec3, at: Vec3) => new THREE.BoxGeometry(...size).translate(...at);

/** Upright cylinder, resting on `at`. */
const post = (radius: number, height: number, [x, y, z]: Vec3, segments = 20) =>
  new THREE.CylinderGeometry(radius, radius, height, segments).translate(x, y + height / 2, z);

const merge = (...parts: THREE.BufferGeometry[]) => {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const merged = mergeGeometries(flat);
  parts.forEach((part) => part.dispose());
  return merged;
};

const range = (count: number, start: number, step: number) =>
  Array.from({ length: count }, (_, i) => start + i * step);

/** Circuit board lying flat with rounded corners and real drill holes. */
function board(width: number, depth: number, thickness: number, holes: [number, number, number][] = []) {
  const r = 1;
  const [w, d] = [width / 2, depth / 2];
  const shape = new THREE.Shape()
    .moveTo(-w + r, -d)
    .lineTo(w - r, -d)
    .absarc(w - r, -d + r, r, -Math.PI / 2, 0)
    .lineTo(w, d - r)
    .absarc(w - r, d - r, r, 0, Math.PI / 2)
    .lineTo(-w + r, d)
    .absarc(-w + r, d - r, r, Math.PI / 2, Math.PI)
    .lineTo(-w, -d + r)
    .absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5);
  for (const [x, z, radius] of holes) {
    shape.holes.push(new THREE.Path().absarc(x, -z, radius, 0, Math.PI * 2, true));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 10 })
    .rotateX(-Math.PI / 2);
}

function Piece({
  geometry,
  color,
  metalness = 0,
  roughness = 0.6,
}: {
  geometry: THREE.BufferGeometry;
  color: string;
  metalness?: number;
  roughness?: number;
}) {
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

const STEEL = { color: "#c9ccd1", metalness: 0.9, roughness: 0.32 };
const GOLD = { color: "#d8b36a", metalness: 0.9, roughness: 0.35 };
const CHIP = { color: "#1b1c1f", roughness: 0.5 };
const PLASTIC = { color: "#202226", roughness: 0.75 };
const PASSIVE = { color: "#b49a7c", roughness: 0.6 };

/* ---- ESP32 dev board, 51.5 x 28.3. Origin: top of the board, center. ---- */

const espPins = [-12.7, 12.7].flatMap((z) => range(15, -17.78, 2.54).map((x) => [x, z] as const));

const esp32 = {
  pcb: board(51.5, 28.3, 1.6, [[-23.6, -12, 1.5], [-23.6, 12, 1.5], [23.6, -12, 1.5], [23.6, 12, 1.5]])
    .translate(0, -1.6, 0),
  headers: merge(...[-12.7, 12.7].map((z) => box([38.1, 2.5, 2.4], [0, -2.85, z]))),
  pins: merge(
    ...espPins.map(([x, z]) => box([0.64, 9, 0.64], [x, -4.6, z])),
    ...espPins.map(([x, z]) => post(0.85, 0.5, [x, 0, z], 10)),
  ),
  module: box([25.5, 0.8, 18], [-12.4, 0.4, 0]),
  shield: box([17.6, 2.3, 15.8], [-9, 1.95, 0]),
  // Meandering antenna trace on the bare end of the module.
  antenna: merge(
    ...range(6, -6.5, 2.6).map((z) => box([4.2, 0.08, 0.5], [-21.7, 0.84, z])),
    ...range(5, -5.2, 2.6).map((z, i) => box([0.5, 0.08, 2.1], [i % 2 ? -19.85 : -23.55, 0.84, z])),
  ),
  usb: box([5.6, 2.7, 7.6], [23.4, 1.35, 0]),
  usbMouth: box([0.1, 1.5, 6], [26.23, 1.35, 0]),
  chips: merge(
    box([5, 0.9, 5], [10.5, 0.45, -1.5]),
    box([3.5, 1.6, 6.5], [16.5, 0.8, 5.2]),
    box([1.6, 1, 2.8], [6, 0.5, 6]),
    box([1.6, 1, 2.8], [6, 0.5, -7]),
  ),
  buttons: merge(...[-8.2, 8.8].map((z) => box([3, 1.4, 4], [21, 0.7, z]))),
  caps: merge(...[-8.2, 8.8].map((z) => post(0.9, 0.7, [21, 1.4, z], 16))),
  passives: merge(
    box([1.6, 0.8, 0.8], [10.5, 0.4, 3.4]),
    box([1.6, 0.8, 0.8], [10.5, 0.4, 5.4]),
    box([0.8, 0.8, 1.6], [15.5, 0.4, -4.5]),
    box([0.8, 0.8, 1.6], [17.5, 0.4, -4.5]),
    box([3.2, 1.6, 1.6], [16, 0.8, -8]),
  ),
};

function Esp32() {
  return (
    <group name="esp32" position={[-23, 11.4, 10]}>
      <Piece geometry={esp32.pcb} color="#24262b" roughness={0.5} />
      <Piece geometry={esp32.headers} {...PLASTIC} />
      <Piece geometry={esp32.pins} {...GOLD} />
      <Piece geometry={esp32.module} color="#17181b" />
      <Piece geometry={esp32.shield} {...STEEL} />
      <Piece geometry={esp32.antenna} {...GOLD} />
      <Piece geometry={esp32.usb} {...STEEL} />
      <Piece geometry={esp32.usbMouth} color="#08090b" />
      <Piece geometry={esp32.chips} {...CHIP} />
      <Piece geometry={esp32.buttons} {...STEEL} />
      <Piece geometry={esp32.caps} color="#e6e3dc" />
      <Piece geometry={esp32.passives} {...PASSIVE} />
    </group>
  );
}

/* ---- BME280 breakout, 15.5 x 11.5. Built flat, then stood against the vent. ---- */

const bme280 = {
  pcb: board(15.5, 11.5, 1.2, [[-5.6, -3.6, 1.4], [5.6, -3.6, 1.4]]),
  can: box([2.5, 0.93, 2.5], [0, 1.66, -2]),
  // The pressure port in the lid of the sensor.
  port: post(0.25, 0.04, [0.6, 2.125, -2.6], 10),
  chips: merge(box([1.6, 1, 2.9], [-3.4, 1.7, 0.6]), box([2, 0.9, 2], [3.6, 1.65, 0.6])),
  passives: merge(...[-1.2, 0, 1.2].map((x) => box([0.6, 0.5, 1.1], [x, 1.45, 1.4]))),
  header: box([10.2, 2.5, 2.5], [0, -1.25, 4.2]),
  pins: merge(
    ...range(4, -3.81, 2.54).map((x) => box([0.64, 9.5, 0.64], [x, -3, 4.2])),
    ...range(4, -3.81, 2.54).map((x) => post(0.85, 0.5, [x, 1.2, 4.2], 10)),
  ),
};

function Bme280() {
  return (
    // The sensor side faces the left wall, 0.6 mm clear of it.
    <group name="bme280" position={[-49.3, 36, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2]}>
      <Piece geometry={bme280.pcb} color="#5a3a86" roughness={0.5} />
      <Piece geometry={bme280.can} {...STEEL} />
      <Piece geometry={bme280.port} color="#08090b" />
      <Piece geometry={bme280.chips} {...CHIP} />
      <Piece geometry={bme280.passives} {...PASSIVE} />
      <Piece geometry={bme280.header} {...PLASTIC} />
      <Piece geometry={bme280.pins} {...GOLD} />
    </group>
  );
}

/* ---- 0.96" OLED, 27 x 27.8 module. Origin: front of the board, center. ---- */

/** 5 x 7 pixel glyphs, one string per row. */
const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "°": ["01100", "10010", "10010", "01100", "00000", "00000", "00000"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "%": ["11000", "11001", "00010", "00100", "01000", "10011", "00011"],
  h: ["10000", "10000", "10110", "11001", "10001", "10001", "10001"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
};

/** The 128 x 64 display contents, drawn pixel by pixel. */
function drawScreen() {
  const pixel = 6;
  const canvas = document.createElement("canvas");
  canvas.width = 128 * pixel;
  canvas.height = 64 * pixel;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#050608";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#dfe9f2";
  const write = (text: string, x: number, y: number, scale: number) => {
    [...text].forEach((character, i) => {
      GLYPHS[character]?.forEach((row, line) => {
        [...row].forEach((bit, column) => {
          if (bit === "0") return;
          const side = scale * pixel;
          context.fillRect(
            (x + (i * 6 + column) * scale) * pixel,
            (y + line * scale) * pixel,
            side - 1,
            side - 1,
          );
        });
      });
    });
  };
  write("23.4", 6, 6, 4);
  write("°C", 102, 6, 2);
  write("41%", 6, 45, 2);
  write("1013", 58, 45, 2);
  write("hPa", 108, 52, 1);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const oled = {
  pcb: board(27, 27.8, 1.2, [[-11.6, -12, 1.2], [11.6, -12, 1.2], [-11.6, 12, 1.2], [11.6, 12, 1.2]])
    .rotateX(Math.PI / 2)
    .translate(0, 0, -1.2),
  glass: box([26.7, 19.3, 1.4], [0, 0, 0.7]),
  screen: new THREE.PlaneGeometry(21.74, 10.87).translate(0, 1.6, 1.42),
  screenTexture: drawScreen(),
  flex: box([12, 2.6, 0.12], [0, -10.95, 0.06]),
  header: box([10.2, 2.5, 2.5], [0, 12.2, -2.45]),
  pins: merge(
    ...range(4, -3.81, 2.54).map((x) => box([0.64, 0.64, 9], [x, 12.2, -4.45])),
    ...range(4, -3.81, 2.54).map((x) => post(0.85, 0.12, [0, 0, 0], 10).rotateX(Math.PI / 2).translate(x, 12.2, 0)),
  ),
  back: merge(box([5, 3, 1], [-4, -2, -1.7]), box([2, 3, 1], [6, -3, -1.7]), box([1, 1.8, 0.7], [1.5, -2, -1.55])),
};

/** Where the glass sits in the front wall. */
const SCREEN = { x: -20, y: 31 };

function Oled() {
  return (
    <group name="oled" position={[SCREEN.x, SCREEN.y, 29.8]}>
      <Piece geometry={oled.pcb} color="#1d3a6b" roughness={0.5} />
      <Piece geometry={oled.glass} color="#0b0d11" roughness={0.12} />
      <mesh geometry={oled.screen}>
        <meshBasicMaterial map={oled.screenTexture} toneMapped={false} />
      </mesh>
      <Piece geometry={oled.flex} color="#8a5a2c" />
      <Piece geometry={oled.header} {...PLASTIC} />
      <Piece geometry={oled.pins} {...GOLD} />
      <Piece geometry={oled.back} {...CHIP} />
    </group>
  );
}

/* ---- 18650 cell, 18.4 x 65, in a 77 x 21 holder. Origin: floor of the holder. ---- */

const alongX = (geometry: THREE.BufferGeometry, at: Vec3) =>
  geometry.rotateZ(-Math.PI / 2).translate(...at);

const CELL_Y = 11;

const spring = new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(
    range(49, 0, 1).map((i) => {
      const turn = (i / 48) * Math.PI * 2 * 4;
      const radius = 4 - i * 0.03;
      return new THREE.Vector3(-36.4 + i * 0.0725, CELL_Y + Math.cos(turn) * radius, Math.sin(turn) * radius);
    }),
  ),
  120,
  0.35,
  6,
);

const battery = {
  holder: merge(
    box([77, 1.5, 21], [0, 0.75, 0]),
    box([1.6, 17.5, 21], [-37.7, 10.25, 0]),
    box([1.6, 17.5, 21], [37.7, 10.25, 0]),
    ...[-9.9, 9.9].flatMap((z) => [
      box([73.8, 6, 1.2], [0, 4.5, z]),
      box([12, 5, 1.2], [-26, 10, z]),
      box([12, 5, 1.2], [26, 10, z]),
    ]),
  ),
  wrap: alongX(new THREE.CylinderGeometry(9.2, 9.2, 63.6, 48), [0.2, CELL_Y, 0]),
  negative: alongX(new THREE.CylinderGeometry(8.6, 8.6, 0.7, 40), [-31.95, CELL_Y, 0]),
  insulator: alongX(new THREE.CylinderGeometry(8.4, 8.4, 0.5, 40), [32.25, CELL_Y, 0]),
  positive: alongX(new THREE.CylinderGeometry(4, 4, 1.6, 32), [33.3, CELL_Y, 0]),
  contact: merge(box([0.4, 9, 9], [36.6, CELL_Y, 0]), box([2.3, 5, 5], [35.25, CELL_Y, 0])),
  plate: merge(box([0.4, 9, 9], [-36.7, CELL_Y, 0]), spring),
};

function Battery() {
  return (
    <group name="battery" position={[-12.5, 2.2, -18.4]}>
      <Piece geometry={battery.holder} color="#2a2c31" roughness={0.75} />
      <Piece geometry={battery.wrap} color="#2f7f93" roughness={0.38} />
      <Piece geometry={battery.negative} {...STEEL} />
      <Piece geometry={battery.insulator} color="#e6e3dc" />
      <Piece geometry={battery.positive} {...STEEL} />
      <Piece geometry={battery.contact} {...STEEL} />
      <Piece geometry={battery.plate} {...STEEL} />
    </group>
  );
}

/* ---- TP4056 with protection, 28 x 17.2, USB-C to the right. Origin: top of the board. ---- */

const USB = { width: 8.94, height: 3.26 };

/** USB-C shell: a flat tube with fully rounded sides, open to the right. */
function usbShell(length: number) {
  const outline = (width: number, height: number, path: THREE.Path) => {
    const r = height / 2;
    const w = width / 2 - r;
    return path
      .absarc(w, 0, r, -Math.PI / 2, Math.PI / 2)
      .absarc(-w, 0, r, Math.PI / 2, Math.PI * 1.5)
      .closePath();
  };
  const shape = outline(USB.width, USB.height, new THREE.Shape()) as THREE.Shape;
  shape.holes.push(outline(USB.width - 0.6, USB.height - 0.6, new THREE.Path()));
  return new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 14 })
    .rotateY(Math.PI / 2);
}

const charger = {
  pcb: board(28, 17.2, 1.2, [
    [-12.6, -7.2, 0.6], [-12.6, -2.6, 0.6], [-12.6, 2.6, 0.6], [-12.6, 7.2, 0.6],
  ]).translate(0, -1.2, 0),
  pads: merge(
    ...[-7.2, -2.6, 2.6, 7.2].map((z) =>
      new THREE.RingGeometry(0.6, 1.1, 20).rotateX(-Math.PI / 2).translate(-12.6, 0.03, z),
    ),
    ...[-7, 7].map((z) => box([2.4, 0.06, 1.8], [11, 0.03, z])),
  ),
  shell: usbShell(7.4).translate(8.6, USB.height / 2, 0),
  tongue: box([5.4, 0.7, 6.6], [12, USB.height / 2, 0]),
  shellBack: box([0.4, 2.6, 7], [8.9, USB.height / 2, 0]),
  chips: merge(
    box([5, 1.5, 4], [1.2, 0.75, 0.5]),
    box([3, 1, 4.4], [-7, 0.5, 2.6]),
    box([1.6, 1.1, 2.9], [-7, 0.55, -3.6]),
  ),
  legs: merge(
    ...[-1, 1].flatMap((side) =>
      range(4, -0.7, 1.27).map((x) => box([0.4, 0.2, 1], [x, 0.1, 0.5 + side * 2.4])),
    ),
  ),
  passives: merge(
    box([1.6, 0.8, 0.8], [5.4, 0.4, 5.8]),
    box([1.6, 0.8, 0.8], [5.4, 0.4, -5.6]),
    box([0.8, 0.8, 1.6], [-3.2, 0.4, -4.4]),
    box([0.8, 0.8, 1.6], [-3.2, 0.4, 5]),
  ),
  redLed: box([1.6, 0.7, 0.8], [1.6, 0.35, 7]),
  blueLed: box([1.6, 0.7, 0.8], [1.6, 0.35, -6.6]),
};

/** Center of the USB port in the right wall. */
const PORT = { y: 6.4 + USB.height / 2, z: 20 };

function Charger() {
  return (
    <group name="charger" position={[37.7, 6.4, PORT.z]}>
      <Piece geometry={charger.pcb} color="#1f4fa3" roughness={0.45} />
      <Piece geometry={charger.pads} {...GOLD} />
      <Piece geometry={charger.shell} {...STEEL} />
      <Piece geometry={charger.shellBack} {...STEEL} />
      <Piece geometry={charger.tongue} color="#0d0e10" />
      <Piece geometry={charger.chips} {...CHIP} />
      <Piece geometry={charger.legs} {...STEEL} />
      <Piece geometry={charger.passives} {...PASSIVE} />
      <Piece geometry={charger.redLed} color="#c8483e" />
      <Piece geometry={charger.blueLed} color="#7fa8e8" />
    </group>
  );
}

/* ---- MT3608 module, 36 x 17, long side front to back. Origin: top of the board. ---- */

const boost = {
  pcb: board(17, 36, 1.2, [[-6.4, -15.8, 0.7], [6.4, -15.8, 0.7], [-6.4, 15.8, 0.7], [6.4, 15.8, 0.7]])
    .translate(0, -1.2, 0),
  pads: merge(
    ...[-6.4, 6.4].flatMap((x) =>
      [-15.8, 15.8].map((z) =>
        new THREE.RingGeometry(0.7, 1.5, 20).rotateX(-Math.PI / 2).translate(x, 0.03, z),
      ),
    ),
  ),
  inductor: merge(box([7.3, 1, 7.3], [-2.5, 0.5, 3]), post(3.5, 2.8, [-2.5, 1, 3], 32), box([7.3, 0.7, 7.3], [-2.5, 4.15, 3])),
  winding: post(3.1, 0.05, [-2.5, 4.5, 3], 32),
  trimmer: box([4.8, 10, 9.6], [4.6, 5, -5.6]),
  screw: post(1.1, 1.2, [4.6, 10, -8.8], 20),
  chips: merge(box([1.6, 1.1, 2.9], [-4.4, 0.55, -4.4]), box([2.7, 2.2, 4.4], [4.8, 1.1, 5.6])),
  capacitors: merge(box([3.2, 1.6, 1.8], [-4.2, 0.8, -10.6]), box([3.2, 1.6, 1.8], [0, 0.8, 11.4])),
};

function Boost() {
  return (
    <group name="boost" position={[41, 6, -11]}>
      <Piece geometry={boost.pcb} color="#27406f" roughness={0.5} />
      <Piece geometry={boost.pads} {...GOLD} />
      <Piece geometry={boost.inductor} color="#3a3c41" roughness={0.7} />
      <Piece geometry={boost.winding} color="#55585e" />
      <Piece geometry={boost.trimmer} color="#3b74c9" roughness={0.4} />
      <Piece geometry={boost.screw} {...GOLD} />
      <Piece geometry={boost.chips} {...CHIP} />
      <Piece geometry={boost.capacitors} {...PASSIVE} />
    </group>
  );
}

/* ---- Slide switch, 19.6 mm bracket. Origin: front of the bracket, center. ---- */

const SWITCH = { x: 30, y: 31, slotWidth: 9, slotHeight: 4.4 };

const slideSwitch = {
  bracket: box([19.6, 6.6, 0.5], [0, 0, -0.25]),
  body: box([12.7, 6.4, 5], [0, 0, -3]),
  terminals: merge(...[-4, 0, 4].map((x) => box([1.4, 0.5, 4], [x, 0, -7.5]))),
  knob: merge(
    box([4, 3.8, 4.6], [-2.2, 0, 2.3]),
    ...[-1.2, 0, 1.2].map((x) => box([0.5, 3.8, 0.4], [-2.2 + x, 0, 4.8])),
  ),
};

function SlideSwitch() {
  return (
    <group name="switch" position={[SWITCH.x, SWITCH.y, 29.8]}>
      <Piece geometry={slideSwitch.bracket} {...STEEL} />
      <Piece geometry={slideSwitch.body} {...CHIP} />
      <Piece geometry={slideSwitch.terminals} {...STEEL} />
      <Piece geometry={slideSwitch.knob} color="#e6e3dc" roughness={0.5} />
    </group>
  );
}

/* ---- Case ---- */

type Hole = { u: number; v: number; width: number; height: number; round?: boolean };

const OUTER = { x: 54, y: 25, z: 32 };
const WALL = 2;
const CHAMFER = 1.6;

const HOLES: Record<"front" | "left" | "right", Hole[]> = {
  front: [
    { u: SCREEN.x, v: SCREEN.y, width: 27.1, height: 19.7 },
    { u: SWITCH.x, v: SWITCH.y, width: SWITCH.slotWidth, height: SWITCH.slotHeight },
  ],
  // Vent slots around the sensor.
  left: range(7, -10.8, 3.6).map((u) => ({ u, v: 36, width: 1.7, height: 15, round: true })),
  right: [{ u: -PORT.z, v: PORT.y, width: USB.width + 0.6, height: USB.height + 0.6, round: true }],
};

function holePath({ u, v, width, height, round }: Hole) {
  const r = round ? Math.min(width, height) / 2 : 0.4;
  const [w, h] = [width / 2, height / 2];
  return new THREE.Path()
    .moveTo(u - w + r, v - h)
    .lineTo(u + w - r, v - h)
    .absarc(u + w - r, v - h + r, r, -Math.PI / 2, 0)
    .lineTo(u + w, v + h - r)
    .absarc(u + w - r, v + h - r, r, 0, Math.PI / 2)
    .lineTo(u - w + r, v + h)
    .absarc(u - w + r, v + h - r, r, Math.PI / 2, Math.PI)
    .lineTo(u - w, v - h + r)
    .absarc(u - w + r, v - h + r, r, Math.PI, Math.PI * 1.5);
}

/** The same flat face, seen from the other side. */
function flipped(face: THREE.ShapeGeometry) {
  const index = face.index!;
  for (let i = 0; i < index.count; i += 3) {
    const first = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, first);
  }
  face.computeVertexNormals();
  return face;
}

/**
 * One wall facing +z: an outer skin, an inner skin facing back, and the rims of
 * its holes. Only real surfaces, so nothing doubles up when the case is clear.
 */
function wall(width: number, height: number, centerV: number, holes: Hole[] = []) {
  const rectangle = (w: number, h: number) =>
    new THREE.Shape()
      .moveTo(-w, centerV - h)
      .lineTo(w, centerV - h)
      .lineTo(w, centerV + h)
      .lineTo(-w, centerV + h);
  const paths = holes.map(holePath);
  const outer = rectangle(width / 2 - CHAMFER, height / 2 - CHAMFER);
  const inner = rectangle(width / 2 - WALL, height / 2 - WALL);
  outer.holes.push(...paths);
  inner.holes.push(...paths);

  const rims = paths.map((path) => {
    const points = path.getPoints(8);
    const positions: number[] = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]!;
      if (a.distanceTo(b) < 1e-6) return;
      positions.push(a.x, a.y, 0, b.x, b.y, 0, b.x, b.y, -WALL);
      positions.push(a.x, a.y, 0, b.x, b.y, -WALL, a.x, a.y, -WALL);
    });
    const rim = new THREE.BufferGeometry();
    rim.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    rim.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    rim.computeVertexNormals();
    return rim;
  });

  return merge(
    new THREE.ShapeGeometry(outer, 8),
    flipped(new THREE.ShapeGeometry(inner, 8)).translate(0, 0, -WALL),
    ...rims,
  );
}

/** Flat 45 degree strips along the outer edges, and the triangles where three meet. */
function chamfers() {
  const { x, y, z } = OUTER;
  const c = CHAMFER;
  const positions: number[] = [];
  const add = (a: Vec3, b: Vec3, d: Vec3) => {
    // The case is convex and centered here, so outward is away from the middle.
    const [va, vb, vd] = [a, b, d].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const normal = vb.clone().sub(va).cross(vd.clone().sub(va));
    positions.push(...a, ...(normal.dot(va) > 0 ? [...b, ...d] : [...d, ...b]));
  };
  const quad = (a: Vec3, b: Vec3, d: Vec3, e: Vec3) => {
    add(a, b, d);
    add(a, d, e);
  };
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      quad([-x + c, i * y, j * (z - c)], [x - c, i * y, j * (z - c)], [x - c, i * (y - c), j * z], [-x + c, i * (y - c), j * z]);
      quad([i * x, -y + c, j * (z - c)], [i * x, y - c, j * (z - c)], [i * (x - c), y - c, j * z], [i * (x - c), -y + c, j * z]);
      quad([i * x, j * (y - c), -z + c], [i * x, j * (y - c), z - c], [i * (x - c), j * y, z - c], [i * (x - c), j * y, -z + c]);
      for (const k of [-1, 1]) {
        add([i * x, j * (y - c), k * (z - c)], [i * (x - c), j * y, k * (z - c)], [i * (x - c), j * (y - c), k * z]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry.translate(0, y, 0);
}

const enclosure = {
  shell: merge(
    wall(108, 50, 25, HOLES.front).translate(0, 0, 32),
    wall(108, 50, 25).rotateY(Math.PI).translate(0, 0, -32),
    wall(64, 50, 25, HOLES.left).rotateY(-Math.PI / 2).translate(-54, 0, 0),
    wall(64, 50, 25, HOLES.right).rotateY(Math.PI / 2).translate(54, 0, 0),
    wall(108, 64, 0).rotateX(-Math.PI / 2).translate(0, 50, 0),
    wall(108, 64, 0).rotateX(Math.PI / 2),
    chamfers(),
  ),
  // Stand-offs under the charger, the boost converter and the ESP32.
  posts: merge(
    ...[27, 47].flatMap((x) => [14, 26].map((z) => post(1.4, 3, [x, 2.1, z]))),
    ...[36, 46].flatMap((x) => [-24, 2].map((z) => post(1.4, 2.6, [x, 2.1, z]))),
    ...[-46.6, 0.6].flatMap((x) => [-2, 22].map((z) => post(1.3, 7.5, [x, 2.1, z]))),
  ),
};

function Case() {
  return (
    <group name="case">
      {[enclosure.posts, enclosure.shell].map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <meshStandardMaterial color="#aab4c0" roughness={0.35} transparent opacity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

export default function DeskWeatherStation() {
  return (
    <group>
      <Esp32 />
      <Bme280 />
      <Oled />
      <Battery />
      <Charger />
      <Boost />
      <SlideSwitch />
      <Case />
    </group>
  );
}
