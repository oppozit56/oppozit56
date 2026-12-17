/* Генерация мира: открытая Лесная округа, лабиринт из кустов и три яруса Каменных нор. */

import { SIGN_TEXTS } from "./content";
import type { ChestId, ChestId as Chest, Dir, EnemyKind, EnemySpawn, MapEntity, RpgMap } from "./types";

export const TS = 24;

export const T = {
  GRASS: 0,
  PATH: 1,
  SAND: 2,
  WATER: 3,
  BRIDGE: 4,
  FLOOR: 5,
  WALL: 6,
  ROCK: 7,
  CLEARING: 8,
} as const;

export const O = {
  PINE: 1,
  OAK: 2,
  BUSH: 3,
  ROCK: 4,
  HEDGE: 5,
  SIGN: 6,
  STUMP: 7,
  TORCH: 8,
  STATUE: 9,
  VEIL: 10,
} as const;

export const D = {
  FLOWER: 1,
  TUFT: 2,
  MUSHROOM: 3,
  PEBBLE: 4,
  REED: 5,
  CRACK: 6,
  MOSS: 7,
  STARFLOWER: 8,
} as const;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS4: [number, number][] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];

class Builder {
  readonly w: number;
  readonly h: number;
  ground: Uint8Array;
  deco: Uint8Array;
  objs: Uint8Array;
  solid: Uint8Array;
  reserved: Uint8Array;
  entities: MapEntity[] = [];
  enemies: EnemySpawn[] = [];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.ground = new Uint8Array(n);
    this.deco = new Uint8Array(n);
    this.objs = new Uint8Array(n);
    this.solid = new Uint8Array(n);
    this.reserved = new Uint8Array(n);
  }

  idx(x: number, y: number) {
    return y * this.w + x;
  }

  inb(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  groundAt(x: number, y: number) {
    return this.inb(x, y) ? this.ground[this.idx(x, y)] : T.WALL;
  }

  objAt(x: number, y: number) {
    return this.inb(x, y) ? this.objs[this.idx(x, y)] : 0;
  }

  setGround(x: number, y: number, t: number) {
    if (this.inb(x, y)) this.ground[this.idx(x, y)] = t;
  }

  fillGround(x0: number, y0: number, x1: number, y1: number, t: number) {
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) this.setGround(x, y, t);
  }

  carve(x: number, y: number) {
    if (!this.inb(x, y)) return;
    const i = this.idx(x, y);
    this.ground[i] = T.FLOOR;
    this.solid[i] = 0;
    this.objs[i] = 0;
  }

  setObj(x: number, y: number, o: number, isSolid = true) {
    if (!this.inb(x, y)) return;
    const i = this.idx(x, y);
    this.objs[i] = o;
    if (isSolid) this.solid[i] = 1;
    else if (o === 0) this.solid[i] = 0;
  }

  setDeco(x: number, y: number, d: number) {
    if (this.inb(x, y)) this.deco[this.idx(x, y)] = d;
  }

  block(x: number, y: number, v = 1) {
    if (this.inb(x, y)) this.solid[this.idx(x, y)] = v;
  }

  reserve(x: number, y: number, r = 1) {
    for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
      if (this.inb(x + dx, y + dy)) this.reserved[this.idx(x + dx, y + dy)] = 1;
    }
  }

  reserveRect(x0: number, y0: number, x1: number, y1: number) {
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
      if (this.inb(x, y)) this.reserved[this.idx(x, y)] = 1;
    }
  }
}

/* ─────────────── вспомогательные алгоритмы ─────────────── */

function bfsTiles(b: Builder, sx: number, sy: number, pass: (i: number) => boolean): Int32Array {
  const n = b.w * b.h;
  const dist = new Int32Array(n);
  dist.fill(-1);
  const start = b.idx(sx, sy);
  if (!pass(start)) return dist;
  const queue: number[] = [start];
  dist[start] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const i = queue[head];
    const x = i % b.w;
    const y = (i - x) / b.w;
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx;
      const ny = y + dy;
      if (!b.inb(nx, ny)) continue;
      const j = b.idx(nx, ny);
      if (dist[j] !== -1 || !pass(j)) continue;
      dist[j] = dist[i] + 1;
      queue.push(j);
    }
  }
  return dist;
}

function paintPaths(b: Builder, paths: [number, number][][], rng: () => number) {
  for (const pts of paths) {
    for (let p = 0; p < pts.length - 1; p += 1) {
      const [x0, y0] = pts[p];
      const [x1, y1] = pts[p + 1];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let s = 0; s <= steps; s += 1) {
        const x = Math.round(x0 + ((x1 - x0) * s) / steps);
        const y = Math.round(y0 + ((y1 - y0) * s) / steps);
        if (!b.inb(x, y)) continue;
        const i = b.idx(x, y);
        const g = b.ground[i];
        if (g !== T.GRASS && g !== T.ROCK && g !== T.SAND) continue;
        if (g !== T.SAND) b.ground[i] = T.PATH;
        b.solid[i] = 0;
        b.objs[i] = 0;
        b.deco[i] = 0;
        b.reserve(x, y, 0);
      }
      // иногда тропинка чуть расширяется — так она выглядит живее
      if (rng() < 0.3) {
        const mx = Math.round((x0 + x1) / 2);
        const my = Math.round((y0 + y1) / 2);
        const ey = my + 1;
        if (b.inb(mx, ey) && b.groundAt(mx, ey) === T.GRASS) {
          const j = b.idx(mx, ey);
          b.ground[j] = T.PATH;
          b.objs[j] = 0;
          b.reserve(mx, ey, 0);
        }
      }
    }
  }
}

function findOpenNear(
  b: Builder,
  sx: number,
  sy: number,
  radius: number,
  reachable?: Int32Array
): { x: number; y: number } {
  const taken = new Set<number>(b.entities.map((e) => b.idx(e.x, e.y)));
  for (let r = 0; r <= radius; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = sx + dx;
      const y = sy + dy;
      if (!b.inb(x, y)) continue;
      const i = b.idx(x, y);
      const g = b.ground[i];
      if (b.solid[i] || taken.has(i)) continue;
      if (reachable && reachable[i] < 0) continue;
      if (g !== T.GRASS && g !== T.ROCK && g !== T.PATH && g !== T.CLEARING) continue;
      return { x, y };
    }
  }
  return { x: sx, y: sy };
}

function mazeFarthest(b: Builder, mx: number, my: number, mw: number, mh: number, ex: number, ey: number) {
  const n = mw * mh;
  const dist = new Int32Array(n);
  dist.fill(-1);
  const start = ey * mw + ex;
  dist[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const c = queue[head];
    const lx = c % mw;
    const ly = (c - lx) / mw;
    for (const [dx, dy] of DIRS4) {
      const nx = lx + dx;
      const ny = ly + dy;
      if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
      const k = ny * mw + nx;
      if (dist[k] !== -1 || b.solid[b.idx(mx + nx, my + ny)]) continue;
      dist[k] = dist[c] + 1;
      queue.push(k);
    }
  }
  let best = start;
  for (let k = 0; k < n; k += 1) if (dist[k] > dist[best]) best = k;
  return { x: best % mw, y: Math.floor(best / mw) };
}

/* ─────────────── Лесная округа ─────────────── */

function buildOverworld(caveTarget: { x: number; y: number }): RpgMap {
  const rng = mulberry32(20240517);
  const w = 64;
  const h = 44;
  const b = new Builder(w, h);
  b.fillGround(0, 0, w - 1, h - 1, T.GRASS);

  // Туманный ручей: вода, песчаные берега, мост
  for (let y = 0; y < h; y += 1) {
    for (let x = 48; x <= 50; x += 1) {
      b.setGround(x, y, T.WATER);
      b.block(x, y, 1);
    }
    b.setGround(47, y, T.SAND);
    b.setGround(51, y, T.SAND);
  }
  for (let x = 48; x <= 50; x += 1) {
    b.setGround(x, 35, T.BRIDGE);
    b.block(x, 35, 0);
  }

  // Пруд на опушке
  for (let y = 38; y <= 40; y += 1) for (let x = 17; x <= 19; x += 1) {
    b.setGround(x, y, T.WATER);
    b.block(x, y, 1);
  }
  for (let y = 37; y <= 41; y += 1) for (let x = 16; x <= 20; x += 1) {
    if (b.groundAt(x, y) === T.GRASS) b.setGround(x, y, T.SAND);
  }

  // Каменистый восточный берег
  for (let y = 2; y < h - 2; y += 1) for (let x = 52; x < w - 2; x += 1) {
    if (b.groundAt(x, y) !== T.GRASS) continue;
    const n = Math.sin(x * 1.31 + y * 2.07) * 0.5 + Math.sin(x * 0.57 - y * 1.13 + 1.2) * 0.5;
    if (n > 0.18) b.setGround(x, y, T.ROCK);
  }

  const paths: [number, number][][] = [
    [
      [8, 35],
      [13, 35],
      [22, 36],
      [30, 36],
      [38, 35],
      [46, 35],
      [51, 35],
      [55, 35],
      [57, 32],
      [57, 26],
      [55, 22],
      [55, 20],
    ],
    [
      [30, 36],
      [33, 34],
      [33, 26],
    ],
    [
      [33, 28],
      [23, 28],
      [23, 12],
      [33, 12],
    ],
    [
      [57, 32],
      [60, 33],
    ],
  ];
  paintPaths(b, paths, rng);

  // Звёздная поляна
  const ccx = 33.5;
  const ccy = 7.5;
  for (let y = 1; y <= 14; y += 1) for (let x = 25; x <= 42; x += 1) {
    const d = Math.hypot(x + 0.5 - ccx, y + 0.5 - ccy);
    if (d <= 4.55) {
      b.setGround(x, y, T.CLEARING);
      b.block(x, y, 0);
      b.setObj(x, y, 0, false);
      b.setDeco(x, y, 0);
    } else if (d <= 6.15 && b.groundAt(x, y) === T.GRASS && !(x === 33 && y >= 11 && y <= 13)) {
      b.setObj(x, y, O.PINE, true);
    }
  }
  b.setObj(33, 11, O.VEIL, true);
  for (const [sx, sy] of [
    [30, 5],
    [36, 5],
    [29, 8],
    [37, 8],
    [31, 11],
    [35, 11],
  ]) {
    b.setObj(sx, sy, O.STATUE, true);
  }
  b.block(33, 7, 1);
  b.reserveRect(25, 1, 42, 14);

  // Зелёный лабиринт: живые изгороди 19 × 13
  const MX = 24;
  const MY = 13;
  const MW = 19;
  const MH = 13;
  const CW = 9;
  const CH = 6;
  for (let y = MY; y < MY + MH; y += 1) for (let x = MX; x < MX + MW; x += 1) {
    b.setGround(x, y, T.GRASS);
    b.block(x, y, 0);
    b.setDeco(x, y, 0);
    b.setObj(x, y, O.HEDGE, true);
  }
  const visited = new Uint8Array(CW * CH);
  const stack: [number, number][] = [[0, 0]];
  visited[0] = 1;
  b.setObj(MX + 1, MY + 1, 0, false);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options: [number, number][] = [];
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < CW && ny < CH && !visited[ny * CW + nx]) options.push([dx, dy]);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    const nx = cx + dx;
    const ny = cy + dy;
    b.setObj(MX + (cx + 0.5) * 2 + dx, MY + (cy + 0.5) * 2 + dy, 0, false);
    b.setObj(MX + nx * 2 + 1, MY + ny * 2 + 1, 0, false);
    visited[ny * CW + nx] = 1;
    stack.push([nx, ny]);
  }
  // немного петель, чтобы в лабиринте можно было заблудиться по-настоящему
  for (let ly = 1; ly < MH - 1; ly += 1) for (let lx = 1; lx < MW - 1; lx += 1) {
    const vertical = lx % 2 === 0 && ly % 2 === 1;
    const horizontal = lx % 2 === 1 && ly % 2 === 0;
    if ((vertical || horizontal) && b.objAt(MX + lx, MY + ly) === O.HEDGE && rng() < 0.14) {
      b.setObj(MX + lx, MY + ly, 0, false);
    }
  }
  const entrance = { x: 9, y: 12 };
  b.setObj(MX + entrance.x, MY + entrance.y, 0, false);
  const far = mazeFarthest(b, MX, MY, MW, MH, entrance.x, entrance.y);
  const chestMaze = { x: MX + far.x, y: MY + far.y };
  b.entities.push({ id: "chest-maze", kind: "chest", chest: "chest-maze", x: chestMaze.x, y: chestMaze.y });
  b.block(chestMaze.x, chestMaze.y, 1);

  // Полянки и площадки, где не растут деревья
  const clearings: [number, number, number, number][] = [
    [4, 29, 13, 37],
    [13, 34, 17, 38],
    [24, 36, 30, 39],
    [31, 30, 36, 36],
    [45, 33, 47, 36],
    [46, 33, 52, 37],
    [54, 27, 58, 30],
    [58, 31, 62, 35],
    [53, 18, 57, 22],
    [23, 12, 43, 26],
  ];
  clearings.forEach(([x0, y0, x1, y1]) => b.reserveRect(x0, y0, x1, y1));

  // Лес, рощи и камни
  const inMeadow = (x: number, y: number) => x <= 21 && y >= 27;
  const inEast = (x: number) => x >= 51;
  for (let y = 2; y < h - 2; y += 1) for (let x = 2; x < w - 2; x += 1) {
    const i = b.idx(x, y);
    if (b.reserved[i] || b.objs[i] !== 0) continue;
    const g = b.ground[i];
    if (g !== T.GRASS && g !== T.ROCK) continue;
    const roll = rng();
    let obj = 0;
    if (inEast(x)) {
      if (g === T.GRASS) {
        if (roll < 0.24) obj = O.PINE;
        else if (roll < 0.28) obj = O.OAK;
        else if (roll < 0.36) obj = O.ROCK;
        else if (roll < 0.395) obj = O.BUSH;
      } else if (roll < 0.2) obj = O.ROCK;
    } else if (inMeadow(x, y)) {
      if (roll < 0.03) obj = O.OAK;
      else if (roll < 0.055) obj = O.BUSH;
      else if (roll < 0.065) obj = O.STUMP;
    } else {
      if (roll < 0.38) obj = O.PINE;
      else if (roll < 0.44) obj = O.OAK;
      else if (roll < 0.49) obj = O.BUSH;
      else if (roll < 0.51) obj = O.ROCK;
      else if (roll < 0.52) obj = O.STUMP;
    }
    if (obj) b.setObj(x, y, obj, true);
  }
  // Лесная рама по краям карты
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (x > 1 && x < w - 2 && y > 1 && y < h - 2) continue;
    const i = b.idx(x, y);
    if (b.objs[i] !== 0 || b.reserved[i]) continue;
    if (b.ground[i] !== T.GRASS && b.ground[i] !== T.ROCK) continue;
    b.setObj(x, y, y < 20 && (x + y) % 3 === 0 ? O.ROCK : O.PINE, true);
  }
  // Трава, цветы, грибы и камешки
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = b.idx(x, y);
    if (b.reserved[i] || b.objs[i] !== 0 || b.deco[i] !== 0) continue;
    const g = b.ground[i];
    if (g !== T.GRASS && g !== T.ROCK && g !== T.CLEARING) continue;
    const roll = rng();
    let d = 0;
    if (g === T.CLEARING) {
      if (roll < 0.34) d = D.STARFLOWER;
      else if (roll < 0.55) d = D.TUFT;
    } else if (inEast(x) || g === T.ROCK) {
      if (roll < 0.05) d = D.PEBBLE;
      else if (roll < 0.13) d = D.TUFT;
    } else if (inMeadow(x, y)) {
      if (roll < 0.1) d = D.FLOWER;
      else if (roll < 0.3) d = D.TUFT;
      else if (roll < 0.33) d = D.PEBBLE;
    } else {
      if (roll < 0.19) d = D.TUFT;
      else if (roll < 0.24) d = D.MUSHROOM;
      else if (roll < 0.255) d = D.FLOWER;
      else if (roll < 0.28) d = D.PEBBLE;
    }
    if (d) b.setDeco(x, y, d);
  }

  // Домик, сущности и подсказки
  for (let y = 31; y <= 33; y += 1) for (let x = 7; x <= 10; x += 1) b.block(x, y, 1);
  const entityList: MapEntity[] = [
    { id: "house", kind: "deco", art: "house", x: 7, y: 31, dw: 4, dh: 3 },
    { id: "home", kind: "fire", x: 8, y: 34, label: "Домик Маруси", hidden: true },
    { id: "chest-home", kind: "chest", chest: "chest-home", x: 5, y: 31 },
    { id: "sign-home", kind: "sign", x: 11, y: 34, text: SIGN_TEXTS["sign-home"] },
    { id: "npc-hedgehog", kind: "npc", npc: "hedgehog", x: 16, y: 36 },
    { id: "npc-squirrel", kind: "npc", npc: "squirrel", x: 34, y: 33 },
    { id: "sign-maze", kind: "sign", x: 34, y: 31, text: SIGN_TEXTS["sign-maze"] },
    { id: "chest-forest", kind: "chest", chest: "chest-forest", x: 26, y: 37 },
    { id: "fire-forest", kind: "fire", x: 28, y: 37, label: "Лесной костёр", wild: true },
    { id: "sign-brook", kind: "sign", x: 46, y: 34, text: SIGN_TEXTS["sign-brook"] },
    { id: "fire-east", kind: "fire", x: 56, y: 28, label: "Костёр у ручья", wild: true },
    { id: "chest-east", kind: "chest", chest: "chest-east", x: 61, y: 33 },
    {
      id: "portal-cave",
      kind: "portal",
      art: "cave",
      x: 55,
      y: 20,
      needsKey: true,
      to: { map: "dungeon1", x: caveTarget.x, y: caveTarget.y, dir: "down" },
    },
    { id: "altar", kind: "altar", x: 33, y: 7 },
  ];
  b.entities.push(...entityList);
  // Сундуки можно обойти: они не преграда, а находка. Твёрдые только NPC и таблички.
  for (const e of entityList) {
    if (e.kind === "npc" || e.kind === "sign") b.block(e.x, e.y, 1);
  }

  const spawnList: [string, EnemyKind, number, number, number][] = [
    ["ow-magpie-1", "magpie", 1, 27, 33],
    ["ow-magpie-2", "magpie", 1, 38, 38],
    ["ow-hedgehog-1", "hedgehog", 1, 30, 40],
    ["ow-frog-1", "frog", 2, 44, 31],
    ["ow-frog-2", "frog", 2, 53, 39],
    ["ow-magpie-3", "magpie", 2, 59, 37],
    ["ow-hedgehog-2", "hedgehog", 2, 58, 25],
    ["ow-frog-3", "frog", 2, 53, 25],
  ];
  // Противники появляются только там, куда Маруся действительно сможет дойти.
  const reachable = bfsTiles(b, 8, 35, (i) => !b.solid[i] && b.ground[i] !== T.WATER);
  for (const [uid, kind, level, sx, sy] of spawnList) {
    const t = findOpenNear(b, sx, sy, 8, reachable);
    b.enemies.push({ uid, kind, level, x: t.x, y: t.y });
  }

  return {
    id: "overworld",
    name: "Лесная округа",
    theme: "meadow",
    dark: false,
    kind: "overworld",
    w,
    h,
    ground: b.ground,
    deco: b.deco,
    objs: b.objs,
    solid: b.solid,
    entities: b.entities,
    enemies: b.enemies,
    spawn: { x: 8, y: 35, dir: "up" },
  };
}

/* ─────────────── Каменные норы ─────────────── */

type BuiltDungeon = {
  map: RpgMap;
  spawn: { x: number; y: number };
  up: { x: number; y: number };
  far: { x: number; y: number };
  downTile?: { x: number; y: number };
};

function nearFloor(b: Builder, x: number, y: number, avoid: Set<number>): { x: number; y: number } {
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ] as [number, number][]) {
    const nx = x + dx;
    const ny = y + dy;
    if (!b.inb(nx, ny)) continue;
    const i = b.idx(nx, ny);
    if (avoid.has(i)) continue;
    if (b.ground[i] === T.FLOOR && !b.solid[i]) return { x: nx, y: ny };
  }
  return { x, y };
}

function buildDungeon(depth: number, seed: number): BuiltDungeon {
  const rng = mulberry32(seed);
  const w = 31;
  const h = 23;
  const cellW = 15;
  const cellH = 11;
  const b = new Builder(w, h);
  b.fillGround(0, 0, w - 1, h - 1, T.WALL);
  b.solid.fill(1);

  const visited = new Uint8Array(cellW * cellH);
  const stack: [number, number][] = [[0, 0]];
  visited[0] = 1;
  b.carve(1, 1);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options: [number, number][] = [];
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < cellW && ny < cellH && !visited[ny * cellW + nx]) options.push([dx, dy]);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    const nx = cx + dx;
    const ny = cy + dy;
    b.carve(2 * cx + 1 + dx, 2 * cy + 1 + dy);
    b.carve(2 * nx + 1, 2 * ny + 1);
    visited[ny * cellW + nx] = 1;
    stack.push([nx, ny]);
  }
  // петли
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    if (b.groundAt(x, y) !== T.WALL) continue;
    const vertical = x % 2 === 0 && y % 2 === 1;
    const horizontal = x % 2 === 1 && y % 2 === 0;
    if ((vertical || horizontal) && rng() < 0.08) b.carve(x, y);
  }
  // комнаты
  const roomCount = depth === 3 ? 2 : 3;
  const rooms: [number, number][] = [];
  let tries = 0;
  while (rooms.length < roomCount && tries < 80) {
    tries += 1;
    const cx = 1 + Math.floor(rng() * (cellW - 2));
    const cy = 1 + Math.floor(rng() * (cellH - 2));
    if (cx + cy < 3) continue;
    if (rooms.some(([rx, ry]) => rx === cx && ry === cy)) continue;
    rooms.push([cx, cy]);
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) b.carve(2 * cx + 1 + dx, 2 * cy + 1 + dy);
  }

  const up = { x: 1, y: 1 };
  const dist = bfsTiles(b, up.x, up.y, (i) => b.ground[i] === T.FLOOR && !b.solid[i]);
  const floors: { x: number; y: number; d: number }[] = [];
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const i = b.idx(x, y);
    if (b.ground[i] === T.FLOOR && dist[i] >= 0) floors.push({ x, y, d: dist[i] });
  }
  floors.sort((a, c) => c.d - a.d);
  const far = floors[0];
  const downTile = depth < 3 ? { x: far.x, y: far.y } : undefined;
  const spawn = nearFloor(b, up.x, up.y, new Set([b.idx(up.x, up.y)]));
  const used = new Set<number>([b.idx(up.x, up.y)]);
  if (downTile) used.add(b.idx(downTile.x, downTile.y));
  const maxD = far.d;

  const takeTile = (minD: number, maxD: number): { x: number; y: number } | null => {
    const options = floors.filter((f) => f.d >= minD && f.d <= maxD && !used.has(b.idx(f.x, f.y)));
    if (!options.length) return null;
    const pick = options[Math.floor(rng() * options.length)];
    used.add(b.idx(pick.x, pick.y));
    return { x: pick.x, y: pick.y };
  };

  const chestDefs: { id: Chest; tile: { x: number; y: number } }[] = [];
  if (depth === 1) {
    const t = takeTile(Math.round(maxD * 0.35), maxD - 2);
    if (t) chestDefs.push({ id: "d1-a", tile: t });
  } else if (depth === 2) {
    const a = takeTile(Math.round(maxD * 0.3), maxD - 2);
    if (a) chestDefs.push({ id: "d2-a", tile: a });
    const c = takeTile(Math.round(maxD * 0.45), maxD - 2);
    if (c) chestDefs.push({ id: "d2-b", tile: c });
  } else {
    for (const [dx, dy] of [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ] as [number, number][]) {
      const nx = far.x + dx;
      const ny = far.y + dy;
      if (!b.inb(nx, ny)) continue;
      const i = b.idx(nx, ny);
      if (b.ground[i] !== T.FLOOR || used.has(i)) continue;
      chestDefs.push({ id: "d3-spark", tile: { x: nx, y: ny } });
      used.add(i);
      break;
    }
  }

  const enemyDefs: EnemySpawn[] = [];
  const addEnemies = (list: [EnemyKind, number][], maxFrac: number) => {
    list.forEach(([kind, level], k) => {
      const t = takeTile(6, Math.round(maxD * maxFrac));
      if (t) enemyDefs.push({ uid: `d${depth}-${kind}-${k}`, kind, level, x: t.x, y: t.y });
    });
  };
  if (depth === 1) {
    addEnemies(
      [
        ["bat", 2],
        ["bat", 2],
        ["mole", 2],
      ],
      0.75
    );
  } else if (depth === 2) {
    addEnemies(
      [
        ["bat", 2],
        ["mole", 3],
        ["mole", 3],
      ],
      0.8
    );
  } else {
    addEnemies([["bat", 3]], 0.55);
    enemyDefs.push({ uid: "d3-boss", kind: "badger", level: 4, x: far.x, y: far.y, boss: true });
  }

  // факелы и мелкий сор
  let torches = 0;
  for (const f of floors) {
    const i = b.idx(f.x, f.y);
    if (used.has(i) || f.d === 0) continue;
    const nearWall = DIRS4.some(([dx, dy]) => b.groundAt(f.x + dx, f.y + dy) === T.WALL);
    if (nearWall && torches < 16 && rng() < 0.11) {
      b.setObj(f.x, f.y, O.TORCH, false);
      torches += 1;
    } else if (rng() < 0.07) {
      b.setDeco(f.x, f.y, rng() < 0.5 ? D.PEBBLE : rng() < 0.6 ? D.MOSS : D.CRACK);
    }
  }

  // Сундуки не перекрывают проход: в узких коридорах они иначе запирали бы целые области.
  for (const c of chestDefs) {
    b.entities.push({ id: c.id, kind: "chest", chest: c.id, x: c.tile.x, y: c.tile.y });
  }
  b.enemies.push(...enemyDefs);

  const map: RpgMap = {
    id: `dungeon${depth}`,
    name: `Каменные норы · Ярус ${depth}`,
    theme: "dungeon",
    dark: true,
    kind: "dungeon",
    w,
    h,
    ground: b.ground,
    deco: b.deco,
    objs: b.objs,
    solid: b.solid,
    entities: b.entities,
    enemies: b.enemies,
    spawn: { x: spawn.x, y: spawn.y, dir: "down" },
  };
  return { map, spawn, up, far: { x: far.x, y: far.y }, downTile };
}

/* ─────────────── Сборка мира ─────────────── */

function spawnNearInMap(map: RpgMap, x: number, y: number, avoid?: { x: number; y: number }): { x: number; y: number } {
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ] as [number, number][]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
    const i = ny * map.w + nx;
    if (map.solid[i] || map.ground[i] !== T.FLOOR) continue;
    if (avoid && avoid.x === nx && avoid.y === ny) continue;
    return { x: nx, y: ny };
  }
  return { x, y };
}

export function generateWorld(): Record<string, RpgMap> {
  const built = [buildDungeon(1, 101), buildDungeon(2, 202), buildDungeon(3, 303)];
  const maps: Record<string, RpgMap> = {};
  for (const d of built) maps[d.map.id] = d.map;
  maps.overworld = buildOverworld(built[0].spawn);

  // лестницы: вверх с первого яруса — к пещере на берегу
  const dirDown: Dir = "down";
  built[0].map.entities.push({
    id: "portal-up",
    kind: "portal",
    art: "stairsUp",
    x: built[0].up.x,
    y: built[0].up.y,
    to: { map: "overworld", x: 55, y: 21, dir: dirDown },
  });
  for (let i = 0; i < built.length; i += 1) {
    const cur = built[i];
    if (i > 0) {
      const prev = built[i - 1];
      if (prev.downTile) {
        const back = spawnNearInMap(prev.map, prev.downTile.x, prev.downTile.y, prev.up);
        cur.map.entities.push({
          id: "portal-up",
          kind: "portal",
          art: "stairsUp",
          x: cur.up.x,
          y: cur.up.y,
          to: { map: prev.map.id, x: back.x, y: back.y, dir: dirDown },
        });
      }
    }
    if (i < built.length - 1 && cur.downTile) {
      const next = built[i + 1];
      cur.map.entities.push({
        id: "portal-down",
        kind: "portal",
        art: "stairsDown",
        x: cur.downTile.x,
        y: cur.downTile.y,
        to: { map: next.map.id, x: next.spawn.x, y: next.spawn.y, dir: dirDown },
      });
    }
  }

  // В самом конце подземелья, рядом с клеткой босса, — заложенный световой шахтный выход:
  // прямая лестница на поверхность, без подъёма по всем ярусам обратно.
  const deepest = built[2];
  const reservedExitTiles = new Set<string>([
    `${deepest.far.x},${deepest.far.y}`,
    `${deepest.up.x},${deepest.up.y}`,
    ...deepest.map.enemies.map((enemy) => `${enemy.x},${enemy.y}`),
    ...deepest.map.entities
      .filter((entity) => entity.kind === "chest")
      .map((entity) => `${entity.x},${entity.y}`),
  ]);
  // Ищем ближайшую свободную клетку вокруг дальнего конца яруса: выход не должен
  // совпадать ни с клеткой босса, ни с сундуком.
  let surfaceExitTile = deepest.far;
  outer: for (let radius = 1; radius <= 8; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const tile = { x: deepest.far.x + dx, y: deepest.far.y + dy };
        if (tile.x < 0 || tile.y < 0 || tile.x >= deepest.map.w || tile.y >= deepest.map.h) continue;
        const i = tile.y * deepest.map.w + tile.x;
        if (deepest.map.ground[i] !== T.FLOOR || deepest.map.solid[i]) continue;
        if (reservedExitTiles.has(`${tile.x},${tile.y}`)) continue;
        surfaceExitTile = tile;
        break outer;
      }
    }
  }
  deepest.map.entities.push({
    id: "portal-surface",
    kind: "portal",
    art: "stairsUp",
    x: surfaceExitTile.x,
    y: surfaceExitTile.y,
    to: { map: "overworld", x: 55, y: 21, dir: dirDown },
  });
  return maps;
}

export function regionName(map: RpgMap, tx: number, ty: number): string {
  if (map.kind === "dungeon") return map.name;
  if (tx >= 24 && tx <= 42 && ty >= 13 && ty <= 25) return "Зелёный лабиринт";
  if (Math.hypot(tx + 0.5 - 33.5, ty + 0.5 - 7.5) <= 6.4) return "Звёздная поляна";
  if (tx >= 51) return "Каменный берег";
  if (tx >= 44) return "Туманный ручей";
  if (tx <= 21 && ty >= 27) return "Опушка";
  if (ty <= 26) return "Старый бор";
  return "Сосновый бор";
}

export type { ChestId };
