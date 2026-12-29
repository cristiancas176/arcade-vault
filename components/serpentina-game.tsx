"use client";

// Snake on a 20×15 board. The fruit sprites come from Google Snake, through
// The Spriters Resource. Nothing here is global state: the helpers receive the
// snake or scene they need and return new values.

import { memo, useEffect, useImperativeHandle, useRef } from "react";

import type {
  GameControls,
  GamePhase,
  GameProps,
  GameSkin,
  PlayStats,
} from "@/components/game-contract";

// ── Constants ────────────────────────────────────────────────────────────────
const W = 800;
const H = 600;

const COLS = 20;
const ROWS = 15;
const CELL = 40;

const START_LIVES = 3;
const FRUIT_POINTS = 10;
const FRUITS_PER_LEVEL = 5;
/** Cells per second at level 1 */
const BASE_SPEED = 8;
const MAX_SPEED = 18;
/** Turns waiting to be applied, one per step */
const MAX_QUEUED_TURNS = 2;

/** Longest step of the loop, in ms */
const MAX_DT = 50;

const SPRITESHEET_SRC = "/games/serpentina/fruits.png";

/** A cell of the board, or a one cell step when used as a direction */
type Cell = { x: number; y: number };

const DIRECTIONS: Partial<Record<string, Cell>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const START_DIRECTION: Cell = { x: 1, y: 0 };

/** Left and right of where the head looks */
const EYE_SIDES = [-1, 1] as const;

// ── Skins ────────────────────────────────────────────────────────────────────
// Visual only: cells, timings and sizes of the board are the same in every skin
type Palette = {
  background: string;
  grid: string;
  head: string;
  body: string;
  eye: string;
  title: string;
  dim: string;
  /** Corner radius of the snake segments */
  radius: number;
  squareEyes: boolean;
  /** Blur of the glow in logical pixels; 0 draws flat */
  glow: number;
  /** Glow around the fruit, so that it does not blend with the snake */
  fruitGlow: string;
  /** Colours the fruit is repainted with; null keeps the original sprites */
  fruitColors: readonly string[] | null;
};

const PALETTES: Record<GameSkin, Palette> = {
  clasico: {
    background: "#12121c",
    grid: "#1f1f2e",
    head: "#b9f27c",
    body: "#4caf50",
    eye: "#12121c",
    title: "#fff",
    dim: "rgba(255,255,255,0.65)",
    radius: 8,
    squareEyes: false,
    glow: 0,
    fruitGlow: "transparent",
    fruitColors: null,
  },
  neon: {
    background: "#07001a",
    grid: "#24105c",
    head: "#ff2bd6",
    body: "#00f5ff",
    eye: "#07001a",
    title: "#00f5ff",
    dim: "#b9b4ff",
    radius: 8,
    squareEyes: false,
    glow: 12,
    fruitGlow: "#f5ff00",
    fruitColors: null,
  },
  // Flat colours inspired by the PICO-8 palette. The snake is blue because many
  // of the fruit and vegetables are green
  retro: {
    background: "#000",
    grid: "#1d2b53",
    head: "#fff1e8",
    body: "#29adff",
    eye: "#000",
    title: "#ff004d",
    dim: "#c2c3c7",
    radius: 0,
    squareEyes: true,
    glow: 0,
    fruitGlow: "transparent",
    // prettier-ignore
    fruitColors: [
      "#fff1e8", "#c2c3c7", "#83769c", "#7e2553", "#ff004d",
      "#ff6c24", "#ff6e59", "#ffa300", "#ffec27", "#ffccaa",
      "#c8913f", "#ab5236", "#00e436", "#00b543", "#008751",
      "#29adff",
    ],
  },
};

/** `shadowBlur` ignores the canvas transform, so it is scaled here */
function setGlow(
  ctx: CanvasRenderingContext2D,
  { glow }: Palette,
  color: string,
) {
  ctx.shadowColor = color;
  ctx.shadowBlur = glow * (window.devicePixelRatio || 1);
}

function isTextField(target: EventTarget | null) {
  return (
    target instanceof HTMLElement && target.matches("input, textarea, select")
  );
}

// ── Sprites ──────────────────────────────────────────────────────────────────
// Pixel art row of fruits.png. All of them share `y` and height.
const SPRITE_Y = 136;
const SPRITE_H = 160;

/** Horizontal slice of the row: x, width */
type Sprite = readonly [number, number];

const FRUIT_SPRITES: readonly Sprite[] = [
  [34, 110], // Manzana
  [186, 150], // Plátano
  [378, 110], // Piña
  [540, 130], // Uva
  [712, 130], // Calabaza
  [894, 110], // Nabo
  [1066, 110], // Berenjena
  [1228, 130], // Fresa
  [1400, 130], // Cereza
  [1582, 110], // Zanahoria
  [1734, 150], // Seta
  [1906, 150], // Brócoli
  [2068, 170], // Sandía
  [2250, 140], // Pimiento
  [2432, 130], // Kiwi
  [2604, 130], // Limón
  [2786, 110], // Naranja
  [2948, 130], // Melocotón
  [3110, 150], // Cacahuete
  [3302, 110], // Frambuesa
  [3454, 150], // Tomate
  [3637, 130], // Ensalada
];

type Fruit = Cell & { sprite: Sprite };

/** Where the fruit is drawn from: `y` is the top of the row in `image` */
type Sheet = { image: CanvasImageSource; y: number };

/**
 * A copy of the pixel art row with every pixel moved to its nearest colour of
 * `colors`. The alpha is kept. Null if the canvas cannot be read.
 */
function repaintSprites(
  sheet: HTMLImageElement,
  colors: readonly string[],
): Sheet | null {
  const canvas = document.createElement("canvas");
  canvas.width = sheet.naturalWidth;
  canvas.height = SPRITE_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(sheet, 0, -SPRITE_Y);

  const rgb = colors.map((color) => {
    const value = parseInt(color.slice(1), 16);
    return [value >> 16, (value >> 8) & 255, value & 255] as const;
  });
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let nearest = rgb[0];
    let best = Infinity;
    for (const color of rgb) {
      const distance =
        (data[i] - color[0]) ** 2 +
        (data[i + 1] - color[1]) ** 2 +
        (data[i + 2] - color[2]) ** 2;
      if (distance < best) {
        best = distance;
        nearest = color;
      }
    }
    data.set(nearest, i);
  }
  ctx.putImageData(pixels, 0, 0);
  return { image: canvas, y: 0 };
}

// ── Snake, board and fruit ───────────────────────────────────────────────────
/** Head first */
const initialSnake = (): Cell[] => [
  { x: 10, y: 7 },
  { x: 9, y: 7 },
  { x: 8, y: 7 },
];

const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

const isOpposite = (a: Cell, b: Cell) => a.x === -b.x && a.y === -b.y;

const nextHead = (snake: Cell[], direction: Cell): Cell => ({
  x: snake[0].x + direction.x,
  y: snake[0].y + direction.y,
});

const isOutside = ({ x, y }: Cell) => x < 0 || x >= COLS || y < 0 || y >= ROWS;

/** True when the head leaves the board or runs into the body */
function crashes(snake: Cell[], head: Cell, eats: boolean) {
  if (isOutside(head)) return true;
  // Unless the snake grows, the tail leaves its cell in this same step
  const body = eats ? snake : snake.slice(0, -1);
  return body.some((part) => sameCell(part, head));
}

/** The snake one step ahead; it keeps its tail, and so grows, when it eats */
const advance = (snake: Cell[], head: Cell, eats: boolean): Cell[] => [
  head,
  ...(eats ? snake : snake.slice(0, -1)),
];

/** A fruit on a random free cell; null when the snake fills the board */
function placeFruit(snake: Cell[]): Fruit | null {
  const taken = new Set(snake.map(({ x, y }) => y * COLS + x));
  const free: number[] = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    if (!taken.has(i)) free.push(i);
  }
  if (!free.length) return null;

  const index = free[Math.floor(Math.random() * free.length)];
  return {
    x: index % COLS,
    y: Math.floor(index / COLS),
    sprite: FRUIT_SPRITES[Math.floor(Math.random() * FRUIT_SPRITES.length)],
  };
}

const levelFor = (eaten: number) => Math.floor(eaten / FRUITS_PER_LEVEL) + 1;

/** Milliseconds between two steps */
const stepInterval = (level: number) =>
  1000 / Math.min(MAX_SPEED, BASE_SPEED + level - 1);

// ── Drawing ──────────────────────────────────────────────────────────────────
type Scene = {
  phase: GamePhase;
  /** Head first */
  snake: Cell[];
  /** Where the head looks */
  direction: Cell;
  fruit: Fruit | null;
};

function drawBoard(ctx: CanvasRenderingContext2D, palette: Palette) {
  ctx.shadowBlur = 0;
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(c * CELL, 0);
    ctx.lineTo(c * CELL, H);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(0, r * CELL);
    ctx.lineTo(W, r * CELL);
  }
  ctx.stroke();
}

/** Centred on its cell, keeping the proportions and the hard pixel edges */
function drawFruit(
  ctx: CanvasRenderingContext2D,
  sheet: Sheet,
  { x, y, sprite: [sx, sw] }: Fruit,
  palette: Palette,
) {
  const scale = CELL / Math.max(sw, SPRITE_H);
  const w = sw * scale;
  const h = SPRITE_H * scale;
  const dx = x * CELL + (CELL - w) / 2;
  const dy = y * CELL + (CELL - h) / 2;

  ctx.imageSmoothingEnabled = false;
  setGlow(ctx, palette, palette.fruitGlow);
  ctx.drawImage(sheet.image, sx, sheet.y, sw, SPRITE_H, dx, dy, w, h);
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  snake: Cell[],
  direction: Cell,
  palette: Palette,
) {
  const addSegment = ({ x, y }: Cell) =>
    ctx.roundRect(
      x * CELL + 2,
      y * CELL + 2,
      CELL - 4,
      CELL - 4,
      palette.radius,
    );

  // The body is a single path, so that a long snake costs only one glow
  setGlow(ctx, palette, palette.body);
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  snake.slice(1).forEach(addSegment);
  ctx.fill();

  // The head goes last, on top
  setGlow(ctx, palette, palette.head);
  ctx.fillStyle = palette.head;
  ctx.beginPath();
  addSegment(snake[0]);
  ctx.fill();

  // Two eyes, towards where the head looks
  const cx = snake[0].x * CELL + CELL / 2;
  const cy = snake[0].y * CELL + CELL / 2;
  ctx.shadowBlur = 0;
  ctx.fillStyle = palette.eye;
  for (const side of EYE_SIDES) {
    const ex = cx + direction.x * 8 - direction.y * 8 * side;
    const ey = cy + direction.y * 8 + direction.x * 8 * side;
    if (palette.squareEyes) {
      ctx.fillRect(ex - 4, ey - 4, 8, 8);
      continue;
    }
    ctx.beginPath();
    ctx.arc(ex, ey, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** `touch` devices have buttons, so the keys are not mentioned */
function drawStartScreen(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  touch: boolean,
) {
  // Above the snake, which waits in the middle of the board
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  setGlow(ctx, palette, palette.title);
  ctx.fillStyle = palette.title;
  ctx.font = "bold 46px monospace";
  ctx.fillText("SERPENTINA", W / 2, 170);
  ctx.font = "18px monospace";
  setGlow(ctx, palette, palette.dim);
  ctx.fillStyle = palette.dim;
  const prompt = touch ? "EL BOTÓN" : "ESPACIO";
  ctx.fillText(`PULSA ${prompt} PARA EMPEZAR`, W / 2, 214);
  if (touch) return;
  ctx.font = "14px monospace";
  ctx.fillText("← ↑ ↓ → CAMBIAR DE DIRECCIÓN", W / 2, 400);
}

/** `sheet` is null until the spritesheet has loaded */
function drawScene(
  ctx: CanvasRenderingContext2D,
  sheet: Sheet | null,
  { phase, snake, direction, fruit }: Scene,
  palette: Palette,
  touch: boolean,
) {
  drawBoard(ctx, palette);
  if (sheet && fruit) drawFruit(ctx, sheet, fruit, palette);
  drawSnake(ctx, snake, direction, palette);
  if (phase === "idle") drawStartScreen(ctx, palette, touch);
}

// ── Component ────────────────────────────────────────────────────────────────
export const SerpentinaGame = memo(function SerpentinaGame({
  ref,
  paused,
  skin,
  onStats,
  onPhase,
  onGameOver,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The effect below reads the props through refs, so the loop never restarts
  const onStatsRef = useRef(onStats);
  const onPhaseRef = useRef(onPhase);
  const onGameOverRef = useRef(onGameOver);
  const pausedRef = useRef(paused);
  const skinRef = useRef(skin);
  const controlsRef = useRef<GameControls | null>(null);

  useEffect(() => {
    onStatsRef.current = onStats;
    onPhaseRef.current = onPhase;
    onGameOverRef.current = onGameOver;
    pausedRef.current = paused;
    skinRef.current = skin;
  }, [onStats, onPhase, onGameOver, paused, skin]);

  useImperativeHandle(
    ref,
    () => ({
      start: () => controlsRef.current?.start(),
      restart: () => controlsRef.current?.restart(),
      end: () => controlsRef.current?.end(),
      press: (key, repeat) => controlsRef.current?.press(key, repeat),
      release: (key) => controlsRef.current?.release(key),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Internal resolution scaled by devicePixelRatio, drawing in 800×600
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const touch = window.matchMedia("(pointer: coarse)").matches;

    // ── Assets ──
    // The game cannot start until the spritesheet is there
    let sheetReady = false;
    const sheet = new Image();
    sheet.onload = () => {
      sheetReady = true;
    };
    sheet.onerror = () => console.error(`Failed to load ${SPRITESHEET_SRC}`);
    sheet.src = SPRITESHEET_SRC;

    // ── Game state (lives only inside this effect) ──
    let phase: GamePhase = "idle";
    let snake = initialSnake();
    let direction = START_DIRECTION;
    let turns: Cell[] = [];
    /** False while the snake waits for an arrow after losing a life */
    let moving = false;
    let fruit: Fruit | null = null;
    let eaten = 0;
    let score = 0;
    let lives = START_LIVES;
    let stepAccum = 0;
    let lastStats: PlayStats | null = null;

    const emitStats = () => {
      const level = levelFor(eaten);
      if (
        lastStats &&
        lastStats.score === score &&
        lastStats.lives === lives &&
        lastStats.level === level
      )
        return;
      lastStats = { score, lives, level };
      onStatsRef.current(lastStats);
    };

    const setPhase = (value: GamePhase) => {
      phase = value;
      onPhaseRef.current(value);
    };

    const finishGame = () => {
      setPhase("gameover");
      emitStats();
      onGameOverRef.current(score);
    };

    /** Back to the starting cells, heading right */
    const resetSnake = () => {
      snake = initialSnake();
      direction = START_DIRECTION;
      turns = [];
      stepAccum = 0;
    };

    const startGame = () => {
      if (!sheetReady) return;
      resetSnake();
      moving = true;
      fruit = placeFruit(snake);
      eaten = 0;
      score = 0;
      lives = START_LIVES;
      setPhase("playing");
      emitStats();
    };

    const loseLife = () => {
      lives -= 1;
      if (lives === 0) {
        finishGame();
        return;
      }
      resetSnake();
      moving = false;
      // The same fruit stays, unless the snake reappears on top of it
      const current = fruit;
      if (current && snake.some((part) => sameCell(part, current))) {
        fruit = placeFruit(snake);
      }
    };

    /** Moves the snake one cell */
    const step = () => {
      direction = turns.shift() ?? direction;
      const head = nextHead(snake, direction);
      const eats = fruit !== null && sameCell(head, fruit);
      if (crashes(snake, head, eats)) {
        loseLife();
        return;
      }
      snake = advance(snake, head, eats);
      if (!eats) return;
      score += FRUIT_POINTS;
      eaten += 1;
      fruit = placeFruit(snake);
      // No free cell left: the board is full and the game is won
      if (!fruit) finishGame();
    };

    /** Queues a turn; a 180° one is ignored */
    const turn = (next: Cell) => {
      const last = turns.at(-1) ?? direction;
      if (isOpposite(next, last)) return;
      moving = true;
      if (!sameCell(next, last) && turns.length < MAX_QUEUED_TURNS) {
        turns.push(next);
      }
    };

    // Shared by the keyboard and the `press` control
    const pressKey = (code: string, repeat = false) => {
      if (phase === "gameover" || pausedRef.current) return;
      const arrow = DIRECTIONS[code];
      if (phase === "idle") {
        if (code === "Space" && !repeat) startGame();
      } else if (arrow) {
        turn(arrow);
      }
    };

    controlsRef.current = {
      start: () => {
        if (phase === "idle") startGame();
      },
      restart: startGame,
      end: () => {
        if (phase === "playing") finishGame();
      },
      press: pressKey,
      // Nothing is held: a turn is queued on the press
      release: () => {},
    };

    // ── Draw ──
    /** Built the first time a skin repaints the fruit, then reused */
    let repainted: Sheet | null = null;
    const original: Sheet = { image: sheet, y: SPRITE_Y };
    const sheetFor = ({ fruitColors }: Palette): Sheet | null => {
      if (!sheetReady) return null;
      if (!fruitColors) return original;
      repainted ??= repaintSprites(sheet, fruitColors);
      return repainted ?? original;
    };

    /** Skin and phase of the frame on screen */
    let drawnSkin: GameSkin | null = null;
    let drawnPhase: GamePhase | null = null;
    const draw = () => {
      drawnSkin = skinRef.current;
      drawnPhase = phase;
      const palette = PALETTES[drawnSkin];
      drawScene(
        ctx,
        sheetFor(palette),
        { phase, snake, direction, fruit },
        palette,
        touch,
      );
    };

    // ── Input ──
    const onKeyDown = (e: KeyboardEvent) => {
      if (!DIRECTIONS[e.code] && e.code !== "Space") return;
      if (isTextField(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase === "gameover") return;
      e.preventDefault();
      // While paused the keys are ignored (the page still must not scroll)
      pressKey(e.code, e.repeat);
    };
    window.addEventListener("keydown", onKeyDown);

    // ── Loop ──
    onPhaseRef.current("idle");
    emitStats();

    let lastTime: number | null = null;
    let rafId = 0;
    const loop = (ts: number) => {
      if (pausedRef.current) {
        // Keep the last frame on screen, redrawn only if the skin changes.
        // Without a previous timestamp the first dt after resuming is 0, so the
        // snake does not jump.
        if (drawnSkin !== skinRef.current) draw();
        lastTime = null;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
      lastTime = ts;

      if (phase === "playing" && moving) {
        stepAccum += dt;
        const interval = stepInterval(levelFor(eaten));
        if (stepAccum >= interval) {
          // Keeping the remainder holds the speed whatever the frame rate
          stepAccum -= interval;
          step();
          emitStats();
        }
      }
      // After game over the scene is still: once its last frame is on screen,
      // it is redrawn only if the skin changes
      const still = phase === "gameover" && drawnPhase === "gameover";
      if (!still || drawnSkin !== skinRef.current) draw();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      sheet.onload = null;
      sheet.onerror = null;
      controlsRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full bg-black object-contain"
      aria-label="SERPENTINA"
    />
  );
});
