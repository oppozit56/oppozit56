import s01 from "@/assets/scenes/scene-01.webp";
import s02 from "@/assets/scenes/scene-02.webp";
import s03 from "@/assets/scenes/scene-03.webp";
import s04 from "@/assets/scenes/scene-04.webp";
import s05 from "@/assets/scenes/scene-05.webp";
import s06 from "@/assets/scenes/scene-06.webp";
import s07 from "@/assets/scenes/scene-07.webp";
import s08 from "@/assets/scenes/scene-08.webp";
import s09 from "@/assets/scenes/scene-09.webp";
import s10 from "@/assets/scenes/scene-10.webp";

import type {
  AbilityDef,
  AbilityId,
  ChestId,
  CutsceneDef,
  CutsceneId,
  CutsceneSlide,
  DialogueCtx,
  DialogueDef,
  DialogueNode,
  EnemyKind,
  EnemyStats,
  EnemyTemplate,
  ItemId,
  JournalItem,
  NpcId,
} from "./types";

/* ─────────────── Предметы ─────────────── */

export const ITEM_DEFS: Record<ItemId, { name: string; desc: string }> = {
  apple: { name: "Яблоко", desc: "Хрустящее яблоко из сада. Восстанавливает 22 силы." },
  cheese: { name: "Сыр", desc: "Кусочек сыра. Белка Ириска очень обрадуется гостинцу. В бою возвращает 8 бодрости." },
  milk: { name: "Молоко", desc: "Крынка тёплого молока. Восстанавливает 40 силы." },
  spark: { name: "Звёздная искра", desc: "Маленькая искорка, упавшая с неба. Три такие открывают звёздную завесу." },
  key: { name: "Ржавый ключ", desc: "Старинный ключ с узором из звёздочек. Похоже, он от Каменных нор." },
};

export const ITEM_ORDER: ItemId[] = ["apple", "cheese", "milk", "key", "spark"];

export const HEAL_ITEMS: Partial<Record<ItemId, { hp?: number; mp?: number; verb: string; battle: boolean }>> = {
  apple: { hp: 22, verb: "съесть", battle: true },
  cheese: { mp: 8, verb: "съесть", battle: true },
  milk: { hp: 40, verb: "выпить", battle: true },
};

/* ─────────────── Маруся ─────────────── */

export const MAX_LEVEL = 6;
export const XP_TO_LEVEL: Record<number, number> = { 2: 28, 3: 70, 4: 130, 5: 200, 6: 280 };

export function deriveStats(level: number) {
  const n = Math.max(1, Math.min(MAX_LEVEL, level));
  return {
    maxHp: 44 + 9 * (n - 1),
    maxMp: 14 + 3 * (n - 1),
    atk: 10 + 2 * (n - 1),
    def: 4 + (n - 1),
    spd: 7 + (n - 1),
  };
}

export const ABILITIES: AbilityDef[] = [
  { id: "claw", name: "Коготки", desc: "Быстрый удар передними лапками. Ничего не стоит.", mp: 0, kind: "attack", mult: 1 },
  {
    id: "jump",
    name: "Прыжок",
    desc: "Маруся прыгает на противника с разбега. Почти вдвое сильнее обычного удара.",
    mp: 5,
    kind: "attack",
    mult: 1.9,
  },
  {
    id: "purr",
    name: "Мурлыканье",
    desc: "Тёплое мурчание успокаивает и затягивает царапины. Лечит 42% сил.",
    mp: 4,
    kind: "heal",
    healPct: 0.42,
  },
];

export function abilityById(id: AbilityId): AbilityDef {
  return ABILITIES.find((a) => a.id === id) ?? ABILITIES[0];
}

/* ─────────────── Противники ─────────────── */

export const ENEMY_KINDS: Record<EnemyKind, EnemyTemplate> = {
  magpie: {
    name: "Сорока-воровка",
    blurb: "Тащит всё блестящее. И не только блестящее.",
    habitat: "forest",
    hp: 20,
    atk: 6,
    def: 1,
    spd: 9,
    xp: 12,
    aggro: 4.5,
    chase: 2.6,
    drops: [{ item: "apple", chance: 0.35 }],
  },
  hedgehog: {
    name: "Колючий ёж",
    blurb: "Сворачивается в клубок и пыхтит. Попробуй подступись!",
    habitat: "forest",
    hp: 28,
    atk: 7,
    def: 4,
    spd: 4,
    xp: 14,
    aggro: 3.6,
    chase: 1.7,
    drops: [{ item: "cheese", chance: 0.3 }],
  },
  frog: {
    name: "Лягушка-прыгунья",
    blurb: "Квакает на весь ручей и прыгает выше собственных глаз.",
    habitat: "river",
    hp: 22,
    atk: 6,
    def: 2,
    spd: 6,
    xp: 17,
    aggro: 4.2,
    chase: 2.2,
    drops: [{ item: "apple", chance: 0.3 }],
  },
  bat: {
    name: "Летучая мышь",
    blurb: "Живёт в норах и пьёт силы, как малиновый сок.",
    habitat: "dungeon",
    hp: 20,
    atk: 7,
    def: 1,
    spd: 8,
    xp: 22,
    aggro: 5,
    chase: 2.4,
    drops: [],
  },
  mole: {
    name: "Крот-копатель",
    blurb: "Тяжёлая лапа, суровый характер.",
    habitat: "dungeon",
    hp: 30,
    atk: 8,
    def: 3,
    spd: 3,
    xp: 24,
    aggro: 4.4,
    chase: 1.9,
    drops: [{ item: "apple", chance: 0.4 }],
  },
  badger: {
    name: "Барсук-хранитель",
    blurb: "Сторожит третью искру в самой глубине Каменных нор.",
    habitat: "dungeon",
    hp: 88,
    atk: 10,
    def: 5,
    spd: 5,
    xp: 80,
    aggro: 6,
    chase: 2.1,
    boss: true,
    drops: [{ item: "milk", chance: 1 }],
  },
};

export function enemyStats(kind: EnemyKind, level: number): EnemyStats {
  const t = ENEMY_KINDS[kind];
  const f = 1 + 0.3 * (level - 1);
  const g = 1 + 0.18 * (level - 1);
  return {
    kind,
    name: t.name,
    blurb: t.blurb,
    habitat: t.habitat,
    level,
    maxHp: Math.round(t.hp * f),
    atk: Math.round(t.atk * g),
    def: t.def + Math.floor((level - 1) / 2),
    spd: t.spd,
    xp: Math.round(t.xp * f),
    aggro: t.aggro,
    chase: t.chase,
    boss: Boolean(t.boss),
    drops: t.drops,
  };
}

/* ─────────────── Сундуки и таблички ─────────────── */

export const CHESTS: Record<ChestId, { items: Partial<Record<ItemId, number>> }> = {
  "chest-home": { items: { cheese: 1, apple: 2 } },
  "chest-maze": { items: { spark: 1, key: 1 } },
  "chest-forest": { items: { apple: 2 } },
  "chest-east": { items: { milk: 1, apple: 1 } },
  "d1-a": { items: { apple: 1, cheese: 1 } },
  "d2-a": { items: { milk: 1 } },
  "d2-b": { items: { apple: 2 } },
  "d3-spark": { items: { spark: 1, milk: 1 } },
};

export const SIGN_TEXTS: Record<string, string> = {
  "sign-home": "На востоке — ручей, за ним Каменные норы. К северу, за сосновым бором, — Зелёный лабиринт.",
  "sign-maze": "Зелёный лабиринт. Вход с южной стороны. Говорят, в самой середине спрятан сундук.",
  "sign-brook": "Туманный ручей. Мост — прямо по тропинке. За ручьём начинаются Каменные норы.",
  "sign-north": "К Звёздной поляне ведёт тропинка в обход лабиринта, с левой стороны.",
};

/* ─────────────── Заставки ─────────────── */

export function originalPanel(n: number): string {
  return `/originals/panel-${String(n).padStart(2, "0")}.jpg`;
}

function slide(image: string, panel: number, caption: string): CutsceneSlide {
  return { image, original: originalPanel(panel), caption };
}

export const SCENE_IMAGES: Record<string, string> = { s01, s02, s03, s04, s05, s06, s07, s08, s09, s10 };

export const CUTSCENES: Record<CutsceneId, CutsceneDef> = {
  intro: {
    title: "Утро в домике у опушки",
    slides: [
      slide(s01, 1, "Решила кошечка отправиться в поход. Пора собирать вещи!"),
      slide(s02, 2, "Аккуратно сложила яблоко, сыр, клубок, блокнот и фляжку в платок."),
    ],
  },
  forest: {
    title: "Лесная тропинка",
    slides: [slide(s07, 7, "Шла лесом, слушала пение птиц и следила за порхающей бабочкой.")],
  },
  brook: {
    title: "Туманный ручей",
    slides: [slide(s08, 8, "Перешла через ручей по бревну — почти не пошатнулась!")],
  },
  camp: {
    title: "Привал у костра",
    slides: [
      slide(
        s09,
        9,
        "Нашла уютную полянку и устроила привал. Развела маленький костёр и сварила суп из собранных грибов."
      ),
    ],
  },
  ending: {
    title: "Ночь под звёздами",
    slides: [
      slide(s10, 10, "Ночь. Звёзды сияют. Кошечка сладко спит. Завтра её ждут новые приключения!"),
    ],
  },
};

export const TITLE_POSTER = { image: s06, original: originalPanel(6) };
export const HERO_POSTER = { image: s05, original: originalPanel(5) };

/* ─────────────── Диалоги ─────────────── */

function sparkCount(ctx: DialogueCtx): number {
  return ctx.has("spark", 3) ? 3 : ctx.has("spark", 2) ? 2 : ctx.has("spark", 1) ? 1 : 0;
}

function hedgehogDialogue(ctx: DialogueCtx): DialogueDef {
  const speaker = "Ёжик Пых";
  if (ctx.flag("met-hedgehog")) {
    const n = sparkCount(ctx);
    let text: string;
    if (ctx.flag("ending")) {
      text = "Созвездие Большой Кошечки сияет над лесом. Красота-то какая! Спасибо тебе, Маруся.";
    } else if (n >= 3) {
      text = "Три искры при тебе! Ступай на Звёздную поляну — она к северу от лабиринта, за звёздной завесой. Завеса тебя пропустит.";
    } else if (ctx.has("key")) {
      text = `Ключ у тебя есть, а искр пока ${n} из трёх. Каменные норы за ручьём ждут. Да не забудь про белку Ириску — она та ещё любительница сыра.`;
    } else {
      text = "Как поиски, Маруся? Одна искра в Зелёном лабиринте, вторая — у белки Ириски, третья — в Каменных норах. Всё у тебя получится!";
    }
    return {
      speaker,
      start: "start",
      nodes: {
        start: {
          text,
          choices: [
            { label: "Спасибо, Пых!", next: "bye" },
            { label: "Напомни, где искать", next: "remind" },
          ],
        },
        remind: {
          text: "Лабиринт — к северу от опушки, за сосновым бором. Белка Ириска живёт у тропинки, что ведёт к лабиринту. А Каменные норы — за ручьём, на каменистом берегу.",
          next: "start",
        },
        bye: { text: "Счастливого пути! И береги лапки." },
      },
    };
  }
  return {
    speaker,
    start: "hi",
    nodes: {
      hi: {
        enter: (c) => {
          c.setFlag("met-hedgehog");
          c.give("apple", 1);
          c.notice("Ёжик Пых дал яблоко", "good");
        },
        text: "Здравствуй, Маруся! Собираешься в поход? Возьми яблоко в дорогу. Сегодня ночью на Звёздной поляне зажжётся Большая Кошечка. Только вот беда: три звёздные искры рассыпались по округе…",
        next: "task",
      },
      task: {
        text: "Одну искру спрятал Зелёный лабиринт. Вторую отдаст белка Ириска — она очень любит сыр. А третья укрыта в Каменных норах за ручьём; вход заперт, но ключ, говорят, лежит всё в том же лабиринте.",
        choices: [
          { label: "Где искать лабиринт?", next: "lab" },
          { label: "Что за белка?", next: "sq" },
          { label: "Спасибо, побегу!", next: "bye" },
        ],
      },
      lab: {
        text: "Иди по тропинке на восток, потом на север. Лабиринт из высоких кустов не пропустишь: вход в него — с южной стороны. В самой середине стоит сундук.",
        next: "task",
      },
      sq: {
        text: "Белка Ириска живёт у тропинки к лабиринту. Сыр она любит больше всего на свете. Кажется, в домике на опушке был сундук с припасами — загляни.",
        next: "task",
      },
      bye: { text: "Счастливого пути! И береги лапки." },
    },
  };
}

function squirrelDialogue(ctx: DialogueCtx): DialogueDef {
  const speaker = "Белка Ириска";
  if (ctx.flag("trade")) {
    return {
      speaker,
      start: "start",
      nodes: {
        start: {
          text: ctx.flag("ending")
            ? "Как же хорошо, что ты заглянула! Созвездие сияет — и сыр был очень вкусный."
            : "Спасибо ещё раз за сыр! Если пойдёшь к Каменным норам, помни: в них темно, но звёздные искры светятся сами.",
        },
      },
    };
  }
  if (ctx.has("cheese")) {
    return {
      speaker,
      start: "ask",
      nodes: {
        ask: {
          text: "Ой! У тебя ведь сыр? Я чувствую его за версту! Поменяемся? У меня есть звёздная искра.",
          choices: [
            { label: "Угостить сыром", next: "trade" },
            { label: "Сначала посмотрю, что ещё есть", next: "later" },
          ],
        },
        trade: {
          enter: (c) => {
            c.take("cheese", 1);
            c.give("spark", 1);
            c.setFlag("trade");
            c.notice("Получена звёздная искра!", "good");
          },
          text: "Сыр! Мой любимый! Спасибо, Маруся. Держи звёздную искру — я берегла её для звёздного часа. И не потеряй: в походе всё пригодится.",
        },
        later: {
          text: "Конечно-конечно. Я подожду, я терпеливая.",
          next: "ask",
        },
      },
    };
  }
  return {
    speaker,
    start: "start",
    nodes: {
      start: {
        text: "Ох, как же хочется сыра… Маруся, если найдёшь кусочек — принеси, а я уж отблагодарю!",
      },
    },
  };
}

export function buildDialogue(npc: NpcId, ctx: DialogueCtx): DialogueDef {
  const nodes: Record<string, DialogueNode> = {};
  const def = npc === "hedgehog" ? hedgehogDialogue(ctx) : squirrelDialogue(ctx);
  Object.assign(nodes, def.nodes);
  return { speaker: def.speaker, start: def.start, nodes };
}

/* ─────────────── Подсказки и дневник ─────────────── */

export type JournalCtx = {
  flag(id: string): boolean;
  has(item: ItemId, n?: number): boolean;
  sparks: number;
};

export function buildJournal(ctx: JournalCtx): JournalItem[] {
  return [
    { text: "Собрать три звёздные искры", done: ctx.sparks >= 3 },
    { text: "Найти сундук в Зелёном лабиринте", done: ctx.has("key") },
    { text: "Угостить белку Ириску сыром", done: ctx.flag("trade") },
    { text: "Открыть Каменные норы ржавым ключом", done: ctx.flag("dungeon") },
    { text: "Одолеть Барсука-хранителя в норах", done: ctx.flag("badger") },
    { text: "Зажечь созвездие на Звёздной поляне", done: ctx.flag("ending") },
  ];
}

export function questHint(ctx: JournalCtx): string {
  if (ctx.flag("ending")) return "Созвездие сияет. Можно просто гулять по лесу и любоваться.";
  if (ctx.sparks >= 3) return "Все три искры собраны! Ступай на Звёздную поляну — она к северу от лабиринта.";
  const parts: string[] = [];
  if (!ctx.has("key")) parts.push("искра в Зелёном лабиринте");
  if (!ctx.flag("trade")) parts.push(ctx.has("cheese") ? "белка Ириска ждёт сыр" : "искра у белки Ириски (она любит сыр)");
  if (!ctx.flag("badger")) parts.push("третья искра — в Каменных норах за ручьём");
  if (!parts.length) return "Искры почти собраны. Оглянись вокруг — может, что-то ждёт в сундуке.";
  return `Осталось: ${parts.join("; ")}.`;
}
