/** One layout shared by the DOM surfaces, WebGL worker and offline geometry baker. */
export const meshes = [
  {
    id: "table",
    size: [8, 0.13, 4],
    position: [0, -1.18, -0.7],
    material: "wood",
  },
  {
    id: "phone",
    size: [1.22, 2.25, 0.12],
    position: [0.52, 0.02, 0.1],
    material: "metal",
    rotationZ: -0.055,
  },
  {
    id: "stand",
    size: [0.87, 1.17, 0.065],
    position: [-0.86, -0.45, 0.28],
    material: "ivory",
  },
  {
    id: "standBase",
    size: [0.96, 0.07, 0.55],
    position: [-0.86, -1.07, 0.12],
    material: "metal",
  },
  {
    id: "terminalBody",
    size: [2.45, 1.58, 0.16],
    position: [2.8, 0, -0.6],
    material: "dark",
    counter: true,
  },
  {
    id: "terminalStem",
    size: [0.15, 0.5, 0.15],
    position: [2.8, -0.85, -0.7],
    material: "metal",
    counter: true,
  },
  {
    id: "terminalBase",
    size: [0.9, 0.07, 0.55],
    position: [2.8, -1.08, -0.6],
    material: "metal",
    counter: true,
  },
  {
    id: "scan",
    size: [0.72, 0.012, 0.012],
    position: [-0.86, -0.45, 0.34],
    material: "scan",
  },
];
export const surfaces = [
  {
    selector: ".handset",
    pixels: [252, 472],
    scale: 0.00455,
    position: [0.52, 0.02, 0.19],
    rotationZ: -0.055,
    action: 2,
    label: "screen",
  },
  {
    selector: ".stand",
    pixels: [180, 245],
    scale: 0.0046,
    position: [-0.86, -0.45, 0.325],
  },
  {
    selector: ".terminal",
    pixels: [510, 310],
    scale: 0.0046,
    position: [2.8, 0, -0.51],
    action: 4,
    label: "inbox",
  },
];
export const poses = [
  [-0.1, 0.12, 5.5, -0.1, -0.05, 0],
  [-0.65, 0.05, 4.9, -0.4, -0.2, 0.2],
  [0.5, 0.08, 4.3, 0.5, 0, 0],
  [0.5, 0.04, 4.3, 0.5, 0, 0],
  [2.8, 0.02, 4.65, 2.8, -0.05, -0.5],
];
