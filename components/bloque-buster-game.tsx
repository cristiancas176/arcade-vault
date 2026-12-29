"use client";

// Port of references/started-games/04-arkanoid/ (game.js, levels.js and
// assets/spritesheet.js). The spritesheet is by Petraheim. Nothing here is
// global state: the helpers receive the objects they read or change.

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

const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
/** px/s with the keyboard */
const PADDLE_SPEED = 400;
/** How far below its top the paddle still catches the ball */
const PADDLE_TOLERANCE = 8;

const BALL_SIZE = 16;
/** px/s, before the multiplier of the level */
const BALL_VX = 200;
const BALL_VY = -300;

const BLOCK_COLS = 10;
const BLOCK_ROWS = 6;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_X = (W - BLOCK_COLS * BLOCK_W) / 2;
const BLOCKS_Y = 80;
const BLOCK_POINTS = 10;

const START_LIVES = 3;
/** Longest step of the loop, in seconds */
const MAX_DT = 0.05;

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space"]);

const ASSETS = "/games/bloque-buster";
const SPRITESHEET_SRC = `${ASSETS}/spritesheet-breakout.png`;
const BOUNCE_SOUND_SRC = `${ASSETS}/ball-bounce.mp3`;
const BREAK_SOUND_SRC = `${ASSETS}/break-sound.mp3`;

type BlockColor =
  "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";

/** Top left corner; the size is BLOCK_W × BLOCK_H */
type Block = { x: number; y: number; color: BlockColor };
type Explosion = Block & { elapsed: number };
type Ball = { x: number; y: number; vx: number; vy: number };

type Scene = {
  phase: GamePhase;
  /** Only the ones still standing */
  blocks: Block[];
  explosions: Explosion[];
  paddleX: number;
  ball: Ball;
  score: number;
  lives: number;
  level: number;
};

// ── Skins ────────────────────────────────────────────────────────────────────
// Visual only: every shape fits the rectangle of the sprite it replaces
type Shapes = {
  blocks: Record<BlockColor, string>;
  paddle: string;
  paddleEnd: string;
  ball: string;
  ballGlow: string;
};

type Palette = {
  background: string;
  hud: string;
  title: string;
  dim: string;
  /** Blur of the glow in logical pixels; 0 draws flat */
  glow: number;
  /** null draws the spritesheet */
  shapes: Shapes | null;
};

const PALETTES: Record<GameSkin, Palette> = {
  clasico: {
    background: "#000",
    hud: "#fff",
    title: "#fff",
    dim: "rgba(255,255,255,0.65)",
    glow: 0,
    shapes: null,
  },
  neon: {
    background: "#07001a",
    hud: "#d9fbff",
    title: "#00f5ff",
    dim: "#b9b4ff",
    glow: 12,
    shapes: {
      blocks: {
        gray: "#c8d6ff",
        red: "#ff3b30",
        yellow: "#f5ff00",
        cyan: "#00f5ff",
        magenta: "#b14dff",
        hotpink: "#ff2bd6",
        green: "#39ff14",
      },
      paddle: "#00f5ff",
      paddleEnd: "#ff2bd6",
      ball: "#fff",
      ballGlow: "#f5ff00",
    },
  },
  // Flat colours inspired by the PICO-8 palette
  retro: {
    background: "#1d2b53",
    hud: "#fff1e8",
    title: "#ffec27",
    dim: "#c2c3c7",
    glow: 0,
    shapes: {
      blocks: {
        gray: "#c2c3c7",
        red: "#ff004d",
        yellow: "#ffec27",
        cyan: "#29adff",
        magenta: "#83769c",
        hotpink: "#ff77a8",
        green: "#00e436",
      },
      paddle: "#ffa300",
      paddleEnd: "#ab5236",
      ball: "#fff1e8",
      ballGlow: "#fff1e8",
    },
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

// ── Levels ───────────────────────────────────────────────────────────────────
type Level = {
  /** Multiplier of the ball speed */
  speed: number;
  /** Color of the block in that cell; null leaves it empty */
  cell: (col: number, row: number) => BlockColor | null;
};

// prettier-ignore
const ROW_COLORS_1: BlockColor[] = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
// prettier-ignore
const ROW_COLORS_2: BlockColor[] = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
// prettier-ignore
const ROW_COLORS_4: BlockColor[] = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];

/** First and last column of each row of the pyramid */
const PYRAMID = [
  [4, 5],
  [3, 6],
  [2, 7],
  [1, 8],
  [0, 9],
  [0, 9],
];

/** Empty columns of each row */
const GAPS = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];

const LEVELS: Level[] = [
  // Full
  { speed: 1.0, cell: (_col, row) => ROW_COLORS_1[row] },
  // Pyramid
  {
    speed: 1.1,
    cell: (col, row) =>
      col >= PYRAMID[row][0] && col <= PYRAMID[row][1]
        ? ROW_COLORS_2[row]
        : null,
  },
  // Checkerboard
  {
    speed: 1.21,
    cell: (col, row) => {
      if ((col + row) % 2 !== 0) return null;
      return row < 3 ? "yellow" : "magenta";
    },
  },
  // Gaps
  {
    speed: 1.33,
    cell: (col, row) => (GAPS[row].includes(col) ? null : ROW_COLORS_4[row]),
  },
  // Frame and cross
  {
    speed: 1.46,
    cell: (col, row) => {
      if (col === 0 || col === 9 || row === 0 || row === 5) return "cyan";
      return col === 4 || row === 2 ? "hotpink" : null;
    },
  },
];

/** Blocks of a level; `level` starts at 1 */
function createBlocks(level: number): Block[] {
  const { cell } = LEVELS[level - 1];
  const blocks: Block[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      const color = cell(col, row);
      if (!color) continue;
      blocks.push({
        x: BLOCKS_X + col * BLOCK_W,
        y: BLOCKS_Y + row * BLOCK_H,
        color,
      });
    }
  }
  return blocks;
}

// ── Sprites ──────────────────────────────────────────────────────────────────
/** Source rectangle in the spritesheet: x, y, width, height */
type Sprite = readonly [number, number, number, number];

const PADDLE_SPRITE: Sprite = [32, 112, 162, 14];
const BALL_SPRITE: Sprite = [32, 32, 16, 16];

/** Row of each block color in the spritesheet */
const BLOCK_SPRITE_Y: Record<BlockColor, number> = {
  gray: 288,
  red: 176,
  yellow: 240,
  cyan: 192,
  magenta: 224,
  hotpink: 256,
  green: 208,
};

const blockSprite = (color: BlockColor): Sprite => [
  32,
  BLOCK_SPRITE_Y[color],
  32,
  16,
];

/** Built once: the blocks are drawn on every frame */
const BLOCK_SPRITES: Record<BlockColor, Sprite> = {
  gray: blockSprite("gray"),
  red: blockSprite("red"),
  yellow: blockSprite("yellow"),
  cyan: blockSprite("cyan"),
  magenta: blockSprite("magenta"),
  hotpink: blockSprite("hotpink"),
  green: blockSprite("green"),
};

const EXPLOSION_FRAMES = 4;
/** ms */
const EXPLOSION_DURATION = 150;

/** Offsets of the squares of a retro explosion from the centre of the block */
const SPARK_DX = [-20, 0, 20] as const;
const SPARK_DY = [-6, 6] as const;

/** Gray blocks have no frames of their own: they use the red ones */
function explosionSprite({ color, elapsed }: Explosion): Sprite {
  const frame = Math.min(
    Math.floor((elapsed / EXPLOSION_DURATION) * EXPLOSION_FRAMES),
    EXPLOSION_FRAMES - 1,
  );
  const y = BLOCK_SPRITE_Y[color === "gray" ? "red" : color];
  return [256 + frame * 32, y, 32, 16];
}

// ── Ball, paddle and collisions ──────────────────────────────────────────────
const clampPaddleX = (x: number) => Math.max(0, Math.min(W - PADDLE_W, x));

/** A still ball on the middle of the paddle, waiting to be served */
const restingBall = (paddleX: number): Ball => ({
  x: paddleX + (PADDLE_W - BALL_SIZE) / 2,
  y: PADDLE_Y - BALL_SIZE,
  vx: 0,
  vy: 0,
});

/** Gives the ball the speed of the level */
function serveBall(ball: Ball, level: number) {
  const { speed } = LEVELS[level - 1];
  ball.vx = BALL_VX * speed;
  ball.vy = BALL_VY * speed;
}

/** Bounces on the side walls and the ceiling. True when it did */
function bounceOnWalls(ball: Ball) {
  let bounced = false;
  if (ball.x <= 0) {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
    bounced = true;
  }
  if (ball.x + BALL_SIZE >= W) {
    ball.x = W - BALL_SIZE;
    ball.vx = -Math.abs(ball.vx);
    bounced = true;
  }
  if (ball.y <= 0) {
    ball.y = 0;
    ball.vy = Math.abs(ball.vy);
    bounced = true;
  }
  return bounced;
}

/** Bounces on the paddle, only on the way down. True when it did */
function bounceOnPaddle(ball: Ball, paddleX: number) {
  const bottom = ball.y + BALL_SIZE;
  const hit =
    ball.vy > 0 &&
    ball.x + BALL_SIZE > paddleX &&
    ball.x < paddleX + PADDLE_W &&
    bottom >= PADDLE_Y &&
    bottom <= PADDLE_Y + PADDLE_H + PADDLE_TOLERANCE;
  if (hit) {
    ball.y = PADDLE_Y - BALL_SIZE;
    ball.vy = -Math.abs(ball.vy);
  }
  return hit;
}

/** First block the ball overlaps, or -1. Only one is broken per frame */
const hitBlockIndex = (blocks: Block[], ball: Ball) =>
  blocks.findIndex(
    (block) =>
      ball.x < block.x + BLOCK_W &&
      ball.x + BALL_SIZE > block.x &&
      ball.y < block.y + BLOCK_H &&
      ball.y + BALL_SIZE > block.y,
  );

// ── Drawing ──────────────────────────────────────────────────────────────────
function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  [sx, sy, sw, sh]: Sprite,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.drawImage(sheet, sx, sy, sw, sh, x, y, w, h);
}

/** Room around a neon block for its glow, in logical pixels */
const GLOW_PAD = 16;

/** Neon blocks are drawn once per color: 60 shadows a frame are too many */
function createGlowBlock(palette: Palette, color: string) {
  const dpr = window.devicePixelRatio || 1;
  const tile = document.createElement("canvas");
  tile.width = (BLOCK_W + 2 * GLOW_PAD) * dpr;
  tile.height = (BLOCK_H + 2 * GLOW_PAD) * dpr;
  const ctx = tile.getContext("2d");
  if (!ctx) return tile;
  ctx.scale(dpr, dpr);
  ctx.translate(GLOW_PAD, GLOW_PAD);
  setGlow(ctx, palette, color);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.3;
  ctx.fillRect(3, 3, BLOCK_W - 6, BLOCK_H - 6);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(3, 3, BLOCK_W - 6, BLOCK_H - 6);
  return tile;
}

/** What the drawing functions need besides the scene */
type Painter = {
  ctx: CanvasRenderingContext2D;
  sheet: HTMLImageElement;
  palette: Palette;
  /** Neon blocks already drawn, by color */
  tiles: Map<string, HTMLCanvasElement>;
  /** Touch devices have buttons, so the start screen mentions no keys */
  touch: boolean;
};

function drawBlock(
  { ctx, sheet, palette, tiles }: Painter,
  { x, y, color }: Block,
) {
  const { shapes } = palette;
  if (!shapes) {
    drawSprite(ctx, sheet, BLOCK_SPRITES[color], x, y, BLOCK_W, BLOCK_H);
    return;
  }
  const fill = shapes.blocks[color];
  if (palette.glow) {
    let tile = tiles.get(fill);
    if (!tile) {
      tile = createGlowBlock(palette, fill);
      tiles.set(fill, tile);
    }
    ctx.drawImage(
      tile,
      x - GLOW_PAD,
      y - GLOW_PAD,
      BLOCK_W + 2 * GLOW_PAD,
      BLOCK_H + 2 * GLOW_PAD,
    );
    return;
  }
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, BLOCK_W - 2, BLOCK_H - 2);
  // Pixel highlight
  ctx.fillStyle = "#fff1e8";
  ctx.fillRect(x + 5, y + 5, 8, 4);
}

function drawExplosion(painter: Painter, explosion: Explosion) {
  const { ctx, sheet, palette } = painter;
  const { x, y, color, elapsed } = explosion;
  const { shapes } = palette;
  if (!shapes) {
    const sprite = explosionSprite(explosion);
    drawSprite(ctx, sheet, sprite, x, y, BLOCK_W, BLOCK_H);
    return;
  }
  // Same four frames as the sprite animation
  const frame = Math.min(
    Math.floor((elapsed / EXPLOSION_DURATION) * EXPLOSION_FRAMES),
    EXPLOSION_FRAMES - 1,
  );
  const fill = shapes.blocks[color];
  if (palette.glow) {
    const grow = frame * 4;
    ctx.save();
    setGlow(ctx, palette, fill);
    ctx.globalAlpha = 1 - frame * 0.22;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 3;
    ctx.strokeRect(
      x + 3 - grow,
      y + 3 - grow,
      BLOCK_W - 6 + 2 * grow,
      BLOCK_H - 6 + 2 * grow,
    );
    ctx.restore();
    return;
  }
  // Six squares that shrink as they fly apart
  const size = 12 - frame * 3;
  const spread = 1 + frame * 0.3;
  ctx.fillStyle = fill;
  for (const dx of SPARK_DX) {
    for (const dy of SPARK_DY) {
      ctx.fillRect(
        x + BLOCK_W / 2 + dx * spread - size / 2,
        y + BLOCK_H / 2 + dy * spread - size / 2,
        size,
        size,
      );
    }
  }
}

function drawPaddle({ ctx, sheet, palette }: Painter, x: number) {
  const { shapes } = palette;
  if (!shapes) {
    drawSprite(ctx, sheet, PADDLE_SPRITE, x, PADDLE_Y, PADDLE_W, PADDLE_H);
    return;
  }
  const END_W = 12;
  setGlow(ctx, palette, shapes.paddle);
  ctx.fillStyle = shapes.paddle;
  ctx.fillRect(x + END_W, PADDLE_Y, PADDLE_W - 2 * END_W, PADDLE_H);
  setGlow(ctx, palette, shapes.paddleEnd);
  ctx.fillStyle = shapes.paddleEnd;
  ctx.fillRect(x, PADDLE_Y, END_W, PADDLE_H);
  ctx.fillRect(x + PADDLE_W - END_W, PADDLE_Y, END_W, PADDLE_H);
  ctx.shadowBlur = 0;
}

/** The ball in play and each life of the HUD */
function drawBall({ ctx, sheet, palette }: Painter, x: number, y: number) {
  const { shapes } = palette;
  if (!shapes) {
    drawSprite(ctx, sheet, BALL_SPRITE, x, y, BALL_SIZE, BALL_SIZE);
    return;
  }
  setGlow(ctx, palette, shapes.ballGlow);
  ctx.fillStyle = shapes.ball;
  if (palette.glow) {
    ctx.beginPath();
    ctx.arc(x + BALL_SIZE / 2, y + BALL_SIZE / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A circle made of pixels
    ctx.fillRect(x + 4, y, 8, 16);
    ctx.fillRect(x + 2, y + 2, 12, 12);
    ctx.fillRect(x, y + 4, 16, 8);
  }
  ctx.shadowBlur = 0;
}

/** Score on the left, level in the middle, one ball per life on the right */
function drawHud(painter: Painter, { score, lives, level }: Scene) {
  const { ctx, palette } = painter;
  setGlow(ctx, palette, palette.hud);
  ctx.fillStyle = palette.hud;
  ctx.font = "bold 18px monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`Score: ${score}`, 10, 10);
  ctx.textAlign = "center";
  ctx.fillText(`Nivel: ${level}`, W / 2, 10);
  for (let i = 0; i < lives; i++) {
    const x = W - 10 - (lives - i) * (BALL_SIZE + 4);
    drawBall(painter, x, 10);
  }
  ctx.shadowBlur = 0;
}

function drawStartScreen({ ctx, palette, touch }: Painter) {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  setGlow(ctx, palette, palette.title);
  ctx.fillStyle = palette.title;
  ctx.font = "bold 46px monospace";
  ctx.fillText("BLOQUE BUSTER", W / 2, H / 2 + 42);
  ctx.font = "18px monospace";
  setGlow(ctx, palette, palette.dim);
  ctx.fillStyle = palette.dim;
  const prompt = touch ? "EL BOTÓN" : "ESPACIO";
  ctx.fillText(`PULSA ${prompt} PARA EMPEZAR`, W / 2, H / 2 + 82);
  if (!touch) {
    ctx.font = "14px monospace";
    ctx.fillText(
      "← → / RATÓN MOVER · ESPACIO / CLIC SACAR",
      W / 2,
      H / 2 + 112,
    );
  }
  ctx.shadowBlur = 0;
}

/** `painter.sheet` must already be loaded */
function drawScene(painter: Painter, scene: Scene) {
  const { ctx, palette } = painter;
  const { phase, blocks, explosions, paddleX, ball } = scene;
  ctx.shadowBlur = 0;
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, W, H);

  for (const block of blocks) drawBlock(painter, block);
  for (const explosion of explosions) drawExplosion(painter, explosion);
  drawPaddle(painter, paddleX);
  drawBall(painter, ball.x, ball.y);

  if (phase === "playing") drawHud(painter, scene);
  if (phase === "idle") drawStartScreen(painter);
}

// ── Component ────────────────────────────────────────────────────────────────
export const BloqueBusterGame = memo(function BloqueBusterGame({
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

    const bounceSound = new Audio(BOUNCE_SOUND_SRC);
    const breakSound = new Audio(BREAK_SOUND_SRC);
    const playing = new Set<HTMLAudioElement>();

    /** A copy each time, so that sounds can overlap */
    const playSound = (sound: HTMLAudioElement) => {
      const copy = sound.cloneNode() as HTMLAudioElement;
      playing.add(copy);
      copy.onended = () => playing.delete(copy);
      // The browser may refuse to play it: the game goes on without sound
      copy.play().catch(() => playing.delete(copy));
    };

    // ── Game state (lives only inside this effect) ──
    let phase: GamePhase = "idle";
    let score = 0;
    let lives = START_LIVES;
    let level = 1;
    let blocks = createBlocks(level);
    let explosions: Explosion[] = [];
    let paddleX = (W - PADDLE_W) / 2;
    let ball = restingBall(paddleX);
    /** False while the ball waits on the paddle */
    let served = false;
    const keys: Record<string, boolean> = {};
    let lastStats: PlayStats | null = null;
    /** True once the final still frame of a finished game is on screen */
    let settled = false;

    const emitStats = () => {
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
      settled = false;
      onPhaseRef.current(value);
    };

    const finishGame = () => {
      setPhase("gameover");
      emitStats();
      onGameOverRef.current(score);
    };

    /** Puts the ball back on the paddle */
    const waitForServe = () => {
      served = false;
      ball = restingBall(paddleX);
    };

    const serve = () => {
      if (served) return;
      served = true;
      serveBall(ball, level);
    };

    const loadLevel = (value: number) => {
      level = value;
      blocks = createBlocks(level);
      explosions = [];
      waitForServe();
    };

    const startGame = () => {
      if (!sheetReady) return;
      score = 0;
      lives = START_LIVES;
      paddleX = (W - PADDLE_W) / 2;
      loadLevel(1);
      setPhase("playing");
      emitStats();
    };

    // ── Input ──
    // Shared by the keyboard and the `press`/`release` controls
    const pressKey = (code: string, repeat = false) => {
      if (phase === "gameover" || pausedRef.current) return;
      if (code !== "Space") {
        keys[code] = true;
        return;
      }
      // Holding the Space that started the game must not serve the ball
      if (repeat) return;
      if (phase === "idle") startGame();
      else serve();
    };
    const releaseKey = (code: string) => {
      keys[code] = false;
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
      release: releaseKey,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code) || isTextField(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (phase === "gameover") return;
      e.preventDefault();
      // While paused the keys are ignored (the page still must not scroll)
      pressKey(e.code, e.repeat);
    };
    const onKeyUp = (e: KeyboardEvent) => releaseKey(e.code);

    const onMouseMove = (e: MouseEvent) => {
      if (phase !== "playing" || pausedRef.current) return;
      // The 800×600 image is centred in the element without stretching
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / W, rect.height / H);
      const left = rect.left + (rect.width - W * scale) / 2;
      const x = (e.clientX - left) / scale;
      paddleX = clampPaddleX(x - PADDLE_W / 2);
    };
    const onClick = () => {
      if (phase === "playing" && !pausedRef.current) serve();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("click", onClick);

    // ── Loop ──
    const breakBlock = (index: number) => {
      const [block] = blocks.splice(index, 1);
      explosions.push({ ...block, elapsed: 0 });
      score += BLOCK_POINTS;
      ball.vy = -ball.vy;
      playSound(breakSound);
      if (blocks.length) return;
      if (level < LEVELS.length) loadLevel(level + 1);
      else finishGame();
    };

    const loseBall = () => {
      lives -= 1;
      if (lives === 0) finishGame();
      else waitForServe();
    };

    /** `dt` in seconds */
    const update = (dt: number) => {
      const direction = Number(!!keys.ArrowRight) - Number(!!keys.ArrowLeft);
      paddleX = clampPaddleX(paddleX + direction * PADDLE_SPEED * dt);

      if (!served) {
        ball = restingBall(paddleX);
        return;
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      const onWall = bounceOnWalls(ball);
      const onPaddle = bounceOnPaddle(ball, paddleX);
      if (onWall || onPaddle) playSound(bounceSound);

      const index = hitBlockIndex(blocks, ball);
      if (index !== -1) breakBlock(index);
      // Not served any more when that block was the last one of its level
      if (served && phase === "playing" && ball.y > H) loseBall();
    };

    // ── Draw ──
    const tiles = new Map<string, HTMLCanvasElement>();
    /** Skin of the frame on screen */
    let drawnSkin: GameSkin | null = null;
    const draw = () => {
      if (!sheetReady) return;
      drawnSkin = skinRef.current;
      drawScene(
        { ctx, sheet, palette: PALETTES[drawnSkin], tiles, touch },
        { phase, blocks, explosions, paddleX, ball, score, lives, level },
      );
    };

    onPhaseRef.current("idle");
    emitStats();

    let lastTime: number | null = null;
    let rafId = 0;
    const loop = (ts: number) => {
      if (pausedRef.current) {
        // Keep the last frame on screen, redrawn only if the skin changes.
        // Without a previous timestamp the first dt after resuming is 0, so the
        // ball does not jump.
        if (drawnSkin !== skinRef.current) draw();
        lastTime = null;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt =
        lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
      lastTime = ts;

      // They also finish after the game is over
      for (const explosion of explosions) explosion.elapsed += dt * 1000;
      explosions = explosions.filter((e) => e.elapsed < EXPLOSION_DURATION);

      if (phase === "playing") {
        update(dt);
        emitStats();
      }
      // A finished game with no explosions left never changes: one last frame,
      // and another only if the skin does
      const still = phase === "gameover" && explosions.length === 0;
      if (!still || !settled || drawnSkin !== skinRef.current) draw();
      settled = still;
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("click", onClick);
      sheet.onload = null;
      sheet.onerror = null;
      for (const sound of playing) sound.pause();
      playing.clear();
      controlsRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full bg-black object-contain"
      aria-label="BLOQUE BUSTER"
    />
  );
});
