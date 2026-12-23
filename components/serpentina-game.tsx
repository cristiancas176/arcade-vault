"use client";

// Snake on a 20×15 board. The fruit sprites come from Google Snake, through
// The Spriters Resource. Nothing here is global state: the helpers receive the
// snake or scene they need and return new values.

import { useEffect, useImperativeHandle, useRef } from "react";

import type {
  GameControls,
  GamePhase,
  GameProps,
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

function drawBoard(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#12121c";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "#1f1f2e";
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
  sheet: HTMLImageElement,
  { x, y, sprite: [sx, sw] }: Fruit,
) {
  const scale = CELL / Math.max(sw, SPRITE_H);
  const w = sw * scale;
  const h = SPRITE_H * scale;
  const dx = x * CELL + (CELL - w) / 2;
  const dy = y * CELL + (CELL - h) / 2;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, sx, SPRITE_Y, sw, SPRITE_H, dx, dy, w, h);
}

function drawSnake(
  ctx: CanvasRenderingContext2D,
  snake: Cell[],
  direction: Cell,
) {
  // From the tail, so that the head ends on top
  for (let i = snake.length - 1; i >= 0; i--) {
    const { x, y } = snake[i];
    ctx.fillStyle = i === 0 ? "#b9f27c" : "#4caf50";
    ctx.beginPath();
    ctx.roundRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4, 8);
    ctx.fill();
  }

  // Two eyes, towards where the head looks
  const cx = snake[0].x * CELL + CELL / 2;
  const cy = snake[0].y * CELL + CELL / 2;
  ctx.fillStyle = "#12121c";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(
      cx + direction.x * 8 - direction.y * 8 * side,
      cy + direction.y * 8 + direction.x * 8 * side,
      4,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

function drawStartScreen(ctx: CanvasRenderingContext2D) {
  // Above the snake, which waits in the middle of the board
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 46px monospace";
  ctx.fillText("SERPENTINA", W / 2, 170);
  ctx.font = "18px monospace";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText("PULSA ESPACIO PARA EMPEZAR", W / 2, 214);
  ctx.font = "14px monospace";
  ctx.fillText("← ↑ ↓ → CAMBIAR DE DIRECCIÓN", W / 2, 400);
}

/** `sheet` is null until the spritesheet has loaded */
function drawScene(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | null,
  { phase, snake, direction, fruit }: Scene,
) {
  drawBoard(ctx);
  if (sheet && fruit) drawFruit(ctx, sheet, fruit);
  drawSnake(ctx, snake, direction);
  if (phase === "idle") drawStartScreen(ctx);
}

// ── Component ────────────────────────────────────────────────────────────────
export function SerpentinaGame({
  ref,
  paused,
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
  const controlsRef = useRef<GameControls | null>(null);

  useEffect(() => {
    onStatsRef.current = onStats;
    onPhaseRef.current = onPhase;
    onGameOverRef.current = onGameOver;
    pausedRef.current = paused;
  }, [onStats, onPhase, onGameOver, paused]);

  useImperativeHandle(
    ref,
    () => ({
      start: () => controlsRef.current?.start(),
      restart: () => controlsRef.current?.restart(),
      end: () => controlsRef.current?.end(),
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

    controlsRef.current = {
      start: () => {
        if (phase === "idle") startGame();
      },
      restart: startGame,
      end: () => {
        if (phase === "playing") finishGame();
      },
    };

    // ── Input ──
    const onKeyDown = (e: KeyboardEvent) => {
      const arrow = DIRECTIONS[e.code];
      if ((!arrow && e.code !== "Space") || isTextField(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase === "gameover") return;
      e.preventDefault();
      // While paused the keys are ignored (the page still must not scroll)
      if (pausedRef.current) return;

      if (phase === "idle") {
        if (e.code === "Space" && !e.repeat) startGame();
      } else if (arrow) {
        turn(arrow);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    // ── Loop ──
    onPhaseRef.current("idle");
    emitStats();

    let lastTime: number | null = null;
    let rafId = 0;
    const loop = (ts: number) => {
      if (pausedRef.current) {
        // Keep the last frame on screen. Without a previous timestamp the first
        // dt after resuming is 0, so the snake does not jump.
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
      drawScene(ctx, sheetReady ? sheet : null, {
        phase,
        snake,
        direction,
        fruit,
      });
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
}
