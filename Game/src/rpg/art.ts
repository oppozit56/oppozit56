/* Вся графика игры рисуется процедурно на canvas: тайлы, объекты, Маруся, NPC и противники.
   Спрайты нарисованы в «логических» единицах (1 единица ≈ 1 px при масштабе 1) и легко
   масштабируются для боевых сцен. */

import type { Dir, EnemyKind, NpcId, PortalArt, RpgMap, Theme } from "./types";
import { D, O, T, TS } from "./world";

/* ─────────────── палитра и утилиты ─────────────── */

type Palette = {
  grass: string;
  grass2: string;
  grassLight: string;
  grassDark: string;
  path: string;
  pathEdge: string;
  water: string;
  waterDeep: string;
  waterLight: string;
  sand: string;
  sandDark: string;
  clearing: string;
  clearingLight: string;
  rock: string;
  rockDark: string;
  floor: string;
  floorDark: string;
  floorLight: string;
  wall: string;
  wallTop: string;
  joint: string;
};

const FIELD: Palette = {
  grass: "#a3ba77",
  grass2: "#99b16d",
  grassLight: "#b1c784",
  grassDark: "#7e975e",
  path: "#e0c495",
  pathEdge: "#c9aa7c",
  water: "#7fb3ba",
  waterDeep: "#5a95a3",
  waterLight: "#bfe2e4",
  sand: "#e6d3ac",
  sandDark: "#cfb78f",
  clearing: "#7e9b88",
  clearingLight: "#93b09b",
  rock: "#b3ad9a",
  rockDark: "#8f8977",
  floor: "#4a4640",
  floorDark: "#3c3833",
  floorLight: "#57524b",
  wall: "#2e2b27",
  wallTop: "#45403a",
  joint: "#26221f",
};

const PALETTE: Record<Theme, Palette> = {
  meadow: FIELD,
  dungeon: {
    ...FIELD,
    floor: "#9b8265",
    floorDark: "#867055",
    floorLight: "#ad9271",
    wall: "#171a26",
    wallTop: "#39415a",
    joint: "#241a12",
  },
};

function hash(x: number, y: number, salt = 0): number {
  let h = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(salt + 3, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadow(ctx: CanvasRenderingContext2D, cx: number, by: number, rx: number, ry: number, alpha = 0.18) {
  ell(ctx, cx, by, rx, ry, `rgba(32,24,15,${alpha})`);
}

function radial(ctx: CanvasRenderingContext2D, x: number, y: number, r0: number, r1: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function star4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath();
  for (let k = 0; k < 8; k += 1) {
    const ang = (Math.PI / 4) * k - Math.PI / 2;
    const rad = k % 2 === 0 ? r : r * 0.42;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/* ─────────────── земля и вода ─────────────── */

function tileAt(map: RpgMap, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return T.WALL;
  return map.ground[y * map.w + x];
}

function paintGrass(ctx: CanvasRenderingContext2D, px: number, py: number, x: number, y: number, pal: Palette) {
  const v = hash(x, y, 1);
  ctx.fillStyle = v < 0.34 ? pal.grass : v < 0.68 ? pal.grass2 : pal.grassLight;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  ctx.strokeStyle = pal.grassDark;
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.5;
  for (let k = 0; k < 2; k += 1) {
    const bx = px + 4 + hash(x, y, 11 + k) * 16;
    const by = py + 9 + hash(x, y, 21 + k) * 12;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + (k ? 1.5 : -1.2), by - 3.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function paintPath(ctx: CanvasRenderingContext2D, map: RpgMap, x: number, y: number, px: number, py: number, pal: Palette) {
  paintGrass(ctx, px, py, x, y, pal);
  const cx = px + TS / 2;
  const cy = py + TS / 2;
  const hw = TS * 0.35;
  const link = (g: number) => g === T.PATH || g === T.SAND || g === T.BRIDGE;
  ctx.fillStyle = pal.path;
  ctx.beginPath();
  ctx.arc(cx, cy, TS * 0.46, 0, Math.PI * 2);
  ctx.fill();
  if (link(tileAt(map, x, y - 1))) ctx.fillRect(cx - hw, py - 1, hw * 2, TS / 2 + 2);
  if (link(tileAt(map, x, y + 1))) ctx.fillRect(cx - hw, cy, hw * 2, TS / 2 + 1);
  if (link(tileAt(map, x - 1, y))) ctx.fillRect(px - 1, cy - hw, TS / 2 + 2, hw * 2);
  if (link(tileAt(map, x + 1, y))) ctx.fillRect(cx, cy - hw, TS / 2 + 1, hw * 2);
  ctx.fillStyle = pal.pathEdge;
  for (let k = 0; k < 3; k += 1) {
    const bx = px + 5 + hash(x, y, 31 + k) * 14;
    const by = py + 5 + hash(x, y, 41 + k) * 14;
    ctx.beginPath();
    ctx.ellipse(bx, by, 1.1, 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintSand(ctx: CanvasRenderingContext2D, map: RpgMap, x: number, y: number, px: number, py: number, pal: Palette) {
  ctx.fillStyle = pal.sand;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  if (tileAt(map, x, y - 1) === T.WATER) {
    ctx.fillStyle = pal.sandDark;
    ctx.fillRect(px, py, TS, TS * 0.4);
  }
  ctx.fillStyle = pal.sandDark;
  ctx.globalAlpha = 0.6;
  for (let k = 0; k < 3; k += 1) {
    const bx = px + 4 + hash(x, y, 51 + k) * 16;
    const by = py + 5 + hash(x, y, 61 + k) * 14;
    ctx.beginPath();
    ctx.ellipse(bx, by, 0.9, 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintWater(ctx: CanvasRenderingContext2D, px: number, py: number, x: number, y: number, time: number, pal: Palette) {
  ctx.fillStyle = pal.water;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  ctx.fillStyle = pal.waterDeep;
  ctx.globalAlpha = 0.36;
  ctx.fillRect(px, py + TS * 0.5, TS + 0.6, TS * 0.5 + 0.6);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 1.05;
  ctx.lineCap = "round";
  for (let k = 0; k < 2; k += 1) {
    const yy = py + 6 + k * 10 + Math.sin(time * 1.4 + x * 0.7 + y * 1.1 + k * 1.7) * 1.6;
    const xx = px + 3 + Math.sin(time * 0.9 + y * 0.6 + k) * 2;
    ctx.beginPath();
    ctx.moveTo(xx, yy);
    ctx.quadraticCurveTo(xx + 7, yy - 2.2, xx + 15, yy);
    ctx.stroke();
  }
  if (x === 0 || y === 0) {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(px, py, TS, 2);
  }
}

function paintBridge(ctx: CanvasRenderingContext2D, px: number, py: number, pal: Palette) {
  ctx.fillStyle = pal.water;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  for (let k = 0; k < 4; k += 1) {
    ctx.fillStyle = k % 2 === 0 ? "#b98a5d" : "#a97a50";
    ctx.fillRect(px, py + 3.5 + k * 5, TS + 0.6, 4.6);
    ctx.fillStyle = "rgba(60,38,20,.22)";
    ctx.fillRect(px, py + 8.1 + k * 5, TS + 0.6, 0.9);
  }
  ctx.fillStyle = "#7d5637";
  ctx.fillRect(px, py, TS + 0.6, 3.6);
  ctx.fillRect(px, py + TS - 3.6, TS + 0.6, 4.2);
  ctx.fillStyle = "rgba(255,235,205,.28)";
  ctx.fillRect(px, py + 0.4, TS + 0.6, 1);
  ctx.fillRect(px, py + TS - 3.2, TS + 0.6, 1);
}

function paintRockGround(ctx: CanvasRenderingContext2D, px: number, py: number, x: number, y: number, pal: Palette) {
  const v = hash(x, y, 5);
  ctx.fillStyle = v < 0.5 ? pal.rock : "#aaa392";
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  if (hash(x, y, 6) < 0.55) {
    ctx.fillStyle = "rgba(140,158,104,.5)";
    ctx.beginPath();
    ctx.ellipse(px + (hash(x, y, 7) < 0.5 ? 3 : 21), py + (hash(x, y, 8) < 0.5 ? 3 : 21), 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = pal.rockDark;
  for (let k = 0; k < 2; k += 1) {
    ctx.beginPath();
    ctx.ellipse(px + 4 + hash(x, y, 71 + k) * 15, py + 5 + hash(x, y, 81 + k) * 15, 1.7, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintClearing(ctx: CanvasRenderingContext2D, px: number, py: number, x: number, y: number, pal: Palette) {
  const v = hash(x, y, 9);
  ctx.fillStyle = v < 0.5 ? pal.clearing : pal.clearingLight;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  ctx.fillStyle = "rgba(236,224,170,.22)";
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath();
    ctx.arc(px + 3 + hash(x, y, 91 + k) * 18, py + 3 + hash(x, y, 93 + k) * 18, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintDungeonFloor(ctx: CanvasRenderingContext2D, px: number, py: number, x: number, y: number, pal: Palette) {
  const v = hash(x, y, 3);
  ctx.fillStyle = v < 0.34 ? pal.floor : v < 0.68 ? pal.floorDark : pal.floorLight;
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  // Тёмные швы между плитами: пол читается сеткой и не сливается со стенами даже в полутьме.
  ctx.strokeStyle = pal.joint;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px + 0.7, py + 0.7, TS - 0.4, TS - 0.4);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,240,210,.2)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 1.8, py + TS - 1.8);
  ctx.lineTo(px + 1.8, py + 1.8);
  ctx.lineTo(px + TS - 1.8, py + 1.8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(43,32,22,.35)";
  ctx.beginPath();
  ctx.moveTo(px + TS - 1.8, py + 1.8);
  ctx.lineTo(px + TS - 1.8, py + TS - 1.8);
  ctx.lineTo(px + 1.8, py + TS - 1.8);
  ctx.stroke();
  if (v > 0.82) {
    ctx.strokeStyle = "rgba(43,32,22,.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 5);
    ctx.lineTo(px + 10, py + 11);
    ctx.lineTo(px + 8, py + 17);
    ctx.stroke();
  }
}

function paintDungeonWall(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  x: number,
  y: number,
  pal: Palette,
  face: boolean
) {
  const v = hash(x, y, 4);
  ctx.fillStyle = v < 0.5 ? pal.wall : "#1d2130";
  ctx.fillRect(px, py, TS + 0.6, TS + 0.6);
  if (face) {
    // Стена граничит с полом снизу: верхняя грань светлее, лицевая плоскость темнее,
    // а между ними — чёткая кромка. Так граница «пол/стена» не теряется в темноте.
    ctx.fillStyle = pal.wallTop;
    ctx.fillRect(px, py, TS + 0.6, TS * 0.52);
    ctx.fillStyle = "rgba(214,226,255,.16)";
    ctx.fillRect(px, py, TS + 0.6, 1.6);
    ctx.fillStyle = "rgba(5,6,10,.55)";
    ctx.fillRect(px, py + TS * 0.52, TS + 0.6, TS * 0.48);
    ctx.fillStyle = "rgba(190,205,240,.22)";
    ctx.fillRect(px, py + TS * 0.52, TS + 0.6, 1.4);
    ctx.strokeStyle = "rgba(4,5,9,.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py + TS * 0.76);
    ctx.lineTo(px + TS, py + TS * 0.76);
    const seam = Math.floor(y) % 2 === 0 ? TS * 0.38 : TS * 0.68;
    ctx.moveTo(px + seam, py + TS * 0.52);
    ctx.lineTo(px + seam, py + TS);
    ctx.stroke();
  } else {
    ctx.fillStyle = pal.wallTop;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(px, py, TS + 0.6, TS * 0.22);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(4,5,9,.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py + TS * 0.5);
    ctx.lineTo(px + TS, py + TS * 0.5);
    ctx.stroke();
  }
}

function paintDeco(ctx: CanvasRenderingContext2D, d: number, cx: number, by: number, x: number, y: number, pal: Palette) {
  const v = hash(x, y, 17);
  switch (d) {
    case D.FLOWER: {
      ctx.strokeStyle = "#6f8a52";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx + 0.4, by - 5);
      ctx.stroke();
      const colors = ["#f7f0e2", "#f2d27a", "#e9b0ad"];
      const c = colors[Math.floor(v * 3) % 3];
      for (let k = 0; k < 5; k += 1) {
        const a = (Math.PI * 2 * k) / 5 + v * 3;
        ell(ctx, cx + Math.cos(a) * 2, by - 5 + Math.sin(a) * 2, 1.35, 1.35, c);
      }
      ell(ctx, cx, by - 5, 1.1, 1.1, "#e3b04a");
      break;
    }
    case D.TUFT: {
      ctx.strokeStyle = pal.grassDark;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + k * 2.1, by);
        ctx.quadraticCurveTo(cx + k * 3.2, by - 3, cx + k * 4 + 0.6, by - 5 - (k === 0 ? 1.6 : 0));
        ctx.stroke();
      }
      break;
    }
    case D.MUSHROOM: {
      ctx.fillStyle = "#efe3cd";
      ctx.fillRect(cx - 1.1, by - 3.4, 2.2, 3.4);
      ell(ctx, cx, by - 4.2, hash(x, y, 3) < 0.5 ? 3.6 : 4.2, 2.6, hash(x, y, 6) < 0.55 ? "#bf6a45" : "#a98a63");
      ell(ctx, cx - 1.2, by - 5, 0.7, 0.6, "#f4e6cd");
      break;
    }
    case D.PEBBLE: {
      ell(ctx, cx, by - 1, 2.6, 1.8, "#a8a293");
      ell(ctx, cx + 0.6, by - 1.5, 1.2, 0.7, "#c9c3b4");
      break;
    }
    case D.REED: {
      ctx.strokeStyle = "#6f8a52";
      ctx.lineWidth = 1.1;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + k * 2.6, by);
        ctx.quadraticCurveTo(cx + k * 3.4, by - 8, cx + k * 4.4, by - 13);
        ctx.stroke();
        if (k === 0) ell(ctx, cx + 4.4, by - 14, 1.3, 2.6, "#8a5c38", 0.2);
      }
      break;
    }
    case D.CRACK: {
      ctx.strokeStyle = "rgba(15,12,10,.5)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx - 5, by - 4);
      ctx.lineTo(cx - 1, by - 1);
      ctx.lineTo(cx + 2, by - 5);
      ctx.lineTo(cx + 6, by - 2);
      ctx.stroke();
      break;
    }
    case D.MOSS: {
      ctx.fillStyle = "rgba(104,124,82,.5)";
      ctx.beginPath();
      ctx.ellipse(cx - 3, by - 2, 4, 2.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 4, by - 1, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case D.STARFLOWER: {
      ctx.fillStyle = "rgba(240,226,170,.25)";
      ctx.beginPath();
      ctx.arc(cx, by - 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6d8a76";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, by);
      ctx.lineTo(cx, by - 4);
      ctx.stroke();
      star4(ctx, cx, by - 5.4, 3.4, "#f3e6b4");
      ell(ctx, cx, by - 5.4, 0.8, 0.8, "#fffbe8");
      break;
    }
    default:
      break;
  }
}

export function drawGround(
  ctx: CanvasRenderingContext2D,
  map: RpgMap,
  time: number,
  left: number,
  top: number,
  right: number,
  bottom: number
) {
  const pal = PALETTE[map.theme];
  const x0 = Math.max(0, Math.floor(left / TS) - 1);
  const x1 = Math.min(map.w - 1, Math.floor(right / TS) + 1);
  const y0 = Math.max(0, Math.floor(top / TS) - 1);
  const y1 = Math.min(map.h - 1, Math.floor(bottom / TS) + 1);
  const dungeon = map.theme === "dungeon";
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const i = y * map.w + x;
      const g = map.ground[i];
      const px = x * TS;
      const py = y * TS;
      if (dungeon) {
        if (g === T.WALL) paintDungeonWall(ctx, px, py, x, y, pal, tileAt(map, x, y + 1) === T.FLOOR);
        else paintDungeonFloor(ctx, px, py, x, y, pal);
      } else if (g === T.PATH) paintPath(ctx, map, x, y, px, py, pal);
      else if (g === T.SAND) paintSand(ctx, map, x, y, px, py, pal);
      else if (g === T.WATER) paintWater(ctx, px, py, x, y, time, pal);
      else if (g === T.BRIDGE) paintBridge(ctx, px, py, pal);
      else if (g === T.ROCK) paintRockGround(ctx, px, py, x, y, pal);
      else if (g === T.CLEARING) paintClearing(ctx, px, py, x, y, pal);
      else paintGrass(ctx, px, py, x, y, pal);
      const d = map.deco[i];
      if (d) paintDeco(ctx, d, px + TS / 2, py + TS * 0.82, x, y, pal);
    }
  }
}

/* ─────────────── объекты ─────────────── */

function drawPine(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number, seed: number) {
  const sway = Math.sin(time * 0.9 + seed * 6.28) * 1.1;
  shadow(ctx, cx + 1, by - 1, 13, 4.6, 0.2);
  ctx.fillStyle = "#7a5637";
  rr(ctx, cx - 2.4, by - 13, 4.8, 13, 1.6);
  ctx.fill();
  ctx.fillStyle = "rgba(30,20,10,.25)";
  ctx.fillRect(cx + 0.6, by - 13, 1.8, 12);
  const tiers = [
    { w: 12.5, y: by - 9, h: 18 },
    { w: 10, y: by - 21, h: 17 },
    { w: 7.4, y: by - 32, h: 16 },
  ];
  const colors = ["#33513b", "#3c5d40", "#48704a"];
  tiers.forEach((t, k) => {
    const tipX = cx + sway * (0.4 + k * 0.35);
    const tipY = t.y - t.h;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(cx + t.w * 0.45, t.y - t.h * 0.35, cx + t.w, t.y);
    ctx.quadraticCurveTo(cx + t.w * 0.5, t.y + 2.4, cx, t.y + 1.6);
    ctx.quadraticCurveTo(cx - t.w * 0.5, t.y + 2.4, cx - t.w, t.y);
    ctx.quadraticCurveTo(cx - t.w * 0.45, t.y - t.h * 0.35, tipX, tipY);
    ctx.closePath();
    ctx.fillStyle = colors[k];
    ctx.fill();
    ctx.strokeStyle = "rgba(150,185,120,.32)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  });
}

function drawOak(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number, seed: number) {
  const sway = Math.sin(time * 0.75 + seed * 6.28) * 1.2;
  shadow(ctx, cx + 1, by - 1, 15, 5, 0.2);
  ctx.fillStyle = "#7a5637";
  rr(ctx, cx - 3, by - 19, 6, 19, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(30,20,10,.22)";
  ctx.fillRect(cx + 0.8, by - 19, 2, 18);
  const blobs: [number, number, number, string][] = [
    [-7, -25, 9, "#48653a"],
    [7, -25, 9, "#48653a"],
    [0, -21, 10, "#4f6f3e"],
    [-2, -33, 10, "#5d8047"],
    [6, -31, 7, "#6b8f51"],
    [-6, -31, 7, "#67894f"],
  ];
  blobs.forEach(([dx, dy, r, c], k) => {
    ell(ctx, cx + dx + sway * (0.3 + k * 0.08), by + dy, r, r * 0.86, c);
  });
  ell(ctx, cx - 4 + sway * 0.5, by - 35, 4.2, 2.8, "rgba(178,203,128,.4)");
}

function drawBush(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number, seed: number) {
  const sway = Math.sin(time * 1.1 + seed * 5) * 0.5;
  shadow(ctx, cx, by - 1, 11, 3.8, 0.16);
  ell(ctx, cx - 5 + sway, by - 6, 6.4, 5.6, "#4b6a3d");
  ell(ctx, cx + 5 + sway, by - 6, 6.4, 5.6, "#4b6a3d");
  ell(ctx, cx + sway, by - 9, 7, 6.4, "#5c7f47");
  ell(ctx, cx - 1.5 + sway, by - 11, 3.6, 2.6, "rgba(160,190,116,.45)");
}

function drawRock(ctx: CanvasRenderingContext2D, cx: number, by: number, seed: number) {
  shadow(ctx, cx + 1, by - 1.5, 11.5, 4, 0.18);
  const g = ctx.createLinearGradient(cx, by - 16, cx, by);
  g.addColorStop(0, "#c3bdb0");
  g.addColorStop(1, "#8b8579");
  ctx.beginPath();
  ctx.moveTo(cx - 10, by);
  ctx.quadraticCurveTo(cx - 11, by - 10, cx - 4, by - 15);
  ctx.quadraticCurveTo(cx + 3, by - 19, cx + 8, by - 11);
  ctx.quadraticCurveTo(cx + 12, by - 5, cx + 10, by);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,52,42,.3)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ell(ctx, cx - 3, by - 11, 3.4, 2, "rgba(255,250,240,.32)", -0.3);
  if (seed > 0.62) ell(ctx, cx + 4, by - 9, 3.6, 2, "rgba(111,138,87,.5)");
}

function drawHedge(ctx: CanvasRenderingContext2D, cx: number, by: number, seed: number) {
  ctx.fillStyle = "#2c472c";
  rr(ctx, cx - 12.5, by - 22, 25, 25, 3);
  ctx.fill();
  const g = ctx.createLinearGradient(0, by - 21, 0, by + 2);
  g.addColorStop(0, "#557f48");
  g.addColorStop(0.55, "#3f6338");
  g.addColorStop(1, "#30492d");
  ctx.fillStyle = g;
  rr(ctx, cx - 12.5, by - 21, 25, 22.5, 4.5);
  ctx.fill();
  ell(ctx, cx - 5, by - 18.6, 6, 2.4, "rgba(160,196,116,.32)");
  for (let k = 0; k < 7; k += 1) {
    const lx = cx - 9 + hash(k, Math.round(cx), 3) * 18;
    const ly = by - 17 + hash(k, Math.round(cx), 5) * 15;
    ell(ctx, lx, ly, 2.4, 1.4, k % 2 === 0 ? "rgba(150,186,108,.35)" : "rgba(24,40,24,.3)", hash(k, 2, seed) * 2);
  }
}

function drawSign(ctx: CanvasRenderingContext2D, cx: number, by: number) {
  shadow(ctx, cx + 1, by - 1, 8, 3, 0.18);
  ctx.fillStyle = "#7d5a3c";
  rr(ctx, cx - 1.7, by - 17, 3.4, 17, 1.2);
  ctx.fill();
  ctx.fillStyle = "#d9bd93";
  rr(ctx, cx - 11, by - 30, 22, 14.5, 3);
  ctx.fill();
  ctx.strokeStyle = "#8a5c38";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,60,35,.65)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 7, by - 25.5);
  ctx.lineTo(cx + 6, by - 25.5);
  ctx.moveTo(cx - 7, by - 21.5);
  ctx.lineTo(cx + 3, by - 21.5);
  ctx.stroke();
  ell(ctx, cx, by - 28.6, 0.9, 0.9, "#6f4a2b");
}

function drawStump(ctx: CanvasRenderingContext2D, cx: number, by: number) {
  shadow(ctx, cx, by - 1, 9, 3.2, 0.18);
  ctx.fillStyle = "#8a5f3c";
  rr(ctx, cx - 8, by - 9, 16, 9, 2.4);
  ctx.fill();
  ell(ctx, cx, by - 9, 8, 3.2, "#c39a6b");
  ctx.strokeStyle = "rgba(120,82,48,.6)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.ellipse(cx, by - 9, 4.4, 1.6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTorch(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number, seed: number) {
  const flick = 0.82 + Math.sin(time * 9 + seed * 20) * 0.18;
  ctx.fillStyle = radial(ctx, cx, by - 22, 2, 32, [
    [0, "rgba(255,196,110,.38)"],
    [1, "rgba(255,196,110,0)"],
  ]);
  ctx.beginPath();
  ctx.arc(cx, by - 22, 32, 0, Math.PI * 2);
  ctx.fill();
  shadow(ctx, cx, by - 0.5, 5, 2, 0.2);
  ctx.fillStyle = "#5a4030";
  rr(ctx, cx - 1.8, by - 14, 3.6, 14, 1.2);
  ctx.fill();
  ctx.fillStyle = "#6b5a4c";
  rr(ctx, cx - 5, by - 19, 10, 6, 2);
  ctx.fill();
  ctx.strokeStyle = "#3d332b";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, by - 30 * flick);
  ctx.bezierCurveTo(cx + 5.5, by - 25, cx + 3.6, by - 20, cx, by - 19);
  ctx.bezierCurveTo(cx - 4, by - 20, cx - 5, by - 25, cx, by - 30 * flick);
  ctx.fillStyle = "#e8913a";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, by - 25 * flick);
  ctx.bezierCurveTo(cx + 2.6, by - 23, cx + 2, by - 20.4, cx, by - 19.6);
  ctx.bezierCurveTo(cx - 2.2, by - 20.4, cx - 2.4, by - 23, cx, by - 25 * flick);
  ctx.fillStyle = "#f8dc8c";
  ctx.fill();
}

function drawStatue(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number) {
  shadow(ctx, cx, by - 1, 9, 3.2, 0.24);
  ctx.fillStyle = "rgba(240,226,170,.14)";
  ctx.beginPath();
  ctx.arc(cx, by - 18, 17, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
  g.addColorStop(0, "#b9c0c0");
  g.addColorStop(0.5, "#8e9898");
  g.addColorStop(1, "#6b7477");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 6.4, by);
  ctx.lineTo(cx - 5.2, by - 22);
  ctx.quadraticCurveTo(cx - 3, by - 29, cx, by - 30);
  ctx.quadraticCurveTo(cx + 3, by - 29, cx + 5.2, by - 22);
  ctx.lineTo(cx + 6.4, by);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40,45,48,.4)";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = "rgba(111,138,87,.5)";
  ell(ctx, cx - 3.6, by - 2, 3.2, 2, "rgba(111,138,87,.5)");
  const pulse = 0.55 + Math.sin(time * 1.6 + cx) * 0.25;
  ctx.strokeStyle = `rgba(245,226,160,${pulse})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx, by - 24);
  ctx.lineTo(cx, by - 14);
  ctx.moveTo(cx - 3.4, by - 19);
  ctx.lineTo(cx + 3.4, by - 19);
  ctx.stroke();
  star4(ctx, cx, by - 19, 3.2, `rgba(248,232,172,${0.5 + pulse * 0.4})`);
}

function drawVeil(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number) {
  const top = by - 36;
  ctx.fillStyle = radial(ctx, cx, by - 17, 2, 32, [
    [0, "rgba(170,200,255,.35)"],
    [1, "rgba(170,200,255,0)"],
  ]);
  ctx.beginPath();
  ctx.arc(cx, by - 17, 32, 0, Math.PI * 2);
  ctx.fill();
  const arch = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 10.5, by + 2);
    ctx.quadraticCurveTo(cx - 12, top + 6, cx, top);
    ctx.quadraticCurveTo(cx + 12, top + 6, cx + 10.5, by + 2);
    ctx.closePath();
  };
  arch();
  const g = ctx.createLinearGradient(0, top, 0, by);
  g.addColorStop(0, "rgba(206,214,255,.4)");
  g.addColorStop(0.55, "rgba(152,186,250,.44)");
  g.addColorStop(1, "rgba(118,150,230,.58)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(228,222,255,.78)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  arch();
  ctx.clip();
  ctx.strokeStyle = "rgba(238,232,255,.5)";
  ctx.lineWidth = 0.9;
  for (let k = 0; k < 4; k += 1) {
    const xx = cx - 7.5 + k * 5;
    ctx.beginPath();
    for (let yy = by; yy >= top + 3; yy -= 4) {
      const dx = Math.sin(time * 1.8 + yy * 0.32 + k * 1.3) * 1.8;
      if (yy === by) ctx.moveTo(xx + dx, yy);
      else ctx.lineTo(xx + dx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  for (let k = 0; k < 6; k += 1) {
    const a = hash(k, 9, 1) * 6.28 + time * 0.7;
    const rad = 4 + hash(k, 2, 2) * 9;
    ell(ctx, cx + Math.cos(a) * rad, by - 18 + Math.sin(a * 1.3) * 12, 0.9 + Math.sin(time * 3 + k) * 0.3, 1, "rgba(255,248,220,.85)");
  }
}

export function drawObject(ctx: CanvasRenderingContext2D, type: number, cx: number, by: number, time: number, seed: number) {
  switch (type) {
    case O.PINE:
      drawPine(ctx, cx, by, time, seed);
      break;
    case O.OAK:
      drawOak(ctx, cx, by, time, seed);
      break;
    case O.BUSH:
      drawBush(ctx, cx, by, time, seed);
      break;
    case O.ROCK:
      drawRock(ctx, cx, by, seed);
      break;
    case O.HEDGE:
      drawHedge(ctx, cx, by, seed);
      break;
    case O.SIGN:
      drawSign(ctx, cx, by);
      break;
    case O.STUMP:
      drawStump(ctx, cx, by);
      break;
    case O.TORCH:
      drawTorch(ctx, cx, by, time, seed);
      break;
    case O.STATUE:
      drawStatue(ctx, cx, by, time);
      break;
    case O.VEIL:
      drawVeil(ctx, cx, by, time);
      break;
    default:
      break;
  }
}

export function drawChest(ctx: CanvasRenderingContext2D, cx: number, by: number, opened: boolean, time: number) {
  shadow(ctx, cx + 0.5, by - 1, 11, 3.6, 0.22);
  ctx.fillStyle = "#7d4f2c";
  rr(ctx, cx - 10, by - 12, 20, 12, 2.6);
  ctx.fill();
  const g = ctx.createLinearGradient(0, by - 12, 0, by);
  g.addColorStop(0, "#b07a49");
  g.addColorStop(1, "#8f5f36");
  ctx.fillStyle = g;
  rr(ctx, cx - 8.8, by - 11, 17.6, 10, 2);
  ctx.fill();
  if (opened) {
    ctx.fillStyle = "#4c341f";
    ctx.beginPath();
    ctx.ellipse(cx, by - 2.4, 8.2, 3.6, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a9793f";
    rr(ctx, cx - 10.4, by - 21, 20.8, 8.4, 3.4);
    ctx.fill();
    ctx.fillStyle = "rgba(40,25,10,.35)";
    rr(ctx, cx - 7, by - 20, 14, 4, 2);
    ctx.fill();
    for (let k = 0; k < 3; k += 1) {
      const tw = 0.5 + Math.sin(time * 2.4 + k * 2.1) * 0.4;
      star4(ctx, cx - 5 + k * 5, by - 15 - k * 2.4, 1.5, `rgba(250,231,164,${0.35 + tw * 0.4})`);
    }
  } else {
    ctx.fillStyle = "#a9793f";
    rr(ctx, cx - 10.6, by - 18.4, 21.2, 8.4, 3.6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,230,190,.3)";
    rr(ctx, cx - 8.6, by - 17.2, 17.2, 2.2, 1.1);
    ctx.fill();
    ctx.fillStyle = "#d6b163";
    for (const bx of [-6, 4.8]) {
      ctx.fillRect(cx + bx, by - 18.4, 1.7, 18);
    }
    ell(ctx, cx, by - 9.4, 2.5, 2.9, "#e0bd6b");
    ell(ctx, cx, by - 9.4, 1, 1.3, "#6b4a2b");
    const tw = 0.5 + Math.sin(time * 2.6 + cx) * 0.5;
    star4(ctx, cx + 8.4, by - 21, 1.9 + tw * 0.8, `rgba(252,236,176,${0.35 + tw * 0.5})`);
  }
}

export function drawFire(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number) {
  ctx.fillStyle = radial(ctx, cx, by - 10, 2, 40, [
    [0, "rgba(255,180,90,.34)"],
    [1, "rgba(255,180,90,0)"],
  ]);
  ctx.beginPath();
  ctx.arc(cx, by - 10, 40, 0, Math.PI * 2);
  ctx.fill();
  shadow(ctx, cx, by, 17, 5.4, 0.22);
  for (const [dx, rx] of [
    [-10, 5],
    [-3.5, 4.6],
    [4, 4.8],
    [11, 5],
  ] as [number, number][]) {
    ell(ctx, cx + dx, by - 2.4, rx, 3.2, "#8f8779");
    ell(ctx, cx + dx - 0.6, by - 3.2, rx * 0.6, 1.5, "rgba(255,246,226,.28)");
  }
  ctx.save();
  ctx.translate(cx, by - 3.4);
  ctx.rotate(-0.32);
  ctx.fillStyle = "#6f4a2b";
  rr(ctx, -13, -3, 26, 5.6, 2.6);
  ctx.fill();
  ctx.rotate(0.64);
  ctx.fillStyle = "#8a5c38";
  rr(ctx, -13, -3, 26, 5.6, 2.6);
  ctx.fill();
  ctx.restore();
  const f = 0.86 + Math.sin(time * 8.4) * 0.1 + Math.sin(time * 13.7) * 0.05;
  ctx.beginPath();
  ctx.moveTo(cx, by - 8 - 21 * f);
  ctx.bezierCurveTo(cx + 9, by - 18, cx + 8.4, by - 10, cx + 3.4, by - 8.6);
  ctx.bezierCurveTo(cx + 1.4, by - 8, cx - 2.4, by - 8, cx - 4, by - 9.4);
  ctx.bezierCurveTo(cx - 8.4, by - 12, cx - 7.6, by - 20, cx, by - 8 - 21 * f);
  ctx.fillStyle = "#e8913a";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 0.2, by - 9 - 13 * f);
  ctx.bezierCurveTo(cx + 4.6, by - 14, cx + 4, by - 10.4, cx + 1.6, by - 9.2);
  ctx.bezierCurveTo(cx - 1.4, by - 8.8, cx - 2.6, by - 11, cx + 0.2, by - 9 - 13 * f);
  ctx.fillStyle = "#f8dc8c";
  ctx.fill();
  for (let k = 0; k < 4; k += 1) {
    const t = (time * 0.55 + k * 0.27) % 1;
    const ex = cx + Math.sin(k * 2.4 + time) * (3 + t * 6);
    ell(ctx, ex, by - 14 - t * 26, 1.1 - t * 0.5, 1.1 - t * 0.5, `rgba(255,190,110,${0.9 - t * 0.9})`);
  }
}

export function drawAltar(ctx: CanvasRenderingContext2D, cx: number, by: number, time: number, active: boolean) {
  const glow = active ? 0.5 + Math.sin(time * 2.2) * 0.16 : 0.16;
  ctx.fillStyle = radial(ctx, cx, by - 24, 2, 46, [
    [0, `rgba(255,226,160,${glow})`],
    [1, "rgba(255,226,160,0)"],
  ]);
  ctx.beginPath();
  ctx.arc(cx, by - 24, 46, 0, Math.PI * 2);
  ctx.fill();
  shadow(ctx, cx, by - 1, 19, 5.6, 0.26);
  const steps = [
    { w: 34, y: 0, c: "#6b6f74" },
    { w: 28, y: -6, c: "#7d8288" },
    { w: 22, y: -11, c: "#8d9399" },
  ];
  steps.forEach((s) => {
    ctx.fillStyle = s.c;
    rr(ctx, cx - s.w / 2, by - 6 + s.y, s.w, 7, 2.4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.12)";
    rr(ctx, cx - s.w / 2 + 1.5, by - 6 + s.y + 0.8, s.w - 3, 1.6, 0.8);
    ctx.fill();
  });
  const g = ctx.createLinearGradient(cx - 7, 0, cx + 7, 0);
  g.addColorStop(0, "#c3c8c8");
  g.addColorStop(0.5, "#98a0a4");
  g.addColorStop(1, "#727b81");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - 6.6, by - 17);
  ctx.lineTo(cx - 5.4, by - 36);
  ctx.quadraticCurveTo(cx - 3, by - 42, cx, by - 43);
  ctx.quadraticCurveTo(cx + 3, by - 42, cx + 5.4, by - 36);
  ctx.lineTo(cx + 6.6, by - 17);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40,45,48,.4)";
  ctx.lineWidth = 1;
  ctx.stroke();
  const pulse = active ? 0.7 + Math.sin(time * 2.4) * 0.3 : 0.32;
  ctx.strokeStyle = `rgba(248,232,170,${pulse})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, by - 30, 5, 0, Math.PI * 2);
  ctx.stroke();
  star4(ctx, cx, by - 30, 4.6, `rgba(250,235,176,${pulse})`);
  ctx.fillStyle = "rgba(111,138,87,.5)";
  ell(ctx, cx - 5, by - 17.6, 4.4, 2.2, "rgba(111,138,87,.55)");
}

export function drawPortal(ctx: CanvasRenderingContext2D, art: PortalArt, cx: number, by: number, time: number) {
  if (art === "cave") {
    shadow(ctx, cx, by, 20, 5, 0.26);
    const g = ctx.createLinearGradient(0, by - 36, 0, by);
    g.addColorStop(0, "#807b72");
    g.addColorStop(0.6, "#625d55");
    g.addColorStop(1, "#4a453f");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 18, by + 2);
    ctx.quadraticCurveTo(cx - 20, by - 20, cx - 11, by - 30);
    ctx.quadraticCurveTo(cx, by - 38, cx + 11, by - 30);
    ctx.quadraticCurveTo(cx + 20, by - 20, cx + 18, by + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(40,32,24,.4)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ell(ctx, cx - 9, by - 25, 5, 2.6, "rgba(255,246,230,.15)", -0.5);
    ctx.fillStyle = "rgba(111,138,87,.42)";
    ell(ctx, cx - 13, by - 12, 4.4, 2.4, "rgba(111,138,87,.42)");
    ell(ctx, cx + 13, by - 21, 3.6, 2, "rgba(111,138,87,.36)");
    const dg = ctx.createLinearGradient(0, by - 26, 0, by);
    dg.addColorStop(0, "#121212");
    dg.addColorStop(1, "#2a231c");
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(cx - 8.6, by + 2);
    ctx.lineTo(cx - 8.6, by - 13);
    ctx.quadraticCurveTo(cx - 8, by - 22, cx, by - 24.5);
    ctx.quadraticCurveTo(cx + 8, by - 22, cx + 8.6, by - 13);
    ctx.lineTo(cx + 8.6, by + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(220,200,160,.22)";
    ctx.lineWidth = 1;
    ctx.stroke();
    const eye = 0.35 + Math.sin(time * 1.7) * 0.2;
    ell(ctx, cx - 3, by - 11, 1.1, 0.8, `rgba(240,210,130,${eye})`);
    ell(ctx, cx + 3, by - 11, 1.1, 0.8, `rgba(240,210,130,${eye})`);
    ctx.fillStyle = "#b99a6a";
    rr(ctx, cx - 13, by - 19, 2.2, 21, 1);
    ctx.fill();
    ctx.save();
    ctx.translate(cx - 12, by - 19);
    ctx.rotate(-0.5);
    ctx.fillStyle = "#5a4030";
    rr(ctx, -9, -4, 18, 8, 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const up = art === "stairsUp";
  shadow(ctx, cx, by, 15, 4.6, 0.24);
  if (up) {
    const gg = radial(ctx, cx, by - 22, 2, 30, [
      [0, "rgba(255,228,160,.42)"],
      [1, "rgba(255,228,160,0)"],
    ]);
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(cx, by - 22, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#57514a";
  rr(ctx, cx - 12.5, by - 19, 25, 21, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,16,12,.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let k = 0; k < 4; k += 1) {
    const t = k / 4;
    const w = 20 - t * 6;
    const y = by - 2 - k * 5 - t * 0;
    ctx.fillStyle = up ? `rgb(${86 + k * 12},${80 + k * 12},${72 + k * 12})` : `rgb(${70 - k * 10},${65 - k * 10},${58 - k * 10})`;
    rr(ctx, cx - w / 2, y - 5, w, 5.2, 1.6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,240,210,.12)";
    rr(ctx, cx - w / 2 + 1.4, y - 4.6, w - 2.8, 1.3, 0.7);
    ctx.fill();
  }
  if (!up) {
    ctx.fillStyle = "rgba(8,7,6,.55)";
    rr(ctx, cx - 6, by - 15, 12, 6, 2);
    ctx.fill();
  }
}

export function drawHouse(ctx: CanvasRenderingContext2D, left: number, baseY: number, wpx: number, hpx: number, time: number) {
  const cx = left + wpx / 2;
  const wallTop = baseY - hpx * 0.6;
  const roofTop = wallTop - hpx * 0.5;
  shadow(ctx, cx, baseY - 1, wpx * 0.56, 9, 0.22);
  // труба и дымок
  ctx.fillStyle = "#7d6a5c";
  rr(ctx, cx + wpx * 0.18, roofTop + 8, 11, 26, 2.4);
  ctx.fill();
  ctx.fillStyle = "rgba(50,35,25,.35)";
  rr(ctx, cx + wpx * 0.18 + 7.4, roofTop + 8, 3.6, 26, 1.6);
  ctx.fill();
  for (let k = 0; k < 3; k += 1) {
    const t = (time * 0.12 + k * 0.33) % 1;
    ell(ctx, cx + wpx * 0.18 + 5 + Math.sin(t * 6 + k) * 5, roofTop - 2 - t * 34, 5 + t * 8, 4 + t * 6, `rgba(246,238,226,${0.3 * (1 - t)})`);
  }
  // крыша
  ctx.beginPath();
  ctx.moveTo(left - 9, wallTop + 4);
  ctx.quadraticCurveTo(cx, roofTop - 7, cx + wpx * 0.5, roofTop);
  ctx.quadraticCurveTo(left + wpx + 5, roofTop + 8, left + wpx + 9, wallTop + 4);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, roofTop, 0, wallTop + 4);
  rg.addColorStop(0, "#c25f45");
  rg.addColorStop(1, "#93402f");
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,30,20,.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,210,180,.26)";
  ctx.lineWidth = 1.1;
  for (let k = 1; k <= 4; k += 1) {
    const f = k / 5;
    ctx.beginPath();
    ctx.moveTo(left - 4 + f * 2, wallTop + 4 - f * (wallTop + 4 - roofTop));
    ctx.quadraticCurveTo(cx, roofTop - 4 + f * 8, left + wpx + 4 - f * 2, wallTop + 4 - f * (wallTop + 4 - roofTop));
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(70,35,25,.35)";
  rr(ctx, left - 9, wallTop, wpx + 18, 5, 2.4);
  ctx.fill();
  // стены
  ctx.fillStyle = "#f1e1c6";
  rr(ctx, left + 2.5, wallTop, wpx - 5, baseY - wallTop + 1, 3.4);
  ctx.fill();
  const wg = ctx.createLinearGradient(0, wallTop, 0, baseY);
  wg.addColorStop(0, "rgba(255,255,255,.2)");
  wg.addColorStop(1, "rgba(120,85,50,.3)");
  ctx.fillStyle = wg;
  rr(ctx, left + 2.5, wallTop, wpx - 5, baseY - wallTop + 1, 3.4);
  ctx.fill();
  ctx.fillStyle = "#8a6244";
  for (const bx of [left + 2.5, left + wpx * 0.34, left + wpx * 0.66 - 2, left + wpx - 5]) {
    ctx.fillRect(bx, wallTop + 1, 3.2, baseY - wallTop - 1);
  }
  ctx.fillRect(left + 4, wallTop + (baseY - wallTop) * 0.55, wpx - 8, 3);
  // окно слева
  ctx.fillStyle = "#bcd9da";
  rr(ctx, left + 11, wallTop + 12, 16, 14, 2.4);
  ctx.fill();
  ctx.strokeStyle = "#8a6244";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(left + 19, wallTop + 12);
  ctx.lineTo(left + 19, wallTop + 26);
  ctx.moveTo(left + 11, wallTop + 19);
  ctx.lineTo(left + 27, wallTop + 19);
  ctx.stroke();
  ctx.fillStyle = "#7a5637";
  rr(ctx, left + 9.5, wallTop + 26, 19, 4.6, 1.6);
  ctx.fill();
  ell(ctx, left + 14, wallTop + 25, 2.6, 2, "#6f8f52");
  ell(ctx, left + 19, wallTop + 24.6, 2.8, 2.2, "#7c9c5c");
  ell(ctx, left + 24, wallTop + 25, 2.6, 2, "#6f8f52");
  ell(ctx, left + 15, wallTop + 24, 1.2, 1.2, "#d96a55");
  ell(ctx, left + 22.6, wallTop + 23.6, 1.2, 1.2, "#e7b04a");
  // чердачное окошко
  ell(ctx, cx, wallTop + 11, 5.6, 5.6, "#bcd9da");
  ctx.strokeStyle = "#8a6244";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, wallTop + 11, 5.6, 0, Math.PI * 2);
  ctx.stroke();
  // дверь с венком
  const dx = cx - 8.5;
  const dy = baseY - 27;
  ctx.fillStyle = "#8a5c38";
  rr(ctx, dx, dy, 17, 27, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(50,30,15,.45)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,220,180,.18)";
  ctx.lineWidth = 1;
  for (const lx of [dx + 5.4, dx + 11.6]) {
    ctx.beginPath();
    ctx.moveTo(lx, dy + 7);
    ctx.lineTo(lx, dy + 25);
    ctx.stroke();
  }
  ell(ctx, dx + 12.6, dy + 16, 1.2, 1.2, "#e0bd6b");
  ctx.strokeStyle = "#5c7a45";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, dy + 7.4, 4.4, 0, Math.PI * 2);
  ctx.stroke();
  ell(ctx, cx - 2, dy + 4.8, 1.2, 1.2, "#c9574b");
  ell(ctx, cx + 2.2, dy + 6.2, 1.2, 1.2, "#d9a23f");
  ell(ctx, cx - 1.4, dy + 9.6, 1.1, 1.1, "#c9574b");
  // фонарик у двери
  ctx.fillStyle = "#4c4038";
  ctx.fillRect(dx - 6.4, dy + 2, 1.6, 8);
  ctx.fillStyle = radial(ctx, dx - 5.6, dy + 6.4, 0.5, 16, [
    [0, "rgba(255,214,130,.5)"],
    [1, "rgba(255,214,130,0)"],
  ]);
  ctx.beginPath();
  ctx.arc(dx - 5.6, dy + 6.4, 16, 0, Math.PI * 2);
  ctx.fill();
  ell(ctx, dx - 5.6, dy + 6.4, 2.4, 3, "#f3d489");
  // каменное крылечко
  ctx.fillStyle = "#a39a8b";
  rr(ctx, dx - 4, baseY - 2.6, 25, 5.4, 2.2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,250,240,.22)";
  rr(ctx, dx - 2, baseY - 2.2, 21, 1.4, 0.7);
  ctx.fill();
}

/* ─────────────── Маруся ─────────────── */

const FUR = "#a9a196";
const FUR_D = "#8b847a";
const FUR_L = "#c3bbb0";
const STRIPE = "#5d574e";
const CREAM = "#f4ecdd";
const PINK = "#e2aaa4";
const BLUE = "#4f6b93";
const BLUE_D = "#3f597f";
const DOT = "#f7f1e5";

function furGrad(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  return radial(ctx, cx - r * 0.32, cy - r * 0.45, r * 0.15, r * 1.25, [
    [0, FUR_L],
    [0.55, FUR],
    [1, FUR_D],
  ]);
}

function tail(ctx: CanvasRenderingContext2D, sway: number, side: 1 | -1) {
  ctx.lineCap = "round";
  ctx.strokeStyle = FUR_D;
  ctx.lineWidth = 3.9;
  ctx.beginPath();
  ctx.moveTo(4.2 * side, -9);
  ctx.bezierCurveTo(10.5 * side, -7.4, (15 + sway * 0.4) * side, -7.4, (14 + sway) * side, -15.5);
  ctx.stroke();
  ctx.strokeStyle = FUR;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.moveTo(4.6 * side, -9.2);
  ctx.bezierCurveTo(10.5 * side, -7.8, (14.6 + sway * 0.4) * side, -8, (13.6 + sway) * side, -15.8);
  ctx.stroke();
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.2;
  for (const [ax, ay, bx, by] of [
    [9.4, -8.4, 9.8, -11.4],
    [12, -8.5, 12.4, -12],
    [13.6, -10.6, 13.5, -14.2],
  ] as [number, number, number, number][]) {
    ctx.beginPath();
    ctx.moveTo((ax + sway * 0.3) * side, ay);
    ctx.lineTo((bx + sway * 0.6) * side, by);
    ctx.stroke();
  }
}

function bundle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = "#f7f2e8";
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = "#5b769c";
  ctx.lineWidth = r * 0.34;
  for (let k = -3; k <= 3; k += 1) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.6, k * r * 0.62);
    ctx.lineTo(r * 1.6, k * r * 0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k * r * 0.62, -r * 1.6);
    ctx.lineTo(k * r * 0.62, r * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(60,45,30,.38)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ell(ctx, 0, -r * 1.02, r * 0.34, r * 0.26, BLUE_D);
  ctx.restore();
}

function frontLegs(ctx: CanvasRenderingContext2D, legA: number) {
  ctx.fillStyle = CREAM;
  rr(ctx, -4.8, -5.9 + legA * 0.9, 3.9, 6.1, 1.95);
  ctx.fill();
  rr(ctx, 0.9, -5.9 - legA * 0.9, 3.9, 6.1, 1.95);
  ctx.fill();
  ctx.fillStyle = "rgba(110,95,80,.35)";
  ctx.fillRect(-4.2, -1.3 + legA * 0.9, 2.8, 0.7);
  ctx.fillRect(1.5, -1.3 - legA * 0.9, 2.8, 0.7);
}

function sideStripes(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.35;
  ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 6.3, -15.4);
    ctx.quadraticCurveTo(s * 3.6, -12, s * 5.6, -8.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 5.2, -6.6);
    ctx.quadraticCurveTo(s * 3.6, -5.8, s * 2.6, -6.6);
    ctx.stroke();
  }
}

function earsFront(ctx: CanvasRenderingContext2D) {
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 5.7, -28.6);
    ctx.lineTo(s * 9.3, -35.9);
    ctx.lineTo(s * 2.4, -31.2);
    ctx.closePath();
    ctx.fillStyle = FUR_D;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 6.1, -29.6);
    ctx.lineTo(s * 8.2, -34.1);
    ctx.lineTo(s * 4.0, -31.4);
    ctx.closePath();
    ctx.fillStyle = PINK;
    ctx.fill();
  }
}

function headStripeHints(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-1, -31);
  ctx.lineTo(-0.5, -27.6);
  ctx.moveTo(-4.4, -30);
  ctx.lineTo(-3.4, -27.4);
  ctx.moveTo(3.6, -30);
  ctx.lineTo(3, -27.4);
  ctx.moveTo(-8.6, -25.2);
  ctx.quadraticCurveTo(-7.4, -23.6, -7.6, -22);
  ctx.moveTo(8.6, -25.2);
  ctx.quadraticCurveTo(7.4, -23.6, 7.6, -22);
  ctx.stroke();
}

function faceFront(ctx: CanvasRenderingContext2D) {
  for (const s of [-1, 1]) {
    ell(ctx, s * 3.7, -24.5, 2.45, 2.85, "#cdd079");
    ell(ctx, s * 3.45, -24.5, 0.85, 2.3, "#2c2620");
    ell(ctx, s * 3.3 - 0.7, -25.7, 0.62, 0.7, "#ffffff");
    ctx.strokeStyle = "#4c453c";
    ctx.lineWidth = 1.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s * 6.1, -25.8);
    ctx.quadraticCurveTo(s * 3.7, -27.7, s * 1.3, -26.0);
    ctx.stroke();
  }
  ell(ctx, -1.9, -20.3, 2.5, 1.95, CREAM);
  ell(ctx, 1.9, -20.3, 2.5, 1.95, CREAM);
  ctx.beginPath();
  ctx.moveTo(-1, -21.8);
  ctx.quadraticCurveTo(0, -22.4, 1, -21.8);
  ctx.quadraticCurveTo(0.5, -20.8, 0, -20.7);
  ctx.quadraticCurveTo(-0.5, -20.8, -1, -21.8);
  ctx.closePath();
  ctx.fillStyle = PINK;
  ctx.fill();
  ctx.strokeStyle = "#6b4a3a";
  ctx.lineWidth = 0.75;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -20.7);
  ctx.lineTo(0, -19.9);
  ctx.moveTo(0, -19.9);
  ctx.quadraticCurveTo(-0.9, -19.1, -1.7, -19.6);
  ctx.moveTo(0, -19.9);
  ctx.quadraticCurveTo(0.9, -19.1, 1.7, -19.6);
  ctx.stroke();
  ell(ctx, -6.2, -21.1, 1.3, 0.8, "rgba(226,166,161,.45)");
  ell(ctx, 6.2, -21.1, 1.3, 0.8, "rgba(226,166,161,.45)");
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 0.55;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 3.4, -20.4);
    ctx.lineTo(s * 8.6, -21.6);
    ctx.moveTo(s * 3.4, -19.8);
    ctx.lineTo(s * 8.4, -18.8);
    ctx.stroke();
  }
}

function scarfArch(ctx: CanvasRenderingContext2D, x0: number, x1: number, yTop: number, yBase: number) {
  ctx.beginPath();
  ctx.moveTo(x0, yBase);
  ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.08, yTop + 0.4, 0, yTop);
  ctx.quadraticCurveTo(x1 - (x1 - x0) * 0.08, yTop + 0.4, x1, yBase);
  ctx.quadraticCurveTo((x0 + x1) / 2, yBase - 2.4, x0, yBase);
  ctx.closePath();
}

function scarfFront(ctx: CanvasRenderingContext2D) {
  scarfArch(ctx, -8.3, 8.3, -33.4, -23.6);
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.strokeStyle = "rgba(25,35,60,.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  scarfArch(ctx, -8.3, 8.3, -33.4, -23.6);
  ctx.clip();
  ctx.fillStyle = DOT;
  for (const [dx, dy, r] of [
    [-5.0, -28.7, 0.9],
    [-1.4, -30.8, 0.85],
    [2.6, -29.9, 0.9],
    [5.7, -27.8, 0.8],
    [0.2, -27.8, 0.75],
    [-7.0, -26.3, 0.7],
    [7.1, -26.1, 0.7],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ell(ctx, 0, -16.6, 1.85, 1.55, BLUE_D);
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(-0.8, -16.2);
  ctx.quadraticCurveTo(-2.7, -13.8, -3.5, -12.4);
  ctx.quadraticCurveTo(-1.5, -13.5, -0.2, -15.3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.8, -16.2);
  ctx.quadraticCurveTo(2.5, -13.6, 3.3, -12.2);
  ctx.quadraticCurveTo(1.5, -13.4, 0.2, -15.3);
  ctx.closePath();
  ctx.fill();
}

function drawMarusyaDown(ctx: CanvasRenderingContext2D, legA: number, sway: number) {
  tail(ctx, sway, 1);
  ctx.strokeStyle = "#8a5c38";
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(2.2, -14);
  ctx.lineTo(11.2, -34);
  ctx.stroke();
  bundle(ctx, 12.4, -36.6, 4.7, 0.25);
  frontLegs(ctx, legA);
  ell(ctx, 0, -11.4, 6.7, 7.7, furGrad(ctx, 0, -11.4, 7.7));
  ell(ctx, 0, -9.9, 4.2, 5.3, CREAM);
  sideStripes(ctx);
  ell(ctx, -6.3, -10.3, 2, 2.7, FUR, -0.2);
  ell(ctx, 4.4, -15.5, 2.2, 1.9, CREAM);
  earsFront(ctx);
  ell(ctx, 0, -23.6, 7.9, 7.4, furGrad(ctx, 0, -23.6, 7.7));
  headStripeHints(ctx);
  faceFront(ctx);
  scarfFront(ctx);
}

function drawMarusyaUp(ctx: CanvasRenderingContext2D, legA: number, sway: number) {
  tail(ctx, sway, -1);
  ctx.strokeStyle = "#8a5c38";
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2.2, -14);
  ctx.lineTo(-11.2, -34);
  ctx.stroke();
  bundle(ctx, -12.4, -36.6, 4.7, -0.25);
  frontLegs(ctx, legA);
  ell(ctx, 0, -11.4, 6.7, 7.7, furGrad(ctx, 0, -11.4, 7.7));
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";
  for (const yy of [-15, -11.5, -8]) {
    ctx.beginPath();
    ctx.moveTo(-4.6, yy);
    ctx.quadraticCurveTo(0, yy - 1.8, 4.6, yy);
    ctx.stroke();
  }
  ell(ctx, 6.3, -10.3, 2, 2.7, FUR, 0.2);
  earsFront(ctx);
  ell(ctx, 0, -23.6, 7.9, 7.4, furGrad(ctx, 0, -23.6, 7.7));
  headStripeHints(ctx);
  // платок, завязанный на затылке
  const backShape = () => {
    ctx.beginPath();
    ctx.moveTo(-8.5, -22.8);
    ctx.quadraticCurveTo(-7.8, -33.2, 0, -33.8);
    ctx.quadraticCurveTo(7.8, -33.2, 8.5, -22.8);
    ctx.quadraticCurveTo(4.2, -18.2, 0, -17.8);
    ctx.quadraticCurveTo(-4.2, -18.2, -8.5, -22.8);
    ctx.closePath();
  };
  backShape();
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.strokeStyle = "rgba(25,35,60,.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  backShape();
  ctx.clip();
  ctx.fillStyle = DOT;
  for (const [dx, dy, r] of [
    [-5.1, -27.8, 0.9],
    [-1.8, -30.7, 0.85],
    [2.9, -29.3, 0.9],
    [5.8, -27.0, 0.8],
    [0.4, -25.6, 0.8],
    [-6.2, -24.2, 0.65],
    [6.8, -24.0, 0.65],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ell(ctx, 0, -17.4, 1.85, 1.55, BLUE_D);
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(-0.8, -17.0);
  ctx.quadraticCurveTo(-2.3, -14.8, -3.0, -13.2);
  ctx.quadraticCurveTo(-1.2, -14.4, -0.2, -16.0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.8, -17.0);
  ctx.quadraticCurveTo(2.3, -14.8, 3.0, -13.2);
  ctx.quadraticCurveTo(1.2, -14.4, 0.2, -16.0);
  ctx.closePath();
  ctx.fill();
}

function drawMarusyaSide(ctx: CanvasRenderingContext2D, legA: number, sway: number) {
  tail(ctx, sway, 1);
  ctx.strokeStyle = "#8a5c38";
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0.5, -14.5);
  ctx.lineTo(10.5, -33);
  ctx.stroke();
  bundle(ctx, 11.8, -35.8, 4.7, 0.2);
  // задняя и передняя лапки
  ctx.fillStyle = "#e6dcc9";
  rr(ctx, 0.6 - legA * 0.9 - 1.9, -5.9, 3.8, 6, 1.9);
  ctx.fill();
  ctx.fillStyle = CREAM;
  rr(ctx, -2.6 + legA * 0.9 - 1.9, -5.9, 3.8, 6, 1.9);
  ctx.fill();
  ell(ctx, 0.4, -11.4, 6.2, 7.5, furGrad(ctx, 0.4, -11.4, 7.5));
  ell(ctx, -2.9, -10.4, 2.5, 4.6, CREAM);
  // полоски на спине
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.35;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(4.2, -15.4);
  ctx.quadraticCurveTo(5.6, -12, 4.6, -8.4);
  ctx.moveTo(2.6, -16.4);
  ctx.quadraticCurveTo(3.6, -13.6, 3, -11);
  ctx.stroke();
  ell(ctx, -1.8, -10.6, 2.05, 2.7, FUR, -0.1);
  // уши: дальнее, затем голова, затем ближнее
  ctx.beginPath();
  ctx.moveTo(2.4, -29.6);
  ctx.lineTo(5.6, -36);
  ctx.lineTo(7.2, -29.2);
  ctx.closePath();
  ctx.fillStyle = FUR_D;
  ctx.fill();
  ell(ctx, -1.6, -24.2, 8.5, 8, furGrad(ctx, -1.6, -24.2, 8.2));
  ctx.beginPath();
  ctx.moveTo(-7.2, -28.6);
  ctx.lineTo(-6.4, -36.2);
  ctx.lineTo(-1.2, -31.6);
  ctx.closePath();
  ctx.fillStyle = FUR_D;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6.4, -29.8);
  ctx.lineTo(-6.2, -34.4);
  ctx.lineTo(-3.2, -31.6);
  ctx.closePath();
  ctx.fillStyle = PINK;
  ctx.fill();
  // штрихи-полоски
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(0.2, -31);
  ctx.lineTo(0.8, -27.8);
  ctx.moveTo(3, -30);
  ctx.lineTo(3.4, -27.4);
  ctx.moveTo(6.4, -28.4);
  ctx.quadraticCurveTo(6.8, -26, 5.8, -24.4);
  ctx.stroke();
  // мордочка в профиль
  ell(ctx, -5.4, -24.4, 2.2, 2.8, "#cdd079");
  ell(ctx, -5.9, -24.4, 0.8, 2.25, "#2c2620");
  ell(ctx, -6.2, -25.5, 0.6, 0.65, "#ffffff");
  ctx.strokeStyle = "#4c453c";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-7.6, -25.8);
  ctx.quadraticCurveTo(-5.4, -27.6, -3.2, -26.2);
  ctx.stroke();
  ell(ctx, -6.9, -20.5, 2.8, 2.05, CREAM);
  ctx.beginPath();
  ctx.moveTo(-9.8, -21.9);
  ctx.quadraticCurveTo(-8.9, -22.4, -8.3, -21.9);
  ctx.quadraticCurveTo(-8.8, -20.8, -9.3, -20.7);
  ctx.quadraticCurveTo(-9.7, -20.9, -9.8, -21.9);
  ctx.closePath();
  ctx.fillStyle = PINK;
  ctx.fill();
  ctx.strokeStyle = "#6b4a3a";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(-9.2, -20.7);
  ctx.quadraticCurveTo(-9, -19.8, -10, -19.4);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(-9.2, -20.6);
  ctx.lineTo(-13.6, -21.8);
  ctx.moveTo(-9.2, -20.2);
  ctx.lineTo(-13.2, -19.2);
  ctx.stroke();
  ell(ctx, -4.6, -21.2, 1.3, 0.8, "rgba(226,166,161,.4)");
  // платок
  ctx.beginPath();
  ctx.moveTo(-10.2, -24.4);
  ctx.quadraticCurveTo(-9.2, -34.2, -0.4, -34.7);
  ctx.quadraticCurveTo(8.2, -34, 8.4, -24.8);
  ctx.quadraticCurveTo(-2, -27.4, -10.2, -24.4);
  ctx.closePath();
  ctx.fillStyle = BLUE;
  ctx.fill();
  ctx.strokeStyle = "rgba(25,35,60,.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10.2, -24.4);
  ctx.quadraticCurveTo(-9.2, -34.2, -0.4, -34.7);
  ctx.quadraticCurveTo(8.2, -34, 8.4, -24.8);
  ctx.quadraticCurveTo(-2, -27.4, -10.2, -24.4);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = DOT;
  for (const [dx, dy, r] of [
    [-6.2, -29.6, 0.95],
    [-2.6, -31.6, 0.9],
    [2.2, -31.2, 0.95],
    [6.2, -28.4, 0.85],
    [-0.2, -28.4, 0.8],
    [-8.4, -27.1, 0.7],
    [6.8, -26.6, 0.7],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ell(ctx, -7.4, -18.8, 1.9, 1.6, BLUE_D);
  ctx.fillStyle = BLUE;
  ctx.beginPath();
  ctx.moveTo(-7.8, -18.2);
  ctx.quadraticCurveTo(-9.6, -15.8, -10.8, -14.2);
  ctx.quadraticCurveTo(-8.6, -15.4, -7.2, -17.4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6.8, -18.4);
  ctx.quadraticCurveTo(-6.6, -15.6, -6.4, -13.8);
  ctx.quadraticCurveTo(-7.8, -15.6, -7.8, -17.6);
  ctx.closePath();
  ctx.fill();
}

export function drawMarusya(ctx: CanvasRenderingContext2D, cx: number, baseY: number, dir: Dir, walk: number, time: number) {
  const step = Math.abs(Math.sin(walk * Math.PI));
  const hop = step * 1.25;
  const legA = Math.sin(walk * Math.PI * 2) * 1.25;
  const sway = Math.sin(time * 2.1 + 0.6) * 1.8;
  ctx.save();
  ctx.translate(cx, baseY);
  shadow(ctx, 0, -0.4, 10.5 - hop * 0.8, 3.4 - hop * 0.2, 0.22);
  ctx.translate(0, -hop);
  if (dir === "down") drawMarusyaDown(ctx, legA, sway);
  else if (dir === "up") drawMarusyaUp(ctx, legA, sway);
  else if (dir === "left") drawMarusyaSide(ctx, legA, sway);
  else {
    ctx.scale(-1, 1);
    drawMarusyaSide(ctx, legA, sway);
  }
  ctx.restore();
}

/* ─────────────── NPC ─────────────── */

function drawSquirrel(ctx: CanvasRenderingContext2D, time: number) {
  const bob = Math.sin(time * 2.2) * 0.6;
  ctx.translate(0, bob);
  shadow(ctx, 0, 0.4, 8, 2.8, 0.2);
  // пушистый хвост
  ctx.beginPath();
  ctx.moveTo(2, -9);
  ctx.bezierCurveTo(9, -7, 15, -12, 13, -20);
  ctx.bezierCurveTo(11.6, -26, 6.6, -26, 6, -20);
  ctx.bezierCurveTo(5.2, -16, 5.6, -12, 2.6, -9.4);
  ctx.closePath();
  ctx.fillStyle = "#b5643f";
  ctx.fill();
  ell(ctx, 10.2, -19, 2.2, 4, "rgba(224,160,120,.5)", 0.3);
  // тельце
  ell(ctx, 0, -9.6, 5.4, 7.2, radial(ctx, -1.8, -12, 2, 9, [
    [0, "#d3855a"],
    [1, "#a95a36"],
  ]));
  ell(ctx, -0.9, -8.6, 3.2, 4.8, "#f0dabd");
  // головка
  ctx.beginPath();
  ctx.moveTo(-4, -21.8);
  ctx.lineTo(-4.6, -26.4);
  ctx.lineTo(-1.4, -23.6);
  ctx.closePath();
  ctx.fillStyle = "#b5643f";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1.2, -23.4);
  ctx.lineTo(3.2, -27.2);
  ctx.lineTo(4, -22.8);
  ctx.closePath();
  ctx.fill();
  ell(ctx, -0.8, -17.8, 5.8, 5.4, radial(ctx, -2.4, -19.8, 1, 7, [
    [0, "#d3855a"],
    [1, "#b0623c"],
  ]));
  ell(ctx, -3.6, -17.6, 2.7, 2.3, "#f6e6cd");
  ell(ctx, -1.6, -19.2, 1.25, 1.45, "#2c231c");
  ell(ctx, -2, -19.7, 0.45, 0.45, "#ffffff");
  ell(ctx, -5.6, -17.2, 0.95, 0.75, "#4a2f22");
  // лапки с жёлудем
  ell(ctx, -3.4, -10.4, 1.9, 1.5, "#c97b50");
  ell(ctx, -4.8, -10.6, 1.7, 2, "#b98a4a");
  ell(ctx, -4.8, -12.2, 1.9, 1, "#7d5a3a");
  ctx.fillStyle = "#c97b50";
  rr(ctx, 1.8, -6.4, 3.2, 6, 1.6);
  ctx.fill();
}

function drawHedgehogBody(ctx: CanvasRenderingContext2D, time: number, npc: boolean) {
  const bob = Math.sin(time * 2 + 0.4) * 0.5;
  ctx.translate(0, bob);
  shadow(ctx, 0, 0.4, 11, 3.4, 0.2);
  // иголки
  for (let k = -5; k <= 5; k += 1) {
    const a = -0.95 + (k + 5) * 0.19;
    const bx = Math.sin(a) * 10.2;
    const byy = -6.4 - Math.cos(a) * 8.6;
    const tx = Math.sin(a) * 15.4;
    const ty = -6.4 - Math.cos(a) * 14.6;
    ctx.beginPath();
    ctx.moveTo(bx - 2.1, byy + 1.6);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx + 2.1, byy + 1.6);
    ctx.closePath();
    ctx.fillStyle = k % 2 === 0 ? "#5f452f" : "#77583a";
    ctx.fill();
  }
  ell(ctx, 0, -8.2, 11.2, 8.6, "#6f5238");
  ell(ctx, 0, -6.4, 7, 5.9, "#e6cba9");
  ell(ctx, 0, -5.4, 3.2, 2.4, "#3a2c22");
  for (const s of [-1, 1]) {
    ell(ctx, s * 2.8, -8.4, 0.8, 0.95, "#2c231c");
    if (npc) {
      ctx.strokeStyle = "#c9a24a";
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(s * 2.8, -8.4, 2.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ell(ctx, s * 4.9, -3.8, 2.2, 1.3, "#d9a78c");
  }
  if (npc) {
    ctx.beginPath();
    ctx.moveTo(-2.8, -8.3);
    ctx.quadraticCurveTo(0, -8.9, 2.8, -8.3);
    ctx.strokeStyle = "#c9a24a";
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = "#b5533c";
    rr(ctx, -5.4, -2.4, 10.8, 2.4, 1.2);
    ctx.fill();
  } else {
    ctx.strokeStyle = "#6b4a3a";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-1.4, -5.4);
    ctx.quadraticCurveTo(0, -4.6, 1.4, -5.4);
    ctx.stroke();
  }
}

export function drawNpc(ctx: CanvasRenderingContext2D, npc: NpcId, cx: number, baseY: number, time: number) {
  ctx.save();
  ctx.translate(cx, baseY);
  if (npc === "hedgehog") drawHedgehogBody(ctx, time, true);
  else drawSquirrel(ctx, time);
  ctx.restore();
}

/* ─────────────── противники ─────────────── */

function eMagpie(ctx: CanvasRenderingContext2D, time: number) {
  const bob = Math.sin(time * 3.2) * 0.7;
  const flap = Math.sin(time * 9) * 0.6;
  shadow(ctx, 0, 0.4, 8, 2.8, 0.2);
  ctx.translate(0, bob);
  ctx.strokeStyle = "#25232e";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(3, -6.4);
  ctx.quadraticCurveTo(10, -6, 14.4, -10);
  ctx.moveTo(3, -5.4);
  ctx.quadraticCurveTo(9.4, -4, 13.4, -6.6);
  ctx.stroke();
  ell(ctx, 0, -8, 5.6, 6.8, radial(ctx, -1.6, -10.2, 1, 8, [
    [0, "#454356"],
    [1, "#26242f"],
  ]));
  ell(ctx, 0.9, -7.2, 3.2, 4.6, "#ece8e0");
  ctx.save();
  ctx.translate(-2.6, -9.6);
  ctx.rotate(0.25 + flap * 0.25);
  ell(ctx, 0, 0, 2.6, 4.6, "#35333f");
  ell(ctx, -0.7, -0.6, 1, 2.8, "rgba(150,150,175,.3)");
  ctx.restore();
  ell(ctx, 2, -15.6, 4.3, 3.9, "#2b2935");
  ell(ctx, 3.2, -14.6, 2.2, 1.8, "#f1eee8");
  ctx.beginPath();
  ctx.moveTo(5.7, -15.6);
  ctx.lineTo(9.6, -14.8);
  ctx.lineTo(5.8, -13.8);
  ctx.closePath();
  ctx.fillStyle = "#e2a13b";
  ctx.fill();
  ell(ctx, 3.3, -16.4, 1.05, 1.15, "#16151c");
  ell(ctx, 3, -16.9, 0.4, 0.4, "#ffffff");
  ctx.strokeStyle = "#b98a4a";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-1.4, -1.6);
  ctx.lineTo(-1.4, 0);
  ctx.moveTo(1.6, -1.6);
  ctx.lineTo(1.6, 0);
  ctx.stroke();
}

function eFrog(ctx: CanvasRenderingContext2D, time: number) {
  const puff = Math.sin(time * 2.6) * 0.5;
  shadow(ctx, 0, 0.4, 10, 3.2, 0.2);
  ctx.translate(0, -Math.max(0, puff) * 0.7);
  ell(ctx, -8.4, -2.4, 4, 2.6, "#6d9450");
  ell(ctx, 8.4, -2.4, 4, 2.6, "#6d9450");
  ell(ctx, 0, -7.4 + puff * 0.3, 8.8, 7, radial(ctx, -2.6, -10.4, 1, 10, [
    [0, "#9cc072"],
    [1, "#6d9450"],
  ]));
  ell(ctx, 0, -5 + puff * 0.3, 5.6, 3.8, "#d2e0a4");
  for (const s of [-1, 1]) {
    ell(ctx, s * 4.6, -13.6 + puff * 0.4, 3.5, 3.3, "#7da35a");
    ell(ctx, s * 4.6, -13.8 + puff * 0.4, 2.4, 2.5, "#f6f3e4");
    ell(ctx, s * 4.9, -13.8 + puff * 0.4, 1.1, 1.5, "#231f1a");
    ell(ctx, s * 4.4, -14.4 + puff * 0.4, 0.45, 0.45, "#ffffff");
  }
  ctx.strokeStyle = "#3f5630";
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4.6, -7.6);
  ctx.quadraticCurveTo(0, -5.6, 4.6, -7.6);
  ctx.stroke();
  ell(ctx, -2.4, -9.4, 0.9, 0.5, "rgba(60,80,40,.35)");
  ell(ctx, 2.4, -9.4, 0.9, 0.5, "rgba(60,80,40,.35)");
}

function eBat(ctx: CanvasRenderingContext2D, time: number) {
  const flap = Math.sin(time * 10);
  const bob = Math.sin(time * 3.4) * 1.1;
  shadow(ctx, 0, 0.2, 6.6, 2.2, 0.16);
  ctx.translate(0, -6 + bob);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 2.2, -3);
    ctx.quadraticCurveTo(s * 8, -9 - flap * 4, s * 14, -5 - flap * 5);
    ctx.quadraticCurveTo(s * 11, -1.6, s * 10, 1.6);
    ctx.quadraticCurveTo(s * 6.4, -1.2, s * 2.4, 2);
    ctx.closePath();
    ctx.fillStyle = "#4c4264";
    ctx.fill();
    ctx.strokeStyle = "rgba(190,170,230,.22)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(s * 4, -2.4);
    ctx.quadraticCurveTo(s * 8.4, -6 - flap * 3, s * 12, -4.4 - flap * 4);
    ctx.stroke();
  }
  ell(ctx, 0, 0, 4.4, 5.8, radial(ctx, -1.4, -2, 0.5, 7, [
    [0, "#5d5178"],
    [1, "#3a3350"],
  ]));
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 4.2, -4.2);
    ctx.lineTo(s * 5.2, -9.6);
    ctx.lineTo(s * 1.2, -5.2);
    ctx.closePath();
    ctx.fillStyle = "#3a3350";
    ctx.fill();
    ell(ctx, s * 1.8, -1.6, 1.05, 1.1, "#f0d27a");
    ell(ctx, s * 1.8, -1.6, 0.45, 0.7, "#2a2016");
  }
  ctx.fillStyle = "#f7f3e8";
  ctx.beginPath();
  ctx.moveTo(-1.8, 1.4);
  ctx.lineTo(-1.1, 3.2);
  ctx.lineTo(-0.4, 1.4);
  ctx.moveTo(0.4, 1.4);
  ctx.lineTo(1.1, 3.2);
  ctx.lineTo(1.8, 1.4);
  ctx.fill();
}

function eMole(ctx: CanvasRenderingContext2D, time: number) {
  const bob = Math.sin(time * 2.4) * 0.5;
  shadow(ctx, 0, 0.4, 11, 3.4, 0.2);
  ctx.translate(0, bob);
  for (const s of [-1, 1]) {
    ell(ctx, s * 9.4, -3.4, 3.9, 2.9, "#a67f65");
    for (let k = 0; k < 3; k += 1) {
      ctx.strokeStyle = "#f3e3ce";
      ctx.lineWidth = 0.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s * (8 + k * 1.6), -2.2);
      ctx.lineTo(s * (7.2 + k * 1.6), 0);
      ctx.stroke();
    }
  }
  ell(ctx, 0, -9.2, 9.6, 8.6, radial(ctx, -2.8, -12.6, 1.5, 11, [
    [0, "#6d5a50"],
    [1, "#3b302a"],
  ]));
  ell(ctx, 0, -6.4, 5.6, 5.2, "#5a4a41");
  ell(ctx, 0, -11.2, 3.3, 2.7, "#dba79e");
  ell(ctx, -0.9, -11.2, 0.6, 0.9, "#3b2a24");
  ell(ctx, 0.9, -11.2, 0.6, 0.9, "#3b2a24");
  ctx.strokeStyle = "#2a211c";
  ctx.lineWidth = 0.9;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 4.4, -14.4);
    ctx.quadraticCurveTo(s * 5.8, -15, s * 6.8, -14.2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,.16)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5.4, -13.4);
  ctx.quadraticCurveTo(-7.6, -10, -6.6, -5.4);
  ctx.stroke();
}

function eBadger(ctx: CanvasRenderingContext2D, time: number) {
  const breathe = Math.sin(time * 1.8) * 0.7;
  shadow(ctx, 0, 1, 16, 5, 0.24);
  ctx.translate(0, breathe * 0.4);
  for (const s of [-1, 1]) {
    ell(ctx, s * 5.4, -1.4, 4.2, 2.3, "#39332d");
    ell(ctx, s * 10.6, -9.4, 3.4, 4.8, "#4c4640", s * 0.2);
    ctx.strokeStyle = "#e8dfcb";
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath();
      ctx.moveTo(s * (10 + k * 1.1), -5.8);
      ctx.lineTo(s * (10.4 + k * 1.2), -3.6);
      ctx.stroke();
    }
  }
  ell(ctx, 0, -12.2, 12.4, 11.2, radial(ctx, -3.6, -17, 2, 15, [
    [0, "#9d978f"],
    [1, "#55504a"],
  ]));
  ell(ctx, 0, -12.6, 6.8, 7.2, "#dcd5ca");
  ell(ctx, 0, -21.8, 9.2, 7.8, radial(ctx, -2.8, -24.6, 1.5, 10, [
    [0, "#f1ece2"],
    [1, "#d2cabd"],
  ]));
  for (const s of [-1, 1]) {
    ell(ctx, s * 7.4, -27, 3, 3, "#77716a");
    ell(ctx, s * 7.4, -27, 1.5, 1.5, "#b8a8a0");
    ctx.beginPath();
    ctx.moveTo(s * 7.2, -26.2);
    ctx.quadraticCurveTo(s * 5.6, -21.4, s * 2.2, -17.6);
    ctx.quadraticCurveTo(s * 4.2, -22.6, s * 4.4, -27);
    ctx.quadraticCurveTo(s * 5.8, -28.4, s * 7.2, -26.2);
    ctx.closePath();
    ctx.fillStyle = "#2f2b27";
    ctx.fill();
  }
  ell(ctx, 0, -20.4, 3, 2.2, "#2a2520");
  ell(ctx, -0.9, -20.8, 0.5, 0.5, "#d9b6a6");
  ctx.strokeStyle = "#2a2520";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1.2, -17.6);
  ctx.quadraticCurveTo(0, -16.4, 1.2, -17.6);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ell(ctx, s * 3.6, -24.2, 2.1, 2.1, "#f6f1e6");
    ell(ctx, s * 3.2, -24.2, 1.05, 1.2, "#2a211c");
    ctx.strokeStyle = "#3c342d";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(s * 6.4, -27);
    ctx.lineTo(s * 1.6, -25.4);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,.2)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-8.4, -18.4);
  ctx.quadraticCurveTo(-10.4, -13.4, -8.6, -8.4);
  ctx.stroke();
}

export function drawEnemy(ctx: CanvasRenderingContext2D, kind: EnemyKind, cx: number, baseY: number, time: number, moving: boolean) {
  ctx.save();
  ctx.translate(cx, baseY);
  if (kind === "badger") ctx.scale(1.02, 1.02);
  else if (kind === "bat" && moving) ctx.translate(0, -1.4);
  switch (kind) {
    case "magpie":
      eMagpie(ctx, time);
      break;
    case "hedgehog":
      drawHedgehogBody(ctx, time, false);
      break;
    case "frog":
      eFrog(ctx, time);
      break;
    case "bat":
      eBat(ctx, time);
      break;
    case "mole":
      eMole(ctx, time);
      break;
    case "badger":
      eBadger(ctx, time);
      break;
    default:
      break;
  }
  ctx.restore();
}

/* тень для существ, которых рисует движок отдельно */
export function drawSpriteShadow(ctx: CanvasRenderingContext2D, cx: number, baseY: number, rx: number, ry: number) {
  shadow(ctx, cx, baseY, rx, ry, 0.2);
}
