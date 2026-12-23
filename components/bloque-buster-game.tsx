"use client";

// Port of references/started-games/04-arkanoid/ (game.js, levels.js and
// assets/spritesheet.js). The spritesheet is by Petraheim. Nothing here is
// global state: the helpers receive the objects they read or change.

import type { GamePhase } from "@/components/game-contract";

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

const EXPLOSION_FRAMES = 4;
/** ms */
const EXPLOSION_DURATION = 150;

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

/** Score on the left, level in the middle, one ball per life on the right */
function drawHud(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  { score, lives, level }: Scene,
) {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px monospace";
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillText(`Score: ${score}`, 10, 10);
  ctx.textAlign = "center";
  ctx.fillText(`Nivel: ${level}`, W / 2, 10);
  for (let i = 0; i < lives; i++) {
    const x = W - 10 - (lives - i) * (BALL_SIZE + 4);
    drawSprite(ctx, sheet, BALL_SPRITE, x, 10, BALL_SIZE, BALL_SIZE);
  }
}

function drawStartScreen(ctx: CanvasRenderingContext2D) {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 46px monospace";
  ctx.fillText("BLOQUE BUSTER", W / 2, H / 2 + 42);
  ctx.font = "18px monospace";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText("PULSA ESPACIO PARA EMPEZAR", W / 2, H / 2 + 82);
  ctx.font = "14px monospace";
  ctx.fillText("← → / RATÓN MOVER · ESPACIO / CLIC SACAR", W / 2, H / 2 + 112);
}

/** `sheet` must already be loaded */
function drawScene(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  scene: Scene,
) {
  const { phase, blocks, explosions, paddleX, ball } = scene;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  for (const { x, y, color } of blocks) {
    drawSprite(ctx, sheet, blockSprite(color), x, y, BLOCK_W, BLOCK_H);
  }
  for (const explosion of explosions) {
    const { x, y } = explosion;
    const sprite = explosionSprite(explosion);
    drawSprite(ctx, sheet, sprite, x, y, BLOCK_W, BLOCK_H);
  }
  drawSprite(ctx, sheet, PADDLE_SPRITE, paddleX, PADDLE_Y, PADDLE_W, PADDLE_H);
  drawSprite(ctx, sheet, BALL_SPRITE, ball.x, ball.y, BALL_SIZE, BALL_SIZE);

  if (phase === "playing") drawHud(ctx, sheet, scene);
  if (phase === "idle") drawStartScreen(ctx);
}
