"use client";

// RANARIA: Tila, a courier frog, crosses a highway and a river to deliver
// letters on four lily pads. Everything is drawn with the canvas, with no
// images. Nothing here is global state: the helpers receive what they need.

// ── Board ────────────────────────────────────────────────────────────────────
const W = 800;
const H = 600;
const CELL = 50;

/** Row 0 is the time panel */
const GOAL_ROW = 1;
/** Rows 2 to 5 are the river */
const ISLAND_ROW = 6;
/** Rows 7 to 10 are the highway */
const START_ROW = 11;

const LILY_X = [100, 300, 500, 700] as const;
/** Farthest the centre of Tila can land from the centre of a lily pad */
const LILY_REACH = 30;

/** Side of the square that collides with the vehicles */
const TILA_SIZE = 30;
const VEHICLE_H = 38;
const PLATFORM_H = 36;

// ── Lanes ────────────────────────────────────────────────────────────────────
/** Length of the circuit of every lane */
const LOOP = 1000;
/** Part of the circuit hidden to the left of the canvas */
const LOOP_MARGIN = 200;

type VehicleKind = "van" | "scooter" | "tanker" | "car";
type PlatformKind = "reeds" | "boat" | "cork" | "log";

type Lane<Kind> = {
  row: number;
  kind: Kind;
  /** 1 moves right, -1 moves left */
  direction: 1 | -1;
  /** Pixels per second at level 1 */
  speed: number;
  count: number;
  width: number;
  phase: number;
};

// prettier-ignore
const PLATFORM_LANES: readonly Lane<PlatformKind>[] = [
  { row: 2, kind: "reeds", direction: 1, speed: 75, count: 3, width: 120, phase: 50 },
  { row: 3, kind: "boat", direction: -1, speed: 50, count: 2, width: 200, phase: 100 },
  { row: 4, kind: "cork", direction: 1, speed: 90, count: 4, width: 100, phase: 0 },
  { row: 5, kind: "log", direction: -1, speed: 60, count: 3, width: 150, phase: 0 },
];

// prettier-ignore
const VEHICLE_LANES: readonly Lane<VehicleKind>[] = [
  { row: 7, kind: "van", direction: -1, speed: 70, count: 3, width: 100, phase: 50 },
  { row: 8, kind: "scooter", direction: 1, speed: 140, count: 2, width: 45, phase: 250 },
  { row: 9, kind: "tanker", direction: -1, speed: 100, count: 2, width: 150, phase: 100 },
  { row: 10, kind: "car", direction: 1, speed: 80, count: 3, width: 70, phase: 0 },
];

// ── Colours ──────────────────────────────────────────────────────────────────
const COLORS = {
  panel: "#0a0a18",
  label: "#fff",
  timeTrack: "#24243a",
  time: "#00ff88",
  timeLow: "#ff4d6d",
  goal: "#0f3b2a",
  rush: "#2f8f5b",
  lily: "#3ddc84",
  lilyVein: "#1c7a48",
  water: "#062a4a",
  ripple: "rgba(120,200,255,0.22)",
  sand: "#c9a86a",
  sandDot: "#a8854a",
  asphalt: "#1a1a22",
  laneLine: "rgba(255,255,255,0.35)",
  sidewalk: "#4a4a58",
  joint: "#33333f",
  vehicleBody: "#12121c",
  window: "#9fe8ff",
  wheel: "#050508",
  frog: "#1fd1c1",
  frogDark: "#128a80",
  backpack: "#ff7f6e",
  letter: "#fff6e0",
  eye: "#fff",
  pupil: "#08141a",
} as const;

/** Neon outline of each vehicle */
const VEHICLE_COLORS: Record<VehicleKind, string> = {
  van: "#ff2bd6",
  scooter: "#f5ff00",
  tanker: "#ff8a1f",
  car: "#00f5ff",
};

// ── Rules ────────────────────────────────────────────────────────────────────
const levelMultiplier = (level: number) => Math.min(2, 1 + 0.1 * (level - 1));

/** Centre of a row */
const rowY = (row: number) => row * CELL + CELL / 2;

/** Left edge of the object `index` of a lane after `t` seconds of game */
function objectLeft(
  { direction, speed, count, phase }: Lane<unknown>,
  index: number,
  t: number,
  multiplier: number,
) {
  const travelled =
    phase + (index * LOOP) / count + direction * speed * multiplier * t;
  // `%` keeps the sign of the dividend, and the position must be positive
  return (((travelled % LOOP) + LOOP) % LOOP) - LOOP_MARGIN;
}

/** True when the square of Tila, centred on `x`, `y`, overlaps a vehicle */
function hitsVehicle(x: number, y: number, t: number, multiplier: number) {
  const half = TILA_SIZE / 2;
  return VEHICLE_LANES.some((lane) => {
    if (Math.abs(y - rowY(lane.row)) >= half + VEHICLE_H / 2) return false;
    for (let i = 0; i < lane.count; i++) {
      const left = objectLeft(lane, i, t, multiplier);
      if (x + half > left && x - half < left + lane.width) return true;
    }
    return false;
  });
}

/** The platform of `row` under the centre of Tila; null over open water */
function findPlatform(x: number, row: number, t: number, multiplier: number) {
  const lane = PLATFORM_LANES.find((candidate) => candidate.row === row);
  if (!lane) return null;
  for (let index = 0; index < lane.count; index++) {
    const left = objectLeft(lane, index, t, multiplier);
    if (x >= left && x <= left + lane.width) return { lane, index, left };
  }
  return null;
}

/** Index of the lily pad under `x`, free or not; null between two of them */
function findLilyPad(x: number) {
  const index = LILY_X.findIndex((lily) => Math.abs(x - lily) <= LILY_REACH);
  return index === -1 ? null : index;
}

// ── Drawing ──────────────────────────────────────────────────────────────────
function fillRound(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function fillEllipse(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Where Tila looks, as the angle from looking up */
const FACING = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
} as const;
type Facing = keyof typeof FACING;

/** Tila seen from above, centred on `x`, `y` */
function drawTila(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: Facing = "up",
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(FACING[facing]);

  // Legs
  for (const side of [-1, 1]) {
    fillEllipse(ctx, COLORS.frogDark, side * 13, 11, 6, 9);
    fillEllipse(ctx, COLORS.frogDark, side * 13, -7, 4, 6);
  }
  // Body and head
  fillEllipse(ctx, COLORS.frog, 0, 2, 13, 15);
  fillEllipse(ctx, COLORS.frog, 0, -9, 11, 9);
  // Backpack with a letter
  fillRound(ctx, COLORS.backpack, -8, -1, 16, 15, 5);
  fillRound(ctx, COLORS.letter, -5, 3, 10, 7, 1);
  // Eyes
  for (const side of [-1, 1]) {
    fillEllipse(ctx, COLORS.eye, side * 7, -13, 5, 5);
    fillEllipse(ctx, COLORS.pupil, side * 7, -15, 2.5, 2.5);
  }

  ctx.restore();
}

/** A round leaf with a notch */
function drawLilyPad(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = COLORS.lily;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 23, -Math.PI / 2 + 0.35, Math.PI * 1.5 - 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = COLORS.lilyVein;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const angle of [0, 0.75, 1.5, 2.25, 3]) {
    const a = angle + 0.07;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17);
  }
  ctx.stroke();
}

/** The still background; `delivered` marks the lily pads already taken */
function drawBoard(
  ctx: CanvasRenderingContext2D,
  delivered: readonly boolean[],
) {
  const band = (color: string, row: number, rows: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, row * CELL, W, rows * CELL);
  };

  ctx.shadowBlur = 0;
  band(COLORS.panel, 0, 1);
  band(COLORS.goal, GOAL_ROW, 1);
  band(COLORS.water, GOAL_ROW + 1, ISLAND_ROW - GOAL_ROW - 1);
  band(COLORS.sand, ISLAND_ROW, 1);
  band(COLORS.asphalt, ISLAND_ROW + 1, START_ROW - ISLAND_ROW - 1);
  band(COLORS.sidewalk, START_ROW, 1);

  // Rushes, with a gap around each lily pad
  ctx.strokeStyle = COLORS.rush;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 6; x < W; x += 12) {
    if (LILY_X.some((lily) => Math.abs(x - lily) < 34)) continue;
    const bottom = (GOAL_ROW + 1) * CELL;
    ctx.moveTo(x, bottom);
    ctx.lineTo(x + ((x % 24) - 12) / 3, bottom - 26 - (x % 5) * 4);
  }
  ctx.stroke();

  LILY_X.forEach((x, i) => {
    drawLilyPad(ctx, x, rowY(GOAL_ROW));
    if (delivered[i]) drawTila(ctx, x, rowY(GOAL_ROW), "down");
  });

  // Ripples
  ctx.strokeStyle = COLORS.ripple;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let row = GOAL_ROW + 1; row < ISLAND_ROW; row++) {
    for (let x = (row % 2) * 45 + 10; x < W; x += 90) {
      ctx.moveTo(x, rowY(row) + 16);
      ctx.quadraticCurveTo(x + 12, rowY(row) + 10, x + 24, rowY(row) + 16);
    }
  }
  ctx.stroke();

  // Sand grains
  ctx.fillStyle = COLORS.sandDot;
  for (let x = 8; x < W; x += 23) {
    ctx.fillRect(x, ISLAND_ROW * CELL + 8 + ((x * 7) % 34), 3, 3);
  }

  // Dashed lines between the lanes of the highway
  ctx.strokeStyle = COLORS.laneLine;
  ctx.lineWidth = 2;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  for (let row = ISLAND_ROW + 2; row < START_ROW; row++) {
    ctx.moveTo(0, row * CELL);
    ctx.lineTo(W, row * CELL);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Joints of the sidewalk
  ctx.strokeStyle = COLORS.joint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = CELL; x < W; x += CELL) {
    ctx.moveTo(x, START_ROW * CELL);
    ctx.lineTo(x, H);
  }
  ctx.stroke();
}

/** A dark body with a neon outline, heading where its lane goes */
function drawVehicle(
  ctx: CanvasRenderingContext2D,
  { row, kind, direction, width }: Lane<VehicleKind>,
  left: number,
) {
  const color = VEHICLE_COLORS[kind];
  const top = -VEHICLE_H / 2;

  ctx.save();
  // Drawn heading right from x = 0, and mirrored for the lanes going left
  ctx.translate(direction === 1 ? left : left + width, rowY(row));
  ctx.scale(direction, 1);

  for (const x of [width * 0.2, width * 0.8]) {
    fillRound(ctx, COLORS.wheel, x - 8, top - 2, 16, VEHICLE_H + 4, 3);
  }

  const outline = (x: number, y: number, w: number, h: number, r: number) => {
    fillRound(ctx, COLORS.vehicleBody, x, y, w, h, r);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    // `shadowBlur` ignores the canvas transform, so it is scaled here
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * (window.devicePixelRatio || 1);
    ctx.stroke();
    ctx.shadowBlur = 0;
  };
  const inner = VEHICLE_H - 4;

  switch (kind) {
    case "van":
      outline(1, top + 2, width - 2, inner, 6);
      fillRound(ctx, COLORS.window, width - 20, top + 8, 10, inner - 12, 2);
      fillRound(ctx, color, 16, -3, width - 48, 6, 3);
      break;
    case "scooter":
      outline(4, -6, width - 8, 12, 6);
      fillEllipse(ctx, color, width / 2 - 4, 0, 8, 10);
      fillRound(ctx, COLORS.window, width - 9, -12, 4, 24, 2);
      break;
    case "tanker":
      outline(1, top + 3, width - 46, inner - 2, 17);
      outline(width - 40, top + 2, 39, inner, 6);
      fillRound(ctx, COLORS.window, width - 16, top + 8, 9, inner - 12, 2);
      for (const x of [30, 60]) fillRound(ctx, color, x, top + 7, 4, 24, 2);
      break;
    case "car":
      outline(1, top + 3, width - 2, inner - 2, 13);
      fillRound(ctx, COLORS.window, width - 26, top + 9, 9, inner - 14, 2);
      fillRound(ctx, COLORS.window, 14, top + 9, 6, inner - 14, 2);
      break;
  }

  ctx.restore();
}

/** Something that floats; it fills the whole width that carries Tila */
function drawPlatform(
  ctx: CanvasRenderingContext2D,
  { row, kind, width }: Lane<PlatformKind>,
  left: number,
) {
  const top = rowY(row) - PLATFORM_H / 2;
  ctx.shadowBlur = 0;

  switch (kind) {
    case "reeds":
      for (let i = 0; i < 4; i++) {
        const color = i % 2 ? "#8a9a3b" : "#a5b84a";
        fillRound(ctx, color, left, top + i * 9, width, 9, 4);
      }
      for (const x of [width * 0.2, width * 0.8]) {
        fillRound(ctx, "#5c4a24", left + x - 4, top - 1, 8, PLATFORM_H + 2, 3);
      }
      break;
    case "boat":
      // Upside down: a hull with a keel along it
      fillRound(ctx, "#8c3b3b", left, top, width, PLATFORM_H, PLATFORM_H / 2);
      fillRound(ctx, "#b85450", left + 12, top + 6, width - 24, 24, 12);
      fillRound(ctx, "#e8d7b0", left + 20, top + 16, width - 40, 4, 2);
      break;
    case "cork":
      fillRound(ctx, "#b8854d", left, top, width, PLATFORM_H, 8);
      ctx.fillStyle = "#8f6334";
      for (let x = 10; x < width - 6; x += 13) {
        ctx.fillRect(left + x, top + 6 + ((x * 5) % 22), 4, 3);
      }
      for (const x of [width / 3, (width * 2) / 3]) {
        fillRound(ctx, "#e8d7b0", left + x - 2, top, 4, PLATFORM_H, 1);
      }
      break;
    case "log":
      fillRound(ctx, "#6e4424", left, top, width, PLATFORM_H, 12);
      for (const y of [10, 19, 27]) {
        fillRound(ctx, "#8d5a32", left + 16, top + y, width - 44, 3, 1.5);
      }
      fillEllipse(ctx, "#c99a66", left + width - 11, rowY(row), 9, 16);
      fillEllipse(ctx, "#8d5a32", left + width - 11, rowY(row), 4, 8);
      break;
  }
}

/** The label and the bar of row 0; `fraction` is the time left, from 0 to 1 */
function drawTimeBar(ctx: CanvasRenderingContext2D, fraction: number) {
  const x = 120;
  const width = W - x - 20;
  const left = Math.max(0, Math.min(1, fraction));

  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.label;
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TIEMPO", 20, rowY(0));

  fillRound(ctx, COLORS.timeTrack, x, rowY(0) - 9, width, 18, 9);
  if (left === 0) return;
  const color = left > 0.25 ? COLORS.time : COLORS.timeLow;
  fillRound(ctx, color, x, rowY(0) - 9, width * left, 18, 9);
}
