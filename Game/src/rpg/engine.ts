/* Движок уютной RPG: открытый мир, противники, пошаговые бои, диалоги и подземелье.
   React-интерфейс только показывает то, что лежит в снимке состояния (UiSnapshot). */

import {
  ABILITIES,
  CHESTS,
  CUTSCENES,
  ENEMY_KINDS,
  HEAL_ITEMS,
  ITEM_DEFS,
  ITEM_ORDER,
  MAX_LEVEL,
  XP_TO_LEVEL,
  buildDialogue,
  buildJournal,
  deriveStats,
  enemyStats,
  questHint,
} from "./content";
import type { JournalCtx } from "./content";
import {
  drawAltar,
  drawChest,
  drawEnemy,
  drawFire,
  drawGround,
  drawHouse,
  drawMarusya,
  drawNpc,
  drawObject,
  drawPortal,
} from "./art";
import { setSfxEnabled, sfx } from "./sound";
import type {
  AbilityId,
  BattleFx,
  BattleRewards,
  CutsceneDef,
  DialogueCtx,
  DialogueDef,
  DialogueNode,
  Dir,
  EnemyKind,
  EnemySpawn,
  Habitat,
  ItemId,
  MapEntity,
  Mode,
  Notice,
  NoticeTone,
  RpgMap,
  Stats,
  UiSnapshot,
} from "./types";
import { O, TS, generateWorld, regionName } from "./world";

const SAVE_KEY = "marusya-rpg-v2";
const SOUND_KEY = "marusya-rpg-sound";
const MOVE_TIME = 0.155;
const TILE_TARGET = 24;

type Move = { fx: number; fy: number; tx: number; ty: number; t: number };
type EnemyMove = { fx: number; fy: number; tx: number; ty: number; t: number; chase: boolean };
type EnemyState = EnemySpawn & {
  mapId: string;
  px: number;
  py: number;
  alive: boolean;
  dead: boolean;
  move: EnemyMove | null;
  retargetAt: number;
  cooldownUntil: number;
  respawnAt: number;
};
type Duel = {
  token: number;
  enemyUid: string;
  kind: EnemyKind;
  name: string;
  blurb: string;
  level: number;
  boss: boolean;
  habitat: Habitat;
  eh: number;
  emax: number;
  eatk: number;
  edef: number;
  espd: number;
  ex: number;
  guarding: boolean;
  drops: { item: ItemId; chance: number }[];
  phase: "choose" | "busy" | "win" | "lose";
  menu: "main" | "items";
  message: string;
  history: string[];
  fx: BattleFx | null;
  actor: "player" | "enemy" | null;
  canFlee: boolean;
  rewards: BattleRewards | null;
  turn: number;
};
type DialogueSession = { speaker: string; nodes: Record<string, DialogueNode>; current: string };
type CutsceneSession = { def: CutsceneDef; index: number; after: "world" | "ending" };
type SaveData = {
  v: number;
  player: { map: string; x: number; y: number; dir: Dir };
  stats: Stats;
  inv: Record<ItemId, number>;
  flags: Record<string, boolean>;
  opened: string[];
  respawn: { mapId: string; x: number; y: number };
  battlesWon: number;
  steps: number;
  playTime: number;
};

export type BattleAction =
  | { type: "skill"; id: AbilityId }
  | { type: "item"; id: ItemId }
  | { type: "flee" }
  | { type: "menu"; menu: "main" | "items" };

type Interaction = { type: "veil"; tx: number; ty: number } | { type: "entity"; entity: MapEntity };

const DIR_VEC: Record<Dir, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const DIR_KEYS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const KEY_NAME_DIRS: Record<string, Dir> = {
  ArrowUp: "up",
  Up: "up",
  ArrowDown: "down",
  Down: "down",
  ArrowLeft: "left",
  Left: "left",
  ArrowRight: "right",
  Right: "right",
  w: "up",
  W: "up",
  s: "down",
  S: "down",
  a: "left",
  A: "left",
  d: "right",
  D: "right",
  "ц": "up",
  "Ц": "up",
  "ы": "down",
  "Ы": "down",
  "ф": "left",
  "Ф": "left",
  "в": "right",
  "В": "right",
};

function initialState(): Stats {
  const base = deriveStats(1);
  return { level: 1, xp: 0, hp: base.maxHp, mp: base.maxMp, maxHp: base.maxHp, maxMp: base.maxMp, atk: base.atk, def: base.def, spd: base.spd };
}

export class RpgEngine {
  /* — сохраняемое состояние — */
  private maps: Record<string, RpgMap> = {};
  private cur: RpgMap | null = null;
  private player = { mapId: "overworld", x: 8, y: 35, dir: "up" as Dir };
  private move: Move | null = null;
  private prevTile: { x: number; y: number } | null = null;
  /** Одиночный шаг, заказанный коротким нажатием на экранную стрелку. */
  private queuedDir: Dir | null = null;
  private stats: Stats = initialState();
  private inv: Record<ItemId, number> = { apple: 0, cheese: 0, milk: 0, spark: 0, key: 0 };
  private flags: Record<string, boolean> = {};
  private opened = new Set<string>();
  private respawn = { mapId: "overworld", x: 8, y: 35 };
  private battlesWon = 0;
  private steps = 0;
  private playTime = 0;
  private enemies: EnemyState[] = [];
  private immunityUntil = 0;

  /* — режимы и оверлеи — */
  private mode: Mode = "title";
  private paused = false;
  private dialogue: DialogueSession | null = null;
  private cutscene: CutsceneSession | null = null;
  private duel: Duel | null = null;
  private battleToken = 0;
  private fxSeq = 1;

  /* — интерфейс — */
  private listeners = new Set<() => void>();
  private snap: UiSnapshot | null = null;
  private notices: Notice[] = [];
  private noticeSeq = 1;
  private prompt: string | null = null;
  private soundOn = true;
  private touch = false;
  private held: Dir[] = [];
  private heldKeys = new Map<string, { dir: Dir; seq: number }>();
  private heldPointers = new Map<number, { dir: Dir; seq: number }>();
  private inputSeq = 0;

  /* — canvas и цикл — */
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private lastFrame = 0;
  private timers = new Set<number>();
  private view = { cw: 0, ch: 0, dpr: 1, scale: 1 };
  private cam = { x: 0, y: 0 };
  private snapCam = true;
  private time = 0;
  private dark: HTMLCanvasElement | null = null;

  constructor() {
    if (typeof window === "undefined") return;
    try {
      this.soundOn = window.localStorage.getItem(SOUND_KEY) !== "0";
    } catch {
      this.soundOn = true;
    }
    setSfxEnabled(this.soundOn);
    this.touch = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  }

  /* ─────────────── подписка UI ─────────────── */

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): UiSnapshot => {
    if (!this.snap) this.snap = this.buildSnapshot();
    return this.snap;
  };

  private emit() {
    this.snap = null;
    this.listeners.forEach((listener) => listener());
  }

  private buildSnapshot(): UiSnapshot {
    const save = this.readSave();
    const d = this.duel;
    const cs = this.cutscene;
    const slide = cs ? cs.def.slides[cs.index] : null;
    const node = this.dialogue ? this.dialogue.nodes[this.dialogue.current] : null;
    const jctx: JournalCtx = {
      flag: (id) => Boolean(this.flags[id]),
      has: (item, n = 1) => this.count(item) >= n,
      sparks: this.sparks(),
    };
    return {
      mode: this.mode,
      title: {
        hasSave: Boolean(save),
        saveLabel: save ? `Уровень ${save.stats.level} · искр ${Math.min(3, save.inv.spark ?? 0)} из 3` : null,
      },
      stats: { ...this.stats },
      xpNext: this.stats.level < MAX_LEVEL ? XP_TO_LEVEL[this.stats.level + 1] : this.stats.xp,
      sparks: this.sparks(),
      items: ITEM_ORDER.map((id) => ({ id, qty: this.count(id) })).filter((entry) => entry.qty > 0),
      region: this.cur ? regionName(this.cur, this.player.x, this.player.y) : "",
      mapName: this.cur?.name ?? "",
      hint: questHint(jctx),
      prompt: this.prompt,
      notices: this.notices.map((n) => ({ ...n })),
      dialogue:
        this.mode === "dialogue" && this.dialogue && node
          ? {
              speaker: node.speaker ?? this.dialogue.speaker,
              text: node.text,
              choices: node.choices?.map((choice) => choice.label) ?? [],
              canContinue: !node.choices?.length,
            }
          : null,
      battle:
        this.mode === "battle" && d
          ? {
              enemy: {
                kind: d.kind,
                name: d.name,
                blurb: d.blurb,
                level: d.level,
                hp: d.eh,
                maxHp: d.emax,
                habitat: d.habitat,
                boss: d.boss,
              },
              player: { hp: this.stats.hp, maxHp: this.stats.maxHp, mp: this.stats.mp, maxMp: this.stats.maxMp },
              phase: d.phase,
              message: d.message,
              history: d.history.slice(),
              menu: d.menu,
              fx: d.fx,
              actor: d.actor,
              canFlee: d.canFlee,
              rewards: d.rewards,
            }
          : null,
      cutscene:
        this.mode === "cutscene" && cs && slide
          ? {
              title: cs.def.title,
              index: cs.index,
              total: cs.def.slides.length,
              image: slide.image,
              original: slide.original,
              caption: slide.caption,
            }
          : null,
      paused: this.paused,
      soundOn: this.soundOn,
      touch: this.touch,
      ending:
        this.mode === "ending"
          ? { playSeconds: this.playTime, battles: this.battlesWon, level: this.stats.level, sparks: this.sparks() }
          : null,
      journal: buildJournal(jctx),
    };
  }

  /* ─────────────── сохранение ─────────────── */

  private readSave(): SaveData | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveData;
      if (!parsed || parsed.v !== 2 || !parsed.stats || !parsed.player) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private save() {
    if (!this.cur || this.mode === "title") return;
    const data: SaveData = {
      v: 2,
      player: { map: this.player.mapId, x: this.player.x, y: this.player.y, dir: this.player.dir },
      stats: { ...this.stats },
      inv: { ...this.inv },
      flags: { ...this.flags },
      opened: [...this.opened],
      respawn: { ...this.respawn },
      battlesWon: this.battlesWon,
      steps: this.steps,
      playTime: this.playTime,
    };
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* хранилище недоступно — играем без сохранения */
    }
  }

  private later(ms: number, fn: () => void): number {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private notice(text: string, tone: NoticeTone = "info") {
    if (!text) return;
    const id = this.noticeSeq;
    this.noticeSeq += 1;
    this.notices.push({ id, text, tone });
    if (this.notices.length > 4) this.notices.shift();
    this.later(3800, () => {
      this.notices = this.notices.filter((n) => n.id !== id);
      this.emit();
    });
    this.emit();
  }

  /* ─────────────── жизненный цикл ─────────────── */

  attach(canvas: HTMLCanvasElement) {
    this.detach();
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.resize();
    if (typeof ResizeObserver !== "undefined") {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(canvas.parentElement ?? canvas);
    }
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.emit();
  }

  detach() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro?.disconnect();
    this.ro = null;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers.clear();
    this.clearInputs();
    this.canvas = null;
    this.ctx = null;
  }

  private onResize = () => this.resize();
  private onBlur = () => {
    this.clearInputs();
  };
  private onVisibility = () => {
    if (document.hidden) {
      this.clearInputs();
      if (this.mode === "world" && !this.paused) this.save();
    }
  };

  private resize() {
    const canvas = this.canvas;
    if (!canvas) return;
    const host = canvas.parentElement ?? canvas;
    const rect = host.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width));
    const ch = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const tilesX = cw >= 1120 ? TILE_TARGET : cw >= 700 ? 18 : 13;
    const scale = Math.max(0.8, Math.min(cw / (tilesX * TS), ch / (11 * TS)));
    this.view = { cw, ch, dpr, scale };
  }

  private loop = (now: number) => {
    if (!this.ctx) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.mode !== "world" || !this.cur) return;
    if (!this.paused) {
      this.time += dt;
      this.playTime += dt;
      this.update(dt);
    }
    if (this.mode === "world") this.render();
  };

  /* ─────────────── управление ─────────────── */

  private syncHeldInputs() {
    const entries = [...this.heldKeys.values(), ...this.heldPointers.values()].sort((a, b) => a.seq - b.seq);
    const stack: Dir[] = [];
    for (const entry of entries) {
      if (!stack.includes(entry.dir)) stack.push(entry.dir);
    }
    this.held = stack;
  }

  private clearInputs() {
    this.heldKeys.clear();
    this.heldPointers.clear();
    this.held = [];
    this.queuedDir = null;
  }

  private setKeyboardInput(source: string, dir: Dir, down: boolean) {
    if (down) {
      // Повторные keydown при удержании просто обновляют порядок: направление остаётся последним нажатым.
      this.heldKeys.set(source, { dir, seq: ++this.inputSeq });
    } else {
      this.heldKeys.delete(source);
    }
    this.syncHeldInputs();
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.mode !== "world") return;
    const dir = DIR_KEYS[event.code] ?? KEY_NAME_DIRS[event.key];
    if (dir) {
      if (this.paused) return;
      event.preventDefault();
      this.setKeyboardInput(`key:${event.code || event.key}`, dir, true);
      return;
    }
    if (event.code === "KeyE" || event.code === "Enter" || event.code === "Space") {
      if (this.paused) return;
      event.preventDefault();
      if (!event.repeat) this.interact();
      return;
    }
    if (event.code === "Escape") {
      event.preventDefault();
      if (!event.repeat) this.setPaused(!this.paused);
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    const dir = DIR_KEYS[event.code] ?? KEY_NAME_DIRS[event.key];
    if (dir) this.setKeyboardInput(`key:${event.code || event.key}`, dir, false);
  };

  setInput(dir: Dir, down: boolean, pointerId?: number) {
    const source = pointerId ?? 0;
    if (down) {
      this.heldPointers.set(source, { dir, seq: ++this.inputSeq });
    } else {
      this.heldPointers.delete(source);
    }
    this.syncHeldInputs();
  }

  /** Короткое касание экранной стрелки: ровно один дополнительный шаг, если шаг ещё не начался. */
  stepOnce(dir: Dir) {
    if (this.mode !== "world" || this.paused || this.move) return;
    this.queuedDir = dir;
  }

  setPaused(value: boolean) {
    if (this.mode !== "world") return;
    this.paused = value;
    this.clearInputs();
    sfx.tap();
    this.emit();
  }

  setSound(on: boolean) {
    this.soundOn = on;
    setSfxEnabled(on);
    try {
      window.localStorage.setItem(SOUND_KEY, on ? "1" : "0");
    } catch {
      /* не страшно */
    }
    sfx.tap();
    this.emit();
  }

  /* ─────────────── новая игра / продолжение ─────────────── */

  startNew() {
    this.maps = generateWorld();
    this.inv = { apple: 0, cheese: 0, milk: 0, spark: 0, key: 0 };
    this.stats = initialState();
    this.flags = {};
    this.opened = new Set();
    this.respawn = { mapId: "overworld", x: 8, y: 35 };
    this.battlesWon = 0;
    this.steps = 0;
    this.playTime = 0;
    this.enemies = [];
    this.setupEnemies();
    this.cur = this.maps.overworld;
    this.player = { mapId: "overworld", x: 8, y: 35, dir: "up" };
    this.move = null;
    this.prevTile = null;
    this.duel = null;
    this.dialogue = null;
    this.notices = [];
    this.prompt = null;
    this.paused = false;
    this.clearInputs();
    this.snapCam = true;
    this.time = 0;
    this.battleToken += 1;
    this.immunityUntil = Date.now() / 1000 + 2;
    this.cutscene = { def: CUTSCENES.intro, index: 0, after: "world" };
    this.mode = "cutscene";
    this.save();
    this.emit();
  }

  continueGame() {
    const data = this.readSave();
    if (!data) {
      this.startNew();
      return;
    }
    this.maps = generateWorld();
    const base = deriveStats(Math.max(1, Math.min(MAX_LEVEL, data.stats.level)));
    this.stats = {
      ...data.stats,
      maxHp: base.maxHp,
      maxMp: base.maxMp,
      atk: base.atk,
      def: base.def,
      spd: base.spd,
    };
    this.stats.hp = Math.max(1, Math.min(this.stats.maxHp, this.stats.hp));
    this.stats.mp = Math.max(0, Math.min(this.stats.maxMp, this.stats.mp));
    const inv: Record<ItemId, number> = { apple: 0, cheese: 0, milk: 0, spark: 0, key: 0 };
    for (const item of ITEM_ORDER) inv[item] = Math.max(0, Math.floor(data.inv?.[item] ?? 0));
    this.inv = inv;
    this.flags = { ...data.flags };
    this.opened = new Set(data.opened ?? []);
    this.respawn = { ...data.respawn };
    this.battlesWon = data.battlesWon ?? 0;
    this.steps = data.steps ?? 0;
    this.playTime = data.playTime ?? 0;
    this.enemies = [];
    this.setupEnemies();
    if (this.flags.veil) this.clearVeils();
    const map = this.maps[data.player.map] ?? this.maps.overworld;
    this.cur = map;
    this.player = {
      mapId: map.id,
      x: Math.max(0, Math.min(map.w - 1, data.player.x)),
      y: Math.max(0, Math.min(map.h - 1, data.player.y)),
      dir: data.player.dir ?? "down",
    };
    this.move = null;
    this.prevTile = null;
    this.duel = null;
    this.dialogue = null;
    this.cutscene = null;
    this.notices = [];
    this.prompt = null;
    this.paused = false;
    this.clearInputs();
    this.snapCam = true;
    this.time = 0;
    this.battleToken += 1;
    this.immunityUntil = Date.now() / 1000 + 2;
    this.mode = "world";
    this.emit();
  }

  restart() {
    this.startNew();
  }

  private setupEnemies() {
    const list: EnemyState[] = [];
    for (const map of Object.values(this.maps)) {
      for (const spawn of map.enemies) {
        const deadBoss = spawn.kind === "badger" && this.flags.badger;
        list.push({
          ...spawn,
          mapId: map.id,
          px: spawn.x + 0.5,
          py: spawn.y + 0.5,
          alive: !deadBoss,
          dead: deadBoss,
          move: null,
          retargetAt: 0,
          cooldownUntil: 0,
          respawnAt: 0,
        });
      }
    }
    this.enemies = list;
  }

  private clearVeils() {
    const map = this.maps.overworld;
    if (!map) return;
    for (let i = 0; i < map.objs.length; i += 1) {
      if (map.objs[i] === O.VEIL) {
        map.objs[i] = 0;
        map.solid[i] = 0;
      }
    }
  }

  /* ─────────────── предметы и прогресс ─────────────── */

  private count(item: ItemId) {
    return this.inv[item] ?? 0;
  }

  private sparks() {
    return Math.min(3, this.count("spark"));
  }

  private addItem(item: ItemId, n: number, announce = true) {
    this.inv[item] = this.count(item) + n;
    if (announce) this.notice(`Получено: ${ITEM_DEFS[item].name} ×${n}`, "good");
  }

  private removeItem(item: ItemId, n: number) {
    this.inv[item] = Math.max(0, this.count(item) - n);
  }

  private grantXp(amount: number): number[] {
    const ups: number[] = [];
    this.stats.xp += amount;
    while (this.stats.level < MAX_LEVEL && this.stats.xp >= XP_TO_LEVEL[this.stats.level + 1]) {
      const lvl = this.stats.level + 1;
      const oldMaxHp = this.stats.maxHp;
      const oldMaxMp = this.stats.maxMp;
      const next = deriveStats(lvl);
      this.stats.level = lvl;
      this.stats.maxHp = next.maxHp;
      this.stats.maxMp = next.maxMp;
      this.stats.atk = next.atk;
      this.stats.def = next.def;
      this.stats.spd = next.spd;
      this.stats.hp = Math.min(next.maxHp, this.stats.hp + (next.maxHp - oldMaxHp) + 8);
      this.stats.mp = Math.min(next.maxMp, this.stats.mp + (next.maxMp - oldMaxMp));
      ups.push(lvl);
    }
    return ups;
  }

  private dialogueCtx(): DialogueCtx {
    return {
      has: (item, n = 1) => this.count(item) >= n,
      give: (item, n) => this.addItem(item, n, false),
      take: (item, n) => this.removeItem(item, n),
      flag: (id) => Boolean(this.flags[id]),
      setFlag: (id) => {
        this.flags[id] = true;
      },
      heal: () => {
        this.stats.hp = this.stats.maxHp;
        this.stats.mp = this.stats.maxMp;
      },
      notice: (text, tone = "info") => this.notice(text, tone),
    };
  }

  /* ─────────────── перемещение по миру ─────────────── */

  private playerRender() {
    const m = this.move;
    if (m) {
      return { px: m.fx + (m.tx - m.fx) * m.t + 0.5, py: m.fy + (m.ty - m.fy) * m.t + 0.5 };
    }
    return { px: this.player.x + 0.5, py: this.player.y + 0.5 };
  }

  private canWalk(x: number, y: number) {
    const map = this.cur;
    if (!map || x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
    return !map.solid[y * map.w + x];
  }

  private tryStep(dir: Dir) {
    const map = this.cur;
    if (!map) return;
    const p = this.player;
    p.dir = dir;
    const v = DIR_VEC[dir];
    const nx = p.x + v.x;
    const ny = p.y + v.y;
    if (!this.canWalk(nx, ny)) return;
    this.prevTile = { x: p.x, y: p.y };
    this.move = { fx: p.x, fy: p.y, tx: nx, ty: ny, t: 0 };
    sfx.step();
  }

  private movePlayerTo(mapId: string, x: number, y: number, dir: Dir) {
    const map = this.maps[mapId] ?? this.maps.overworld;
    this.cur = map;
    this.player = { mapId: map.id, x, y, dir };
    this.move = null;
    this.clearInputs();
    this.snapCam = true;
    this.prompt = null;
  }

  private updateCamera(dt: number) {
    const map = this.cur;
    if (!map) return;
    const { cw, ch, scale } = this.view;
    const vw = cw / scale;
    const vh = ch / scale;
    const mw = map.w * TS;
    const mh = map.h * TS;
    const pr = this.playerRender();
    let tx = pr.px * TS - vw / 2;
    let ty = pr.py * TS - vh / 2 - 8;
    tx = mw <= vw ? (mw - vw) / 2 : Math.min(mw - vw, Math.max(0, tx));
    ty = mh <= vh ? (mh - vh) / 2 : Math.min(mh - vh, Math.max(0, ty));
    if (this.snapCam) {
      this.cam.x = tx;
      this.cam.y = ty;
      this.snapCam = false;
    } else {
      const k = 1 - Math.exp(-dt * 9);
      this.cam.x += (tx - this.cam.x) * k;
      this.cam.y += (ty - this.cam.y) * k;
    }
  }

  private startNextStep() {
    if (this.mode !== "world" || this.paused || this.move || !this.cur) return;
    this.syncHeldInputs();
    const dir = this.held[this.held.length - 1] ?? this.queuedDir;
    this.queuedDir = null;
    if (dir) this.tryStep(dir);
  }

  private update(dt: number) {
    const map = this.cur;
    if (!map) return;
    this.updateCamera(dt);

    if (this.move) {
      this.move.t += dt / MOVE_TIME;
      if (this.move.t >= 1) {
        const m = this.move;
        this.player.x = m.tx;
        this.player.y = m.ty;
        this.move = null;
        this.steps += 1;
        this.onArrive();
        if (this.mode !== "world") return;
        // Пока клавиша или палец удерживаются, Маруся сразу шагает дальше —
        // удерживаемое направление не теряется между клетками.
        this.startNextStep();
        if (this.mode !== "world") return;
      }
    } else {
      this.startNextStep();
    }

    this.updateEnemies(dt);
    if (this.mode !== "world") return;
    this.updatePrompt();
  }

  private onArrive() {
    const map = this.cur;
    if (!map) return;
    const p = this.player;
    const portal = map.entities.find(
      (e): e is Extract<MapEntity, { kind: "portal" }> => e.kind === "portal" && e.x === p.x && e.y === p.y
    );
    if (portal) {
      this.usePortal(portal);
      return;
    }
    if (map.id === "overworld") {
      if (!this.flags.forest && p.x >= 23 && p.x <= 46 && p.y >= 27) {
        this.flags.forest = true;
        this.startCutscene("forest");
        return;
      }
      if (!this.flags.brook && p.x > 51) {
        this.flags.brook = true;
        this.startCutscene("brook");
        return;
      }
    }
    this.immunityUntil = Math.max(this.immunityUntil, Date.now() / 1000 + 0.25);
  }

  private usePortal(portal: Extract<MapEntity, { kind: "portal" }>) {
    if (portal.needsKey && !this.has("key")) {
      sfx.denied();
      this.notice("Дверь в норе заперта. Нужен ржавый ключ — тот, что лежит в лабиринте.", "warn");
      const back = this.prevTile;
      if (back && this.canWalk(back.x, back.y)) {
        this.player.x = back.x;
        this.player.y = back.y;
      }
      return;
    }
    const target = this.maps[portal.to.map];
    if (!target) return;
    this.movePlayerTo(target.id, portal.to.x, portal.to.y, portal.to.dir);
    if (target.kind === "dungeon" && !this.flags.dungeon) this.flags.dungeon = true;
    this.immunityUntil = Date.now() / 1000 + 1.6;
    this.prevTile = null;
    sfx.portal();
    if (target.kind === "dungeon") {
      this.notice(`${target.name}. Впереди темнота и шорох крыльев.`, "info");
    } else if (target.id === "overworld") {
      this.notice("Маруся снова на свежем воздухе.", "info");
    }
    this.save();
    this.emit();
  }

  private has(item: ItemId) {
    return this.count(item) > 0;
  }

  /* ─────────────── противники в открытом мире ─────────────── */

  private canEnemyWalk(map: RpgMap, x: number, y: number) {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
    return !map.solid[y * map.w + x];
  }

  private updateEnemies(dt: number) {
    const map = this.cur;
    if (!map) return;
    const pr = this.playerRender();
    const now = Date.now() / 1000;

    for (const en of this.enemies) {
      if (en.mapId !== map.id) continue;
      if (!en.alive) {
        if (!en.dead && en.kind !== "badger" && map.kind === "overworld" && now >= en.respawnAt) {
          if (Math.hypot(en.px - pr.px, en.py - pr.py) > 6) {
            en.alive = true;
            en.px = en.x + 0.5;
            en.py = en.y + 0.5;
            en.move = null;
            en.cooldownUntil = now + 1.2;
          }
        }
        continue;
      }

      if (en.move) {
        en.move.t += dt / (en.move.chase ? 0.34 : 0.6);
        if (en.move.t >= 1) {
          en.px = en.move.tx;
          en.py = en.move.ty;
          en.move = null;
        }
      }

      if (now < en.cooldownUntil) continue;

      const dist = Math.hypot(pr.px - en.px, pr.py - en.py);
      if (dist < 0.72 && now > this.immunityUntil && !this.duel) {
        this.startBattle(en);
        return;
      }

      if (en.move) continue;
      const homeDist = Math.hypot(en.px - (en.x + 0.5), en.py - (en.y + 0.5));
      if (dist < 0.72) continue;

      const tpl = ENEMY_KINDS[en.kind];
      let chase = false;
      let options: Dir[] = [];
      let dirs: Dir[];
      if (dist <= tpl.aggro) {
        chase = true;
        const dx = pr.px - en.px;
        const dy = pr.py - en.py;
        const hx: Dir = dx > 0 ? "right" : "left";
        const hy: Dir = dy > 0 ? "down" : "up";
        dirs = Math.abs(dx) > Math.abs(dy) ? [hx, hy, hy === "down" ? "up" : "down", hx === "right" ? "left" : "right"] : [hy, hx, hx === "right" ? "left" : "right", hy === "down" ? "up" : "down"];
        for (const d of dirs) {
          const v = DIR_VEC[d];
          if (Math.hypot(pr.px - (en.px + v.x), pr.py - (en.py + v.y)) < dist - 0.05) {
            options.push(d);
          }
        }
        options = options.slice(0, 1);
      } else {
        if (this.time < en.retargetAt) continue;
        en.retargetAt = this.time + 0.9 + Math.random() * 1.6;
        if (Math.random() < 0.42 || homeDist > 7) continue;
        dirs = ["down", "up", "left", "right"];
        const start = Math.floor(Math.random() * 4);
        for (let k = 0; k < 4; k += 1) {
          const d = dirs[(start + k) % 4];
          const v = DIR_VEC[d];
          const nx = Math.floor(en.px) + v.x;
          const ny = Math.floor(en.py) + v.y;
          if (!this.canEnemyWalk(map, nx, ny)) continue;
          if (Math.hypot(nx + 0.5 - (en.x + 0.5), ny + 0.5 - (en.y + 0.5)) > 6.5) continue;
          options = [d];
          break;
        }
      }

      const chosen = options[0];
      if (!chosen) continue;
      const v = DIR_VEC[chosen];
      const tx = Math.floor(en.px) + v.x;
      const ty = Math.floor(en.py) + v.y;
      if (!this.canEnemyWalk(map, tx, ty)) continue;
      en.move = { fx: en.px, fy: en.py, tx: tx + 0.5, ty: ty + 0.5, t: 0, chase };
    }
  }

  /* ─────────────── подсказки и взаимодействие ─────────────── */

  private promptFor(target: Interaction | null): string | null {
    if (!target) return null;
    if (target.type === "veil") return "Коснуться звёздной завесы";
    const e = target.entity;
    switch (e.kind) {
      case "npc":
        return e.npc === "hedgehog" ? "Поговорить с Ёжиком Пыхом" : "Поговорить с белкой Ириской";
      case "chest":
        return "Открыть сундук";
      case "sign":
        return "Прочитать табличку";
      case "fire":
        return e.wild ? "Отдохнуть у костра" : "Отдохнуть дома";
      case "altar":
        return "Прикоснуться к звёздному камню";
      default:
        return null;
    }
  }

  private findInteraction(): Interaction | null {
    const map = this.cur;
    if (!map) return null;
    const pr = this.playerRender();
    let best: Interaction | null = null;
    let bestDist = Infinity;
    for (const e of map.entities) {
      if (e.kind === "portal" || e.kind === "deco") continue;
      const dx = pr.px - (e.x + 0.5);
      const dy = pr.py - (e.y + 0.5);
      const dist = Math.hypot(dx, dy);
      const limit = e.kind === "altar" ? 2.1 : e.kind === "npc" ? 1.9 : 1.7;
      if (dist <= limit && dist < bestDist) {
        bestDist = dist;
        best = { type: "entity", entity: e };
      }
    }
    const tx0 = Math.max(0, Math.floor(pr.px) - 2);
    const tx1 = Math.min(map.w - 1, Math.floor(pr.px) + 2);
    const ty0 = Math.max(0, Math.floor(pr.py) - 2);
    const ty1 = Math.min(map.h - 1, Math.floor(pr.py) + 2);
    for (let ty = ty0; ty <= ty1; ty += 1) for (let tx = tx0; tx <= tx1; tx += 1) {
      if (map.objs[ty * map.w + tx] !== O.VEIL) continue;
      const dist = Math.hypot(pr.px - (tx + 0.5), pr.py - (ty + 0.5));
      if (dist <= 1.8 && dist < bestDist) {
        bestDist = dist;
        best = { type: "veil", tx, ty };
      }
    }
    return best;
  }

  private updatePrompt(force = false) {
    const text = this.promptFor(this.findInteraction());
    if (force || text !== this.prompt) {
      this.prompt = text;
      this.emit();
    }
  }

  interact() {
    if (this.mode !== "world" || this.paused || this.move || this.duel) return;
    const target = this.findInteraction();
    if (!target) return;
    if (target.type === "veil") {
      this.useVeil();
      return;
    }
    const e = target.entity;
    switch (e.kind) {
      case "npc":
        this.openDialogue(buildDialogue(e.npc, this.dialogueCtx()));
        sfx.select();
        break;
      case "sign":
        this.openDialogue({ speaker: "Табличка", start: "s", nodes: { s: { text: e.text } } });
        sfx.tap();
        break;
      case "chest":
        this.openChest(e);
        break;
      case "fire":
        this.restAt(e);
        break;
      case "altar":
        this.useAltar();
        break;
      default:
        break;
    }
  }

  private openChest(e: Extract<MapEntity, { kind: "chest" }>) {
    if (this.opened.has(e.id)) {
      this.openDialogue({
        speaker: "Сундук",
        start: "s",
        nodes: { s: { text: "Сундук пуст. Всё самое нужное уже в узелке Маруси." } },
      });
      return;
    }
    this.opened.add(e.id);
    const def = CHESTS[e.chest];
    const parts: string[] = [];
    for (const [item, qty] of Object.entries(def.items) as [ItemId, number][]) {
      this.addItem(item, qty, false);
      parts.push(`${ITEM_DEFS[item].name} ×${qty}`);
      if (item === "spark") {
        this.notice(`Звёздная искра! Собрано ${this.sparks()} из 3.`, "good");
      } else if (item === "key") {
        this.notice("Получен ржавый ключ! Теперь можно открыть Каменные норы.", "good");
      } else {
        this.notice(`Получено: ${ITEM_DEFS[item].name} ×${qty}`, "good");
      }
    }
    if (def.items.spark && this.sparks() >= 3) {
      this.notice("Все три искры собраны! Пора на Звёздную поляну.", "good");
    }
    sfx.open();
    sfx.pickup();
    this.save();
    this.openDialogue({
      speaker: "Сундук",
      start: "s",
      nodes: { s: { text: `Маруся открыла сундук. Внутри: ${parts.join(", ")}.` } },
    });
  }

  private restAt(e: Extract<MapEntity, { kind: "fire" }>) {
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.respawn = { mapId: this.player.mapId, x: this.player.x, y: this.player.y };
    sfx.heal();
    this.notice(
      e.wild
        ? "Маруся подбросила хворосту в огонь, поела и отдохнула. Силы восстановлены!"
        : "Дома и стены помогают. Маруся отдохнула и снова готова в путь!",
      "good"
    );
    this.save();
    if (e.wild && !this.flags.camp) {
      this.flags.camp = true;
      this.startCutscene("camp");
    } else {
      this.emit();
    }
  }

  private useAltar() {
    if (this.sparks() >= 3) {
      this.flags.ending = true;
      this.save();
      this.startCutscene("ending");
      return;
    }
    this.openDialogue({
      speaker: "Звёздный камень",
      start: "s",
      nodes: {
        s: {
          text: `На камне выбита Большая Кошечка, а в середине — три пустых гнезда для искр. Сейчас у Маруси ${this.sparks()} из 3.`,
        },
      },
    });
  }

  private useVeil() {
    if (this.sparks() < 3) {
      this.openDialogue({
        speaker: "Звёздная завеса",
        start: "s",
        nodes: {
          s: {
            text: `Завеса мерцает и не пускает дальше. На ней три гнезда для звёздных искр, а у Маруси пока ${this.sparks()}.`,
          },
        },
      });
      return;
    }
    this.flags.veil = true;
    this.clearVeils();
    sfx.heal();
    sfx.pickup();
    this.notice("Звёздная завеса растаяла! Дорога на поляну открыта.", "good");
    this.save();
    this.emit();
  }

  /* ─────────────── диалоги и заставки ─────────────── */

  private openDialogue(def: DialogueDef) {
    this.dialogue = { speaker: def.speaker, nodes: def.nodes, current: def.start };
    this.mode = "dialogue";
    this.clearInputs();
    this.runEnter(this.dialogue.current);
    this.emit();
  }

  private runEnter(nodeId: string) {
    if (!this.dialogue) return;
    const node = this.dialogue.nodes[nodeId];
    node?.enter?.(this.dialogueCtx());
  }

  private gotoNode(nodeId: string) {
    if (!this.dialogue) return;
    const node = this.dialogue.nodes[nodeId];
    if (!node) {
      this.closeDialogue();
      return;
    }
    this.dialogue.current = nodeId;
    this.runEnter(nodeId);
    this.emit();
  }

  dialogueAdvance() {
    if (this.mode !== "dialogue" || !this.dialogue) return;
    const node = this.dialogue.nodes[this.dialogue.current];
    if (!node || node.choices?.length) return;
    sfx.text();
    if (node.next) this.gotoNode(node.next);
    else this.closeDialogue();
  }

  dialogueChoose(index: number) {
    if (this.mode !== "dialogue" || !this.dialogue) return;
    const node = this.dialogue.nodes[this.dialogue.current];
    const choice = node?.choices?.[index];
    if (!choice) return;
    sfx.select();
    this.gotoNode(choice.next);
  }

  private closeDialogue() {
    this.dialogue = null;
    this.mode = "world";
    this.clearInputs();
    this.emit();
    this.save();
  }

  private startCutscene(id: "intro" | "forest" | "brook" | "camp" | "ending") {
    this.cutscene = { def: CUTSCENES[id], index: 0, after: id === "ending" ? "ending" : "world" };
    this.mode = "cutscene";
    this.clearInputs();
    this.move = null;
    sfx.open();
    this.save();
    this.emit();
  }

  nextCutscene() {
    const cs = this.cutscene;
    if (!cs || this.mode !== "cutscene") return;
    if (cs.index < cs.def.slides.length - 1) {
      cs.index += 1;
      sfx.text();
      this.emit();
    } else {
      this.finishCutscene();
    }
  }

  skipCutscene() {
    if (!this.cutscene || this.mode !== "cutscene") return;
    this.finishCutscene();
  }

  private finishCutscene() {
    const cs = this.cutscene;
    if (!cs) return;
    this.cutscene = null;
    if (cs.after === "ending") {
      this.mode = "ending";
      sfx.levelUp();
      this.save();
      this.emit();
    } else {
      this.mode = "world";
      this.clearInputs();
      this.emit();
      this.save();
    }
  }

  continueAfterEnding() {
    if (this.mode !== "ending") return;
    this.mode = "world";
    this.clearInputs();
    sfx.tap();
    this.emit();
  }

  /* ─────────────── пошаговые бои ─────────────── */

  private startBattle(enemy: EnemyState) {
    if (this.mode !== "world" || this.duel) return;
    const st = enemyStats(enemy.kind, enemy.level);
    this.battleToken += 1;
    this.duel = {
      token: this.battleToken,
      enemyUid: enemy.uid,
      kind: enemy.kind,
      name: st.name,
      blurb: st.blurb,
      level: st.level,
      boss: st.boss,
      habitat: st.habitat,
      eh: st.maxHp,
      emax: st.maxHp,
      eatk: st.atk,
      edef: st.def,
      espd: st.spd,
      ex: st.xp,
      guarding: false,
      drops: st.drops,
      phase: "choose",
      menu: "main",
      message: `${st.name} преграждает путь!`,
      history: [],
      fx: null,
      actor: null,
      canFlee: !st.boss,
      rewards: null,
      turn: 0,
    };
    this.mode = "battle";
    this.clearInputs();
    this.move = null;
    sfx.encounter();
    this.emit();
  }

  battleAction(action: BattleAction) {
    const d = this.duel;
    if (!d || d.phase !== "choose") return;
    const tok = d.token;

    if (action.type === "menu") {
      d.menu = action.menu;
      sfx.tap();
      this.emit();
      return;
    }

    if (action.type === "flee") {
      if (!d.canFlee) {
        d.message = "От такого сторожа не убежишь!";
        sfx.denied();
        this.emit();
        return;
      }
      d.menu = "main";
      if (Math.random() < 0.6) {
        this.endBattleFled(tok);
        return;
      }
      d.phase = "busy";
      d.actor = "player";
      d.message = "Маруся рванула в сторону, но запуталась в собственных лапах...";
      this.pushHistory(d, d.message);
      sfx.hurt();
      this.emit();
      this.later(720, () => {
        const cur = this.duel;
        if (cur && cur.token === tok) this.enemyTurn(tok);
      });
      return;
    }

    if (action.type === "skill") {
      const ab = ABILITIES.find((a) => a.id === action.id);
      if (!ab) return;
      if (this.stats.mp < ab.mp) {
        d.message = "Не хватает бодрости. Можно съесть что-нибудь из сумки.";
        sfx.denied();
        this.emit();
        return;
      }
      this.stats.mp -= ab.mp;
      d.menu = "main";
      if (ab.kind === "heal") {
        const heal = Math.round(this.stats.maxHp * (ab.healPct ?? 0.42));
        const before = this.stats.hp;
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal);
        const gained = this.stats.hp - before;
        d.message =
          gained > 0
            ? `Маруся свернулась клубочком и замурлыкала. Силы +${gained}.`
            : "Маруся и так полна сил — мурлыканье просто придаёт уверенности.";
        d.fx = { n: this.fxSeq++, target: "player", kind: "heal", value: gained };
        sfx.heal();
      } else {
        const res = this.strike(ab.mult ?? 1);
        d.eh = Math.max(0, d.eh - res.dmg);
        const guarded = d.guarding;
        d.message = res.crit
          ? `Удар что надо! ${d.name} теряет ${res.dmg} сил.`
          : guarded
            ? `${ab.name}: ${res.dmg} урона — колючки смягчили удар.`
            : `${ab.name}: ${res.dmg} урона.`;
        d.fx = { n: this.fxSeq++, target: "enemy", kind: "hit", value: res.dmg, crit: res.crit };
        if (res.crit) sfx.crit();
        else sfx.hit();
      }
      d.phase = "busy";
      d.actor = "player";
      this.pushHistory(d, d.message);
      this.emit();
      this.later(780, () => {
        const cur = this.duel;
        if (!cur || cur.token !== tok) return;
        if (cur.eh <= 0) this.winBattle(tok);
        else this.enemyTurn(tok);
      });
      return;
    }

    if (action.type === "item") {
      const heal = HEAL_ITEMS[action.id];
      if (!heal) return;
      if (this.count(action.id) <= 0) return;
      this.removeItem(action.id, 1);
      d.menu = "main";
      const name = ITEM_DEFS[action.id].name.toLowerCase();
      let delta = 0;
      if (heal.hp) {
        const before = this.stats.hp;
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + heal.hp);
        delta = this.stats.hp - before;
        d.message = `Маруся ${heal.verb} ${name === "молоко" ? "молока" : name}: силы +${delta}.`;
      } else {
        const before = this.stats.mp;
        this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + (heal.mp ?? 0));
        delta = this.stats.mp - before;
        d.message = `Маруся ${heal.verb} ${name === "сыр" ? "сыру" : name}: бодрости +${delta}.`;
      }
      d.fx = { n: this.fxSeq++, target: "player", kind: "heal", value: delta };
      sfx.heal();
      d.phase = "busy";
      d.actor = "player";
      this.pushHistory(d, d.message);
      this.emit();
      this.later(780, () => {
        const cur = this.duel;
        if (!cur || cur.token !== tok) return;
        if (cur.eh <= 0) this.winBattle(tok);
        else this.enemyTurn(tok);
      });
    }
  }

  private strike(mult: number) {
    const d = this.duel;
    if (!d) return { dmg: 1, crit: false };
    const crit = Math.random() < 0.1;
    const raw = this.stats.atk * mult * (crit ? 1.5 : 1) - d.edef * 0.55;
    let dmg = Math.max(1, Math.round(raw * (0.9 + Math.random() * 0.2)));
    if (d.guarding) dmg = Math.max(1, Math.round(dmg * 0.55));
    return { dmg, crit };
  }

  private pushHistory(d: Duel, line: string) {
    d.history.push(line);
    if (d.history.length > 6) d.history.shift();
  }

  private enemyTurn(tok: number) {
    const d = this.duel;
    if (!d || d.token !== tok) return;
    if (d.eh <= 0) {
      this.winBattle(tok);
      return;
    }
    d.phase = "busy";
    d.actor = "enemy";
    d.menu = "main";
    d.turn += 1;

    const wasGuarding = d.guarding;
    d.guarding = false;
    if (d.kind === "hedgehog" && !wasGuarding && d.turn % 3 === 1) {
      d.guarding = true;
      d.fx = { n: this.fxSeq++, target: "enemy", kind: "buff", value: 0 };
      d.message = "Колючий ёж свернулся в клубок! Теперь его не так-то просто поцарапать.";
      this.pushHistory(d, d.message);
      sfx.tap();
      this.emit();
      this.later(840, () => {
        const cur = this.duel;
        if (!cur || cur.token !== tok) return;
        cur.phase = "choose";
        cur.actor = null;
        cur.message = "Твой ход!";
        this.emit();
      });
      return;
    }

    let mult = 1;
    let text: string;
    if (d.kind === "frog" && Math.random() < 0.5) {
      mult = 1.5;
      text = "Лягушка прыгает со всего маху!";
    } else if (d.kind === "mole" && Math.random() < 0.45) {
      mult = 1.45;
      text = "Крот бьёт тяжёлой лапой!";
    } else if (d.kind === "badger") {
      if (d.turn % 3 === 0) {
        mult = 1.35;
        text = "Барсук размахивается и бьёт что есть силы!";
      } else if (Math.random() < 0.4) {
        text = "Барсук рычит и царапает когтями.";
      } else {
        text = "Барсук толкает Марусю тяжёлой лапой.";
      }
    } else if (d.kind === "magpie") {
      text = Math.random() < 0.5 ? "Сорока клюёт и машет крыльями!" : "Сорока норовит ущипнуть за ухо!";
    } else if (d.kind === "bat") {
      text = "Летучая мышь вцепляется и тянет силы!";
    } else if (d.kind === "hedgehog") {
      text = "Ёж разворачивается и колется иголками!";
    } else {
      text = "Противник атакует!";
    }

    const raw = d.eatk * mult - this.stats.def * 0.55;
    const dmg = Math.max(1, Math.round(raw * (0.9 + Math.random() * 0.2)));
    this.stats.hp = Math.max(0, this.stats.hp - dmg);
    d.fx = { n: this.fxSeq++, target: "player", kind: "hit", value: dmg };
    sfx.hurt();
    if (d.kind === "bat") {
      const drain = Math.round(dmg * 0.35);
      d.eh = Math.min(d.emax, d.eh + drain);
      text += ` Мышь восстановила ${drain} сил.`;
    }
    d.message = `${text} Маруся теряет ${dmg} сил.`;
    this.pushHistory(d, d.message);
    this.emit();
    this.later(950, () => {
      const cur = this.duel;
      if (!cur || cur.token !== tok) return;
      if (this.stats.hp <= 0) {
        this.loseBattle(tok);
        return;
      }
      cur.phase = "choose";
      cur.actor = null;
      cur.message = "Твой ход!";
      this.emit();
    });
  }

  private winBattle(tok: number) {
    const d = this.duel;
    if (!d || d.token !== tok) return;
    d.phase = "win";
    d.actor = null;
    d.fx = null;
    this.battlesWon += 1;
    const items: { id: ItemId; qty: number }[] = [];
    for (const drop of d.drops) {
      if (Math.random() < drop.chance) {
        items.push({ id: drop.item, qty: 1 });
        this.addItem(drop.item, 1, false);
      }
    }
    const ups = this.grantXp(d.ex);
    d.rewards = { xp: d.ex, items, levelUps: ups };
    d.message = `Победа! ${d.name} отступает. Опыт +${d.ex}.`;
    this.pushHistory(d, d.message);
    sfx.victory();
    this.later(300, () => {
      if (this.duel?.token !== tok) return;
      sfx.levelUp();
    });
    ups.forEach((lvl) => this.notice(`Новый уровень: ${lvl}! Маруся стала сильнее и выносливее.`, "good"));
    items.forEach((it) => this.notice(`Трофей: ${ITEM_DEFS[it.id].name}`, "good"));
    this.emit();
  }

  private loseBattle(tok: number) {
    const d = this.duel;
    if (!d || d.token !== tok) return;
    d.phase = "lose";
    d.actor = null;
    d.fx = null;
    d.message = "Маруся обессилела… Но дома её всегда ждут.";
    this.pushHistory(d, d.message);
    sfx.defeat();
    this.emit();
  }

  private endBattleFled(tok: number) {
    const d = this.duel;
    if (!d || d.token !== tok) return;
    const enemy = this.enemies.find((e) => e.uid === d.enemyUid);
    const now = Date.now() / 1000;
    if (enemy) enemy.cooldownUntil = now + 6;
    this.duel = null;
    this.battleToken += 1;
    this.mode = "world";
    this.clearInputs();
    this.move = null;
    this.immunityUntil = now + 2.5;
    sfx.tap();
    this.notice("Маруся убежала! Но противник никуда не делся.", "warn");
    this.emit();
    this.save();
  }

  battleContinue() {
    const d = this.duel;
    if (!d) return;
    if (d.phase !== "win" && d.phase !== "lose") return;
    const enemy = this.enemies.find((e) => e.uid === d.enemyUid);
    const now = Date.now() / 1000;
    if (d.phase === "win") {
      if (enemy) {
        enemy.alive = false;
        enemy.move = null;
        if (enemy.mapId !== "overworld" || enemy.boss) {
          enemy.dead = true;
        } else {
          enemy.respawnAt = now + 50;
        }
      }
      if (d.boss) {
        this.flags.badger = true;
        this.notice("Барсук-хранитель побеждён! Дорога к сундуку свободна.", "good");
      }
      this.immunityUntil = now + 2.5;
    } else {
      const enemyNow = enemy;
      if (enemyNow) enemyNow.cooldownUntil = now + 8;
      this.movePlayerTo(this.respawn.mapId, this.respawn.x, this.respawn.y, "down");
      this.stats.hp = Math.max(1, Math.round(this.stats.maxHp * 0.5));
      this.stats.mp = this.stats.maxMp;
      this.immunityUntil = now + 3.5;
      this.notice("Маруся очнулась у знакомого места. Силы восстановлены наполовину.", "info");
    }
    this.duel = null;
    this.battleToken += 1;
    this.mode = "world";
    this.clearInputs();
    this.move = null;
    sfx.tap();
    this.emit();
    this.save();
  }

  /* ─────────────── отрисовка мира ─────────────── */

  private render() {
    const ctx = this.ctx;
    const map = this.cur;
    if (!ctx || !map) return;
    const { cw, ch, dpr, scale } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#17201a";
    ctx.fillRect(0, 0, cw, ch);

    const vl = this.cam.x;
    const vt = this.cam.y;
    const vr = vl + cw / scale;
    const vb = vt + ch / scale;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-vl, -vt);
    drawGround(ctx, map, this.time, vl, vt, vr, vb);

    type Drawable = { y: number; z: number; fn: () => void };
    const drawables: Drawable[] = [];

    const tx0 = Math.max(0, Math.floor(vl / TS) - 1);
    const tx1 = Math.min(map.w - 1, Math.floor(vr / TS) + 1);
    const ty0 = Math.max(0, Math.floor(vt / TS) - 1);
    const ty1 = Math.min(map.h - 1, Math.floor(vb / TS) + 1);

    for (let ty = ty0; ty <= ty1; ty += 1) for (let tx = tx0; tx <= tx1; tx += 1) {
      const o = map.objs[ty * map.w + tx];
      if (!o) continue;
      if (o === O.VEIL && this.flags.veil) continue;
      const cx = (tx + 0.5) * TS;
      const by = (ty + 1) * TS;
      const seed = ((tx * 37 + ty * 91) % 1000) / 1000;
      drawables.push({ y: by, z: 0, fn: () => drawObject(ctx, o, cx, by, this.time, seed) });
    }

    for (const e of map.entities) {
      if (e.x < tx0 - 2 || e.x > tx1 + 2 || e.y < ty0 - 2 || e.y > ty1 + 4) continue;
      const cx = (e.x + 0.5) * TS;
      const by = (e.y + 1) * TS;
      switch (e.kind) {
        case "npc":
          drawables.push({ y: by, z: 1, fn: () => drawNpc(ctx, e.npc, cx, by, this.time) });
          break;
        case "chest": {
          const opened = this.opened.has(e.id);
          drawables.push({ y: by, z: 1, fn: () => drawChest(ctx, cx, by, opened, this.time) });
          break;
        }
        case "sign":
          drawables.push({ y: by, z: 1, fn: () => drawObject(ctx, O.SIGN, cx, by, this.time, 0.5) });
          break;
        case "fire":
          if (!e.hidden) drawables.push({ y: by, z: 1, fn: () => drawFire(ctx, cx, by, this.time) });
          break;
        case "altar":
          drawables.push({ y: by, z: 1, fn: () => drawAltar(ctx, cx, by, this.time, this.sparks() >= 3) });
          break;
        case "portal":
          drawables.push({ y: by, z: 1, fn: () => drawPortal(ctx, e.art, cx, by, this.time) });
          break;
        case "deco":
          if (e.art === "house") {
            drawables.push({
              y: by,
              z: 1,
              fn: () => drawHouse(ctx, e.x * TS, by, e.dw * TS, e.dh * TS, this.time),
            });
          }
          break;
        default:
          break;
      }
    }

    for (const en of this.enemies) {
      if (en.mapId !== map.id || !en.alive) continue;
      const ex = en.px * TS;
      const ey = (en.py + 0.5) * TS;
      if (ex < vl - 60 || ex > vr + 60 || ey < vt - 80 || ey > vb + 80) continue;
      drawables.push({ y: ey, z: 2, fn: () => drawEnemy(ctx, en.kind, ex, ey, this.time, Boolean(en.move)) });
    }

    const pr = this.playerRender();
    const ppx = pr.px * TS;
    const ppy = (pr.py + 0.5) * TS;
    const walk = this.move ? this.move.t : 0;
    drawables.push({
      y: ppy,
      z: 3,
      fn: () => {
        ctx.save();
        // Маруся чуть крупнее клетки — так её лучше видно на карте.
        ctx.translate(ppx, ppy);
        ctx.scale(1.12, 1.12);
        drawMarusya(ctx, 0, 0, this.player.dir, walk, this.time);
        ctx.restore();
      },
    });

    drawables.sort((a, b) => a.y - b.y || a.z - b.z);
    drawables.forEach((d) => d.fn());
    ctx.restore();

    if (map.dark) this.renderDarkness(vl, vt);
  }

  private renderDarkness(vl: number, vt: number) {
    const map = this.cur;
    const ctx = this.ctx;
    if (!map || !ctx) return;
    const { cw, ch, scale } = this.view;
    if (!this.dark) this.dark = document.createElement("canvas");
    const off = this.dark;
    if (off.width !== cw || off.height !== ch) {
      off.width = cw;
      off.height = ch;
    }
    const o = off.getContext("2d");
    if (!o) return;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, cw, ch);
    o.fillStyle = "rgba(5,7,15,0.7)";
    o.fillRect(0, 0, cw, ch);
    o.globalCompositeOperation = "destination-out";

    const punch = (wx: number, wy: number, radiusTiles: number, strength: number) => {
      const sx = (wx - vl) * scale;
      const sy = (wy - vt) * scale;
      const radius = radiusTiles * TS * scale;
      const g = o.createRadialGradient(sx, sy, 0, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.6})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      o.fillStyle = g;
      o.beginPath();
      o.arc(sx, sy, radius, 0, Math.PI * 2);
      o.fill();
    };

    const pr = this.playerRender();
    punch(pr.px * TS, (pr.py + 0.5) * TS - 8, 6.3, 0.98);

    const tx0 = Math.max(0, Math.floor(vl / TS) - 1);
    const tx1 = Math.min(map.w - 1, Math.floor(vl / scale / TS + cw / scale / TS) + 2);
    const ty0 = Math.max(0, Math.floor(vt / TS) - 1);
    const ty1 = Math.min(map.h - 1, Math.floor(vt / TS + ch / scale / TS) + 2);
    for (let ty = ty0; ty <= ty1; ty += 1) for (let tx = tx0; tx <= tx1; tx += 1) {
      if (map.objs[ty * map.w + tx] !== O.TORCH) continue;
      const flick = 0.9 + Math.sin(this.time * 9 + tx * 1.7 + ty) * 0.08;
      punch((tx + 0.5) * TS, (ty + 0.8) * TS - 6, 3.1 * flick, 0.9);
    }

    o.globalCompositeOperation = "source-over";
    ctx.setTransform(this.view.dpr, 0, 0, this.view.dpr, 0, 0);
    ctx.drawImage(off, 0, 0, cw, ch);

    // Тёплое свечение вокруг Маруси и факелов поверх темноты.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glow = (wx: number, wy: number, radiusTiles: number, alpha: number) => {
      const sx = (wx - vl) * scale;
      const sy = (wy - vt) * scale;
      const radius = radiusTiles * TS * scale;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      g.addColorStop(0, `rgba(255,186,96,${alpha})`);
      g.addColorStop(1, "rgba(255,186,96,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    glow(pr.px * TS, (pr.py + 0.5) * TS - 8, 4.4, 0.13);
    for (let ty = ty0; ty <= ty1; ty += 1) for (let tx = tx0; tx <= tx1; tx += 1) {
      if (map.objs[ty * map.w + tx] !== O.TORCH) continue;
      glow((tx + 0.5) * TS, (ty + 0.8) * TS - 6, 2.2, 0.16);
    }
    ctx.restore();
  }
}
