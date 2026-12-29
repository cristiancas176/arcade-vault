"use client";

import { memo, useEffect, useImperativeHandle, useRef } from "react";
// Port of references/started-games/03-tetris/game.js. Nothing here is global
// state: the helpers receive the board or piece they need and return new values.

import type {
  GameControls,
  GamePhase,
  GameProps,
  PlayStats,
} from "@/components/game-contract";

// ── Constants ────────────────────────────────────────────────────────────────
const W = 800;
const H = 600;

const COLS = 10;
const ROWS = 20;
const CELL = 28;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;
const BOARD_X = (W - BOARD_W) / 2;
const BOARD_Y = (H - BOARD_H) / 2;

const PANEL_X = BOARD_X + BOARD_W + 40;
const PREVIEW = 4 * CELL;

/** Indexed by the value of a cell; 0 is empty */
const COLORS = [
  "",
  "#4dd0e1", // I
  "#ffd54f", // O
  "#ba68c8", // T
  "#81c784", // S
  "#e57373", // Z
  "#90caf9", // J
  "#ffb74d", // L
  "#9e9e9e", // N (tuerca)
];

// prettier-ignore
const PIECES: Shape[] = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  [[8, 8, 8], [8, 0, 8], [8, 8, 8]], // N (tuerca)
];

const LINE_SCORES = [0, 100, 300, 500, 800];
/** Horizontal offsets tried, in order, when a rotation does not fit */
const KICKS = [0, -1, 1, -2, 2];
const GHOST_ALPHA = 0.2;

const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyX",
  "Space",
]);

type Shape = number[][];
type Board = number[][];
type Piece = { shape: Shape; x: number; y: number };

type Scene = {
  phase: GamePhase;
  board: Board;
  /** Falling piece; null when there is none to draw */
  piece: Piece | null;
  next: Piece | null;
  score: number;
  lines: number;
  level: number;
};

function isTextField(target: EventTarget | null) {
  return (
    target instanceof HTMLElement && target.matches("input, textarea, select")
  );
}

// ── Board and pieces ─────────────────────────────────────────────────────────
const emptyRow = () => new Array<number>(COLS).fill(0);

const createBoard = (): Board => Array.from({ length: ROWS }, emptyRow);

function randomPiece(): Piece {
  const shape = PIECES[Math.floor(Math.random() * PIECES.length)];
  return {
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}

/** True when the shape at (x, y) leaves the board or overlaps a fixed cell */
function collides(board: Board, shape: Shape, x: number, y: number) {
  return shape.some((row, r) =>
    row.some((value, c) => {
      if (!value) return false;
      const nx = x + c;
      const ny = y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      return ny >= 0 && board[ny][nx] !== 0;
    }),
  );
}

/** Clockwise */
const rotateShape = (shape: Shape): Shape =>
  shape[0].map((_, c) => shape.map((row) => row[c]).reverse());

/** The same piece rotated, or unchanged when no kick makes it fit */
function rotatePiece(board: Board, piece: Piece): Piece {
  const shape = rotateShape(piece.shape);
  const kick = KICKS.find((k) => !collides(board, shape, piece.x + k, piece.y));
  return kick === undefined ? piece : { shape, x: piece.x + kick, y: piece.y };
}

/** Board with the piece fixed on it */
function mergePiece(board: Board, piece: Piece): Board {
  const result = board.map((row) => [...row]);
  piece.shape.forEach((row, r) =>
    row.forEach((value, c) => {
      if (value) result[piece.y + r][piece.x + c] = value;
    }),
  );
  return result;
}

/** Removes the full rows and adds as many empty ones on top */
function clearLines(board: Board) {
  const kept = board.filter((row) => row.some((value) => value === 0));
  const cleared = ROWS - kept.length;
  return {
    board: [...Array.from({ length: cleared }, emptyRow), ...kept],
    cleared,
  };
}

/** Row where the piece would land */
function ghostRow(board: Board, piece: Piece) {
  let y = piece.y;
  while (!collides(board, piece.shape, piece.x, y + 1)) y++;
  return y;
}

/** `level` is the one before the lines were cleared */
const linePoints = (cleared: number, level: number) =>
  LINE_SCORES[cleared] * level;

const levelFor = (lines: number) => Math.floor(lines / 10) + 1;

/** Milliseconds between automatic drops */
const dropInterval = (level: number) => Math.max(100, 1000 - (level - 1) * 90);

// ── Drawing ──────────────────────────────────────────────────────────────────
/** Draws a shape, or the whole board, with its top left corner at (x, y) */
function drawCells(
  ctx: CanvasRenderingContext2D,
  cells: number[][],
  x: number,
  y: number,
  alpha = 1,
) {
  ctx.globalAlpha = alpha;
  cells.forEach((row, r) =>
    row.forEach((value, c) => {
      if (!value) return;
      const px = x + c * CELL + 1;
      const py = y + r * CELL + 1;
      ctx.fillStyle = COLORS[value];
      ctx.fillRect(px, py, CELL - 2, CELL - 2);
      // Highlight
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(px, py, CELL - 2, 4);
    }),
  );
  ctx.globalAlpha = 1;
}

function drawGrid(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = "#22222e";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let c = 1; c < COLS; c++) {
    ctx.moveTo(BOARD_X + c * CELL, BOARD_Y);
    ctx.lineTo(BOARD_X + c * CELL, BOARD_Y + BOARD_H);
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.moveTo(BOARD_X, BOARD_Y + r * CELL);
    ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * CELL);
  }
  ctx.stroke();

  ctx.strokeStyle = "#2a2a3a";
  ctx.lineWidth = 1;
  ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
}

function drawPanel(
  ctx: CanvasRenderingContext2D,
  { next, score, lines, level }: Scene,
) {
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  const label = (text: string, y: number) => {
    ctx.fillStyle = "#8888a8";
    ctx.font = "bold 13px monospace";
    ctx.fillText(text, PANEL_X, y);
  };

  label("SIGUIENTE", 34);
  ctx.strokeStyle = "#2a2a3a";
  ctx.lineWidth = 1;
  ctx.strokeRect(PANEL_X, 46, PREVIEW, PREVIEW);
  if (next) {
    // Centred by whole cells inside the 4×4 box
    const offX = Math.floor((4 - next.shape[0].length) / 2) * CELL;
    const offY = Math.floor((4 - next.shape.length) / 2) * CELL;
    drawCells(ctx, next.shape, PANEL_X + offX, 46 + offY);
  }

  const figures: [string, number][] = [
    ["PUNTUACIÓN", score],
    ["LÍNEAS", lines],
    ["NIVEL", level],
  ];
  figures.forEach(([name, value], i) => {
    const y = 200 + i * 72;
    label(name, y);
    ctx.fillStyle = "#7aa2f7";
    ctx.font = "bold 26px monospace";
    ctx.fillText(String(value), PANEL_X, y + 30);
  });
}

/** `touch` devices have buttons, so the keys are not mentioned */
function drawStartScreen(ctx: CanvasRenderingContext2D, touch: boolean) {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 46px monospace";
  ctx.fillText("CAÍDA", W / 2, H / 2 - 30);
  ctx.font = "16px monospace";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  const prompt = touch ? "EL BOTÓN" : "ESPACIO";
  ctx.fillText(`PULSA ${prompt} PARA EMPEZAR`, W / 2, H / 2 + 12);
  if (touch) return;
  ctx.font = "14px monospace";
  ctx.fillText("← → MOVER · ↑ / X GIRAR", W / 2, H / 2 + 52);
  ctx.fillText("↓ BAJAR · ESPACIO SOLTAR", W / 2, H / 2 + 74);
}

function drawGameOver(ctx: CanvasRenderingContext2D, score: number) {
  ctx.fillStyle = "rgba(10,10,20,0.75)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#e57373";
  ctx.font = "bold 46px monospace";
  ctx.fillText("GAME OVER", W / 2, H / 2 - 10);
  ctx.fillStyle = "#7aa2f7";
  ctx.font = "20px monospace";
  ctx.fillText(`Puntuación: ${score}`, W / 2, H / 2 + 30);
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  touch: boolean,
) {
  const { phase, board, piece, score } = scene;
  ctx.fillStyle = "#1a1a25";
  ctx.fillRect(0, 0, W, H);

  drawGrid(ctx);
  drawCells(ctx, board, BOARD_X, BOARD_Y);
  if (piece) {
    const x = BOARD_X + piece.x * CELL;
    const ghostY = BOARD_Y + ghostRow(board, piece) * CELL;
    drawCells(ctx, piece.shape, x, ghostY, GHOST_ALPHA);
    drawCells(ctx, piece.shape, x, BOARD_Y + piece.y * CELL);
  }
  drawPanel(ctx, scene);

  if (phase === "idle") drawStartScreen(ctx, touch);
  if (phase === "gameover") drawGameOver(ctx, score);
}

// ── Component ────────────────────────────────────────────────────────────────
export const CaidaGame = memo(function CaidaGame({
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

    // ── Game state (lives only inside this effect) ──
    let phase: GamePhase = "idle";
    let board = createBoard();
    let piece: Piece | null = null;
    let next: Piece | null = null;
    let score = 0;
    let lines = 0;
    let level = 1;
    let dropAccum = 0;
    let lastStats: PlayStats | null = null;

    const emitStats = () => {
      if (
        lastStats &&
        lastStats.score === score &&
        lastStats.lines === lines &&
        lastStats.level === level
      )
        return;
      lastStats = { score, lines, level };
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

    /** The next piece enters the board; the game ends if it does not fit */
    const spawn = () => {
      const entering = next ?? randomPiece();
      next = randomPiece();
      if (collides(board, entering.shape, entering.x, entering.y)) {
        // Not drawn: the last scene is the board it did not fit in
        piece = null;
        finishGame();
      } else {
        piece = entering;
      }
    };

    const startGame = () => {
      board = createBoard();
      next = null;
      score = 0;
      lines = 0;
      level = 1;
      dropAccum = 0;
      setPhase("playing");
      spawn();
      emitStats();
    };

    const lockPiece = (locked: Piece) => {
      const result = clearLines(mergePiece(board, locked));
      board = result.board;
      if (result.cleared) {
        score += linePoints(result.cleared, level);
        lines += result.cleared;
        level = levelFor(lines);
      }
      spawn();
    };

    /** Moves the piece if it fits there */
    const move = (current: Piece, dx: number, dy: number) => {
      const x = current.x + dx;
      const y = current.y + dy;
      if (collides(board, current.shape, x, y)) return false;
      piece = { ...current, x, y };
      return true;
    };

    const softDrop = (current: Piece) => {
      if (move(current, 0, 1)) score += 1;
      else lockPiece(current);
    };

    const hardDrop = (current: Piece) => {
      const y = ghostRow(board, current);
      score += (y - current.y) * 2;
      lockPiece({ ...current, y });
    };

    // ── Input ──
    // Shared by the keyboard and the `press` control
    const pressKey = (code: string, repeat = false) => {
      if (phase === "gameover" || pausedRef.current) return;
      // Holding Space must not drop one piece after another
      if (code === "Space" && repeat) return;

      if (phase === "idle") {
        if (code === "Space") startGame();
        return;
      }
      if (!piece) return;

      switch (code) {
        case "ArrowLeft":
          move(piece, -1, 0);
          break;
        case "ArrowRight":
          move(piece, 1, 0);
          break;
        case "ArrowUp":
        case "KeyX":
          piece = rotatePiece(board, piece);
          break;
        case "ArrowDown":
          softDrop(piece);
          break;
        case "Space":
          hardDrop(piece);
          break;
      }
      emitStats();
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
      // Nothing is held: every move happens on the press
      release: () => {},
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code) || isTextField(e.target)) return;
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
    let drawnPhase: GamePhase | null = null;
    let rafId = 0;
    const loop = (ts: number) => {
      if (pausedRef.current) {
        // Keep the last frame on screen. Without a previous timestamp the first
        // dt after resuming is 0, so the piece does not jump.
        lastTime = null;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = lastTime === null ? 0 : Math.min(ts - lastTime, 50);
      lastTime = ts;

      if (phase === "playing" && piece) {
        dropAccum += dt;
        if (dropAccum >= dropInterval(level)) {
          dropAccum = 0;
          if (!move(piece, 0, 1)) lockPiece(piece);
          emitStats();
        }
      }
      // Nothing moves after the game over: it is drawn once
      if (phase !== "gameover" || drawnPhase !== "gameover") {
        const scene = { phase, board, piece, next, score, lines, level };
        drawScene(ctx, scene, touch);
        drawnPhase = phase;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      controlsRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full bg-black"
      aria-label="CAÍDA"
    />
  );
});
