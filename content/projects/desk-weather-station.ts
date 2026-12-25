import type { Project } from "@/content/types";

const project: Project = {
  slug: "desk-weather-station",
  name: "Desk Weather Station",
  summary:
    "Shows temperature, humidity and air pressure on a small screen. Wiring is not shown in the model.",
  status: "concept",
  date: "2026-12-25",
  model: { type: "procedural", key: "desk-weather-station" },
  components: [
    {
      id: "esp32",
      name: "ESP32 dev board",
      note: "Reads the sensor and drives the screen.",
      quantity: 1,
      meshNames: ["esp32"],
    },
    {
      id: "bme280",
      name: "BME280 sensor",
      note: "Measures temperature, humidity and pressure.",
      quantity: 1,
      meshNames: ["bme280"],
    },
    {
      id: "oled",
      name: "0.96\" OLED display",
      note: "Shows the readings.",
      quantity: 1,
      meshNames: ["oled"],
    },
    {
      id: "battery",
      name: "18650 battery with holder",
      note: "Powers the device.",
      quantity: 1,
      meshNames: ["battery"],
    },
    {
      id: "charger",
      name: "TP4056 charging module with protection",
      note: "Charges the battery over USB.",
      quantity: 1,
      meshNames: ["charger"],
    },
    {
      id: "boost",
      name: "MT3608 boost converter",
      note: "Raises battery voltage to 5V for the ESP32.",
      quantity: 1,
      meshNames: ["boost"],
    },
    {
      id: "switch",
      name: "Slide switch",
      note: "Turns the device on and off.",
      quantity: 1,
      meshNames: ["switch"],
    },
    {
      id: "case",
      name: "Case",
      note: "Holds everything.",
      quantity: 1,
      meshNames: ["case"],
    },
  ],
};

export default project;
