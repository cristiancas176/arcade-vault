"use client";

import { memo, useEffect, useImperativeHandle, useRef } from "react";
import type {
  GameControls,
  GamePhase,
  GameProps,
  GameSkin,
  PlayStats,
} from "@/components/game-contract";

// Port of references/started-games/02-asteroids/game.js. The classes hold no
// global state: they receive the context or the pressed keys they need.

// ── Constants ────────────────────────────────────────────────────────────────
const W = 800;
const H = 600;

const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;

/** Indexed by asteroid size 1, 2, 3 */
const RADII = [0, 16, 30, 50];
const SPEEDS = [0, 85, 55, 32];
const POINTS = [0, 100, 50, 20];

type Keys = Record<string, boolean>;

// ── Skins ────────────────────────────────────────────────────────────────────
// Visual only: shapes, radii and timings are the same in every skin
type Palette = {
  background: string;
  ship: string;
  shipFill: string | null;
  flame: string;
  asteroid: string;
  asteroidFill: string | null;
  bullet: string;
  /** "r,g,b": particles fade out, so the alpha is added when drawing */
  particle: string;
  powerUp: string;
  hud: string;
  title: string;
  dim: string;
  lineScale: number;
  lineJoin: CanvasLineJoin;
  /** Blur of the glow in logical pixels; 0 draws flat */
  glow: number;
  /** Square bullets and particles */
  blocky: boolean;
};

const PALETTES: Record<GameSkin, Palette> = {
  clasico: {
    background: "#000",
    ship: "#fff",
    shipFill: null,
    flame: "rgba(255, 130, 0, 0.85)",
    asteroid: "#fff",
    asteroidFill: null,
    bullet: "#fff",
    particle: "255,255,255",
    powerUp: "#0ff",
    hud: "#fff",
    title: "#fff",
    dim: "rgba(255,255,255,0.65)",
    lineScale: 1,
    lineJoin: "round",
    glow: 0,
    blocky: false,
  },
  neon: {
    background: "#07001a",
    ship: "#00f5ff",
    shipFill: null,
    flame: "#ff8a00",
    asteroid: "#ff2bd6",
    asteroidFill: "#22002f",
    bullet: "#f5ff00",
    particle: "255,122,236",
    powerUp: "#39ff14",
    hud: "#d9fbff",
    title: "#00f5ff",
    dim: "#b9b4ff",
    lineScale: 1.3,
    lineJoin: "round",
    glow: 12,
    blocky: false,
  },
  // Flat colours inspired by the PICO-8 palette
  retro: {
    background: "#1d2b53",
    ship: "#00e436",
    shipFill: "#008751",
    flame: "#ffa300",
    asteroid: "#ffccaa",
    asteroidFill: "#ab5236",
    bullet: "#ffec27",
    particle: "255,163,0",
    powerUp: "#29adff",
    hud: "#fff1e8",
    title: "#ff004d",
    dim: "#c2c3c7",
    lineScale: 2,
    lineJoin: "bevel",
    glow: 0,
    blocky: true,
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

// ── Glow sprites ─────────────────────────────────────────────────────────────
// `shadowBlur` is expensive, so each glowing shape is drawn once off screen and
// then copied. The key is whatever owns the shape
type Sprites = {
  dpr: number;
  images: WeakMap<object, HTMLCanvasElement>;
};

/** Centred on (x, y); `reach` is how far the shape goes from its centre */
function drawSprite(
  ctx: CanvasRenderingContext2D,
  { dpr, images }: Sprites,
  key: object,
  reach: number,
  { glow }: Palette,
  paint: (target: CanvasRenderingContext2D) => void,
  x = 0,
  y = 0,
) {
  let image = images.get(key);
  if (!image) {
    // Room for the glow and the line width around the shape
    const half = reach + glow * 1.5 + 4;
    image = document.createElement("canvas");
    image.width = image.height = Math.ceil(half * 2 * dpr);
    const target = image.getContext("2d");
    if (target) {
      target.setTransform(dpr, 0, 0, dpr, image.width / 2, image.height / 2);
      paint(target);
    }
    images.set(key, image);
  }
  const size = image.width / dpr;
  // The glow is already in the image
  ctx.shadowBlur = 0;
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
}

// ── Utils ────────────────────────────────────────────────────────────────────
const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// ── Bullet ───────────────────────────────────────────────────────────────────
class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl = 1.1;
  radius = 2;
  dead = false;

  constructor(x: number, y: number, angle: number) {
    const SPEED = 520;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    sprites: Sprites | null,
  ) {
    if (!sprites) {
      this.paint(ctx, palette, this.x, this.y);
      return;
    }
    drawSprite(
      ctx,
      sprites,
      Bullet,
      this.radius,
      palette,
      (target) => this.paint(target, palette, 0, 0),
      this.x,
      this.y,
    );
  }

  paint(ctx: CanvasRenderingContext2D, palette: Palette, x: number, y: number) {
    setGlow(ctx, palette, palette.bullet);
    ctx.fillStyle = palette.bullet;
    if (palette.blocky) {
      ctx.fillRect(x - 3, y - 3, 6, 6);
      return;
    }
    ctx.beginPath();
    ctx.arc(x, y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ─────────────────────────────────────────────────────────────────
class Asteroid {
  x: number;
  y: number;
  size: number;
  radius: number;
  dead = false;
  vx: number;
  vy: number;
  rotSpeed: number;
  rot: number;
  verts: [number, number][] = [];

  constructor(x: number, y: number, size = 3) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Irregular polygon
    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    sprites: Sprites | null,
  ) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    // The glow is the same on every side, so the sprite can be rotated
    if (sprites)
      drawSprite(ctx, sprites, this, this.radius, palette, (target) =>
        this.paint(target, palette),
      );
    else this.paint(ctx, palette);
    ctx.restore();
  }

  /** Around the origin */
  paint(ctx: CanvasRenderingContext2D, palette: Palette) {
    setGlow(ctx, palette, palette.asteroid);
    ctx.strokeStyle = palette.asteroid;
    ctx.lineWidth = 1.5 * palette.lineScale;
    ctx.lineJoin = palette.lineJoin;
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    if (palette.asteroidFill) {
      ctx.fillStyle = palette.asteroidFill;
      ctx.fill();
    }
    ctx.stroke();
  }
}

// ── PowerUp ──────────────────────────────────────────────────────────────────
class PowerUp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius = 12;
  ttl = POWERUP_TTL;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: Palette) {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    const pulse = 0.85 + Math.sin(performance.now() / 150) * 0.15;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.PI / 4);
    setGlow(ctx, palette, palette.powerUp);
    ctx.strokeStyle = palette.powerUp;
    ctx.lineWidth = 2 * palette.lineScale;
    const r = this.radius * pulse;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    setGlow(ctx, palette, palette.powerUp);
    ctx.fillStyle = palette.powerUp;
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("3x", this.x, this.y);
  }
}

// ── Ship ─────────────────────────────────────────────────────────────────────
class Ship {
  x = W / 2;
  y = H / 2;
  angle = -Math.PI / 2;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 3;
  shootCooldown = 0;
  tripleShot = 0;
  dead = false;

  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 12;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, keys: Keys) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;

    const ROT = 3.5; // rad/s
    const THRUST = 260; // px/s²
    const DRAG = 0.987;

    if (keys["ArrowLeft"]) this.angle -= ROT * dt;
    if (keys["ArrowRight"]) this.angle += ROT * dt;

    this.thrusting = !!keys["ArrowUp"];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShot > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    sprites: Sprites | null,
  ) {
    if (this.dead) return;
    // Blink while invincible after respawning
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
      return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // The flame uses them too
    ctx.lineWidth = 1.5 * palette.lineScale;
    ctx.lineJoin = palette.lineJoin;
    if (sprites)
      drawSprite(ctx, sprites, Ship, 20, palette, (target) =>
        this.paint(target, palette),
      );
    else this.paint(ctx, palette);

    // Thruster flame
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      setGlow(ctx, palette, palette.flame);
      ctx.strokeStyle = palette.flame;
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Around the origin, nose to the right */
  paint(ctx: CanvasRenderingContext2D, palette: Palette) {
    setGlow(ctx, palette, palette.ship);
    ctx.strokeStyle = palette.ship;
    ctx.lineWidth = 1.5 * palette.lineScale;
    ctx.lineJoin = palette.lineJoin;

    // Classic silhouette: triangle with a rear notch
    ctx.beginPath();
    ctx.moveTo(20, 0); // nose
    ctx.lineTo(-12, -9); // left wing
    ctx.lineTo(-7, 0); // rear notch
    ctx.lineTo(-12, 9); // right wing
    ctx.closePath();
    if (palette.shipFill) {
      ctx.fillStyle = palette.shipFill;
      ctx.fill();
    }
    ctx.stroke();
  }
}

// ── Particle (explosion) ─────────────────────────────────────────────────────
class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: Palette) {
    const alpha = this.ttl / this.life;
    const color = `rgba(${palette.particle},${alpha.toFixed(2)})`;
    // No glow: an explosion has too many of them
    ctx.shadowBlur = 0;
    if (palette.blocky) {
      ctx.fillStyle = color;
      ctx.fillRect(this.x - 2, this.y - 2, 4, 4);
      return;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = palette.lineScale;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);

function isTextField(target: EventTarget | null) {
  return (
    target instanceof HTMLElement && target.matches("input, textarea, select")
  );
}

// ── Drawing helpers ──────────────────────────────────────────────────────────
function drawLifeIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  palette: Palette,
  sprites: Sprites | null,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  if (sprites)
    drawSprite(ctx, sprites, paintLifeIcon, 9, palette, (target) =>
      paintLifeIcon(target, palette),
    );
  else paintLifeIcon(ctx, palette);
  ctx.restore();
}

/** Around the origin, nose to the right */
function paintLifeIcon(ctx: CanvasRenderingContext2D, palette: Palette) {
  setGlow(ctx, palette, palette.ship);
  ctx.strokeStyle = palette.ship;
  ctx.lineWidth = 1.2 * palette.lineScale;
  ctx.lineJoin = palette.lineJoin;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  if (palette.shipFill) {
    ctx.fillStyle = palette.shipFill;
    ctx.fill();
  }
  ctx.stroke();
}

function drawHUD(
  ctx: CanvasRenderingContext2D,
  stats: PlayStats & { lives: number },
  tripleShot: number,
  palette: Palette,
  sprites: Sprites | null,
) {
  setGlow(ctx, palette, palette.hud);
  ctx.fillStyle = palette.hud;
  ctx.font = "15px monospace";
  ctx.textBaseline = "alphabetic";

  ctx.textAlign = "left";
  ctx.fillText(`SCORE  ${stats.score}`, 14, 26);

  ctx.textAlign = "center";
  ctx.fillText(`NIVEL ${stats.level}`, W / 2, 26);

  for (let i = 0; i < stats.lives; i++)
    drawLifeIcon(ctx, W - 16 - i * 22, 18, palette, sprites);

  if (tripleShot > 0) {
    ctx.textAlign = "left";
    setGlow(ctx, palette, palette.powerUp);
    ctx.fillStyle = palette.powerUp;
    ctx.fillText(`3x  ${tripleShot.toFixed(1)}s`, 14, 46);
  }
}

/** `touch` devices have buttons, so the keys are not mentioned */
function drawStartScreen(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  touch: boolean,
) {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  setGlow(ctx, palette, palette.title);
  ctx.fillStyle = palette.title;
  ctx.font = "bold 46px monospace";
  ctx.fillText("ASTEROIDES", W / 2, H / 2 - 18);
  ctx.font = "18px monospace";
  setGlow(ctx, palette, palette.dim);
  ctx.fillStyle = palette.dim;
  const prompt = touch ? "EL BOTÓN" : "ESPACIO";
  ctx.fillText(`PULSA ${prompt} PARA EMPEZAR`, W / 2, H / 2 + 22);
  if (touch) return;
  ctx.font = "14px monospace";
  ctx.fillText("← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR", W / 2, H / 2 + 52);
}

// ── Component ────────────────────────────────────────────────────────────────
export const AsteroidsGame = memo(function AsteroidsGame({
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

    // ── Game state (lives only inside this effect) ──
    let keys: Keys = {};
    let justPressed: Keys = {};
    let phase: GamePhase = "idle";
    let ship: Ship | null = null;
    let bullets: Bullet[] = [];
    let asteroids: Asteroid[] = [];
    let particles: Particle[] = [];
    let powerUps: PowerUp[] = [];
    let score = 0;
    let lives = 3;
    let level = 1;
    let dying = false; // ship destroyed, waiting to respawn
    let deadTimer = 0;
    let powerUpSpawned = false;
    let killsSinceSpawn = 0;
    let lastStats: PlayStats | null = null;

    const pressed = (code: string) => {
      const val = justPressed[code];
      justPressed[code] = false;
      return val;
    };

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

    const setPhase = (next: GamePhase) => {
      phase = next;
      onPhaseRef.current(next);
    };

    const spawnAsteroids = (count: number) => {
      const SAFE_DIST = 130;
      for (let i = 0; i < count; i++) {
        let x: number, y: number;
        do {
          x = rand(0, W);
          y = rand(0, H);
        } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
        asteroids.push(new Asteroid(x, y, 3));
      }
    };

    const explode = (x: number, y: number, count = 8) => {
      for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
    };

    // Start screen: drifting asteroids, no ship
    const initIdle = () => {
      ship = null;
      bullets = [];
      asteroids = [];
      particles = [];
      powerUps = [];
      score = 0;
      lives = 3;
      level = 1;
      dying = false;
      spawnAsteroids(5);
    };

    const startGame = () => {
      ship = new Ship();
      bullets = [];
      asteroids = [];
      particles = [];
      powerUps = [];
      powerUpSpawned = false;
      killsSinceSpawn = 0;
      score = 0;
      lives = 3;
      level = 1;
      dying = false;
      keys = {};
      justPressed = {};
      spawnAsteroids(4);
      setPhase("playing");
      emitStats();
    };

    const finishGame = () => {
      keys = {};
      justPressed = {};
      setPhase("gameover");
      emitStats();
      onGameOverRef.current(score);
    };

    const nextLevel = (s: Ship) => {
      level++;
      bullets = [];
      particles = [];
      powerUps = [];
      powerUpSpawned = false;
      killsSinceSpawn = 0;
      s.reset();
      spawnAsteroids(3 + level);
    };

    const killShip = (s: Ship) => {
      explode(s.x, s.y, 14);
      s.dead = true;
      lives--;
      if (lives <= 0) {
        finishGame();
      } else {
        dying = true;
        deadTimer = 2;
      }
    };

    // Shared by the keyboard and the `press`/`release` controls
    const pressKey = (code: string) => {
      if (phase === "gameover" || pausedRef.current) return;
      if (!keys[code]) justPressed[code] = true;
      keys[code] = true;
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

    // ── Update ──
    const update = (dt: number) => {
      if (phase === "idle") {
        if (pressed("Space")) {
          startGame();
          return;
        }
        asteroids.forEach((a) => a.update(dt));
        return;
      }

      if (phase === "gameover") {
        particles.forEach((p) => p.update(dt));
        particles = particles.filter((p) => !p.dead);
        return;
      }

      const s = ship;
      if (!s) return;

      if (dying) {
        deadTimer -= dt;
        particles.forEach((p) => p.update(dt));
        particles = particles.filter((p) => !p.dead);
        asteroids.forEach((a) => a.update(dt));
        if (deadTimer <= 0) {
          dying = false;
          s.reset();
        }
        return;
      }

      // Shoot
      if (pressed("Space")) bullets.push(...s.tryShoot());

      s.update(dt, keys);
      bullets.forEach((b) => b.update(dt));
      asteroids.forEach((a) => a.update(dt));
      particles.forEach((p) => p.update(dt));
      powerUps.forEach((p) => p.update(dt));

      bullets = bullets.filter((b) => !b.dead);
      particles = particles.filter((p) => !p.dead);
      powerUps = powerUps.filter((p) => !p.dead);

      for (const p of powerUps) {
        if (!p.dead && dist(s, p) < s.radius + p.radius) {
          p.dead = true;
          s.tripleShot = POWERUP_DURATION;
        }
      }

      // Bullet vs asteroid
      const newAsteroids: Asteroid[] = [];
      for (const b of bullets) {
        for (const a of asteroids) {
          if (!a.dead && !b.dead && dist(b, a) < a.radius) {
            b.dead = true;
            a.dead = true;
            score += POINTS[a.size];
            explode(a.x, a.y, a.size * 5);
            newAsteroids.push(...a.split());
            if (!powerUpSpawned) {
              killsSinceSpawn++;
              const guaranteed = killsSinceSpawn >= 5;
              if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
                powerUps.push(new PowerUp(a.x, a.y));
                powerUpSpawned = true;
              }
            }
          }
        }
      }
      asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
      bullets = bullets.filter((b) => !b.dead);

      // Ship vs asteroid
      if (s.invincible <= 0) {
        for (const a of asteroids) {
          if (dist(s, a) < s.radius + a.radius * 0.82) {
            killShip(s);
            break;
          }
        }
      }

      // Level cleared (killShip may have ended the game already)
      if (phase === "playing" && !dying && asteroids.length === 0) nextLevel(s);
    };

    // ── Draw ──
    /** Skin of the frame on screen */
    let drawnSkin: GameSkin | null = null;
    /** Only the skins with glow use them; rebuilt when the skin changes */
    let sprites: Sprites | null = null;
    const draw = () => {
      if (drawnSkin !== skinRef.current) {
        drawnSkin = skinRef.current;
        sprites =
          PALETTES[drawnSkin].glow > 0 ? { dpr, images: new WeakMap() } : null;
      }
      const palette = PALETTES[drawnSkin];
      ctx.shadowBlur = 0;
      ctx.fillStyle = palette.background;
      ctx.fillRect(0, 0, W, H);

      // Filled asteroids would hide the explosion behind them
      const filled = palette.asteroidFill !== null;
      if (!filled) particles.forEach((p) => p.draw(ctx, palette));
      asteroids.forEach((a) => a.draw(ctx, palette, sprites));
      if (filled) particles.forEach((p) => p.draw(ctx, palette));
      powerUps.forEach((p) => p.draw(ctx, palette));
      bullets.forEach((b) => b.draw(ctx, palette, sprites));
      ship?.draw(ctx, palette, sprites);

      drawHUD(
        ctx,
        { score, lives, level },
        ship?.tripleShot ?? 0,
        palette,
        sprites,
      );
      if (phase === "idle") drawStartScreen(ctx, palette, touch);
    };

    // ── Input ──
    const onKeyDown = (e: KeyboardEvent) => {
      if (!GAME_KEYS.has(e.code) || isTextField(e.target)) return;
      if (phase === "gameover") return;
      e.preventDefault();
      // While paused the keys are ignored (the page still must not scroll)
      pressKey(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => releaseKey(e.code);
    const onBlur = () => {
      keys = {};
      justPressed = {};
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    // ── Loop ──
    initIdle();
    onPhaseRef.current("idle");
    emitStats();

    /**
     * A finished game is still once nothing on screen depends on time: no
     * particles, no pulsing power-up and no flickering flame (FIN pressed while
     * thrusting)
     */
    const isStill = () =>
      phase === "gameover" &&
      particles.length === 0 &&
      powerUps.length === 0 &&
      !(ship && !ship.dead && ship.thrusting);
    let wasStill = false;

    let lastTime: number | null = null;
    let rafId = 0;
    const loop = (ts: number) => {
      if (pausedRef.current) {
        // Keep the last frame on screen, redrawn only if the skin changes.
        // Without a previous timestamp the first dt after resuming is 0, so the
        // scene does not jump.
        if (drawnSkin !== skinRef.current) draw();
        keys = {};
        justPressed = {};
        lastTime = null;
        rafId = requestAnimationFrame(loop);
        return;
      }
      const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
      lastTime = ts;
      update(dt);
      // The last frame of a still scene stays on screen, redrawn only if the
      // skin changes
      const still = isStill();
      if (!still || !wasStill || drawnSkin !== skinRef.current) draw();
      wasStill = still;
      emitStats();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      keys = {};
      justPressed = {};
      controlsRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full bg-black"
      aria-label="ASTEROIDES"
    />
  );
});
