/* Типы уютной RPG «Маруся: тропа к звёздам». */

export type Dir = "down" | "left" | "right" | "up";

export type ItemId = "apple" | "cheese" | "milk" | "spark" | "key";
export type EnemyKind = "magpie" | "hedgehog" | "frog" | "bat" | "mole" | "badger";
export type Habitat = "forest" | "river" | "dungeon" | "clearing";
export type Theme = "meadow" | "dungeon";
export type Mode = "title" | "cutscene" | "world" | "dialogue" | "battle" | "ending";
export type NpcId = "hedgehog" | "squirrel";
export type CutsceneId = "intro" | "forest" | "brook" | "camp" | "ending";
export type ChestId = "chest-home" | "chest-maze" | "chest-forest" | "chest-east" | "d1-a" | "d2-a" | "d2-b" | "d3-spark";
export type PortalArt = "cave" | "stairsDown" | "stairsUp";
export type DecoArt = "house";

export type MapEntity =
  | { id: string; kind: "npc"; npc: NpcId; x: number; y: number }
  | { id: string; kind: "chest"; chest: ChestId; x: number; y: number }
  | { id: string; kind: "sign"; text: string; x: number; y: number }
  | { id: string; kind: "fire"; label: string; wild?: boolean; hidden?: boolean; x: number; y: number }
  | { id: string; kind: "altar"; x: number; y: number }
  | { id: string; kind: "portal"; art: PortalArt; x: number; y: number; needsKey?: boolean; to: { map: string; x: number; y: number; dir: Dir } }
  | { id: string; kind: "deco"; art: DecoArt; x: number; y: number; dw: number; dh: number };

export type EnemySpawn = { uid: string; kind: EnemyKind; level: number; x: number; y: number; boss?: boolean };

export type RpgMap = {
  id: string;
  name: string;
  theme: Theme;
  dark: boolean;
  kind: "overworld" | "dungeon";
  w: number;
  h: number;
  ground: Uint8Array;
  deco: Uint8Array;
  objs: Uint8Array;
  solid: Uint8Array;
  entities: MapEntity[];
  enemies: EnemySpawn[];
  spawn: { x: number; y: number; dir: Dir };
};

export type Stats = {
  level: number;
  xp: number;
  hp: number;
  mp: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
};

export type Notice = { id: number; text: string; tone: "info" | "good" | "warn" };
export type NoticeTone = Notice["tone"];

export type DialogueChoice = { label: string; next: string };
export type DialogueNode = {
  speaker?: string;
  text: string;
  next?: string;
  choices?: DialogueChoice[];
  enter?: (ctx: DialogueCtx) => void;
};
export type DialogueDef = { speaker: string; start: string; nodes: Record<string, DialogueNode> };

export type DialogueCtx = {
  has(item: ItemId, n?: number): boolean;
  give(item: ItemId, n: number): void;
  take(item: ItemId, n: number): void;
  flag(id: string): boolean;
  setFlag(id: string): void;
  heal(): void;
  notice(text: string, tone?: NoticeTone): void;
};

export type CutsceneSlide = { image: string; original: string; caption: string };
export type CutsceneDef = { title: string; slides: CutsceneSlide[] };

export type AbilityId = "claw" | "jump" | "purr";
export type AbilityDef = {
  id: AbilityId;
  name: string;
  desc: string;
  mp: number;
  kind: "attack" | "heal";
  mult?: number;
  healPct?: number;
};

export type EnemyTemplate = {
  name: string;
  blurb: string;
  habitat: Habitat;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  xp: number;
  aggro: number;
  chase: number;
  boss?: boolean;
  drops: { item: ItemId; chance: number }[];
};

export type EnemyStats = {
  kind: EnemyKind;
  name: string;
  blurb: string;
  habitat: Habitat;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  xp: number;
  aggro: number;
  chase: number;
  boss: boolean;
  drops: { item: ItemId; chance: number }[];
};

export type BattleFx = { n: number; target: "player" | "enemy"; kind: "hit" | "heal" | "buff"; value: number; crit?: boolean };
export type BattleRewards = { xp: number; items: { id: ItemId; qty: number }[]; levelUps: number[] };

export type BattleUi = {
  enemy: { kind: EnemyKind; name: string; blurb: string; level: number; hp: number; maxHp: number; habitat: Habitat; boss: boolean };
  player: { hp: number; maxHp: number; mp: number; maxMp: number };
  phase: "choose" | "busy" | "win" | "lose";
  message: string;
  history: string[];
  menu: "main" | "items";
  fx: BattleFx | null;
  actor: "player" | "enemy" | null;
  canFlee: boolean;
  rewards: BattleRewards | null;
};

export type DialogueUi = { speaker: string; text: string; choices: string[]; canContinue: boolean };
export type CutsceneUi = { title: string; index: number; total: number; image: string; original: string; caption: string };
export type TitleUi = { hasSave: boolean; saveLabel: string | null };

export type JournalItem = { text: string; done: boolean };

export type UiSnapshot = {
  mode: Mode;
  title: TitleUi;
  stats: Stats;
  xpNext: number;
  sparks: number;
  items: { id: ItemId; qty: number }[];
  region: string;
  mapName: string;
  hint: string;
  prompt: string | null;
  notices: Notice[];
  dialogue: DialogueUi | null;
  battle: BattleUi | null;
  cutscene: CutsceneUi | null;
  paused: boolean;
  soundOn: boolean;
  touch: boolean;
  ending: { playSeconds: number; battles: number; level: number; sparks: number } | null;
  journal: JournalItem[];
};
