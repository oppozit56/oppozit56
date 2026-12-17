import { useCallback, useEffect, useRef } from "react";
import { ArrowRight, Backpack, Flag, Heart, HeartPulse, Sparkles, Swords, Target } from "lucide-react";

import { drawEnemy, drawMarusya } from "@/rpg/art";
import { ABILITIES, HEAL_ITEMS, ITEM_DEFS } from "@/rpg/content";
import type { BattleAction } from "@/rpg/engine";
import type { BattleUi, Habitat, ItemId, Stats } from "@/rpg/types";
import { cn } from "@/utils/cn";

/* ─────────────── боевой фон ─────────────── */

const HABITATS: Record<Habitat, { bg: string; glow: string; ground: string; silhouette: string }> = {
  forest: {
    bg: "linear-gradient(180deg,#1b2a1a 0%,#35552f 36%,#9aa45f 62%,#7c8148 78%,#4d3f26 100%)",
    glow: "rgba(255,209,138,.4)",
    ground: "#3b3120",
    silhouette: "#182415",
  },
  river: {
    bg: "linear-gradient(180deg,#16303a 0%,#34666f 34%,#86bcbd 58%,#74b6c0 74%,#37626d 100%)",
    glow: "rgba(200,245,235,.32)",
    ground: "#223f42",
    silhouette: "#122c2c",
  },
  dungeon: {
    bg: "linear-gradient(180deg,#0d0e14 0%,#1f1d26 42%,#332c26 74%,#1e1713 100%)",
    glow: "rgba(255,168,88,.36)",
    ground: "#1d1612",
    silhouette: "#08090d",
  },
  clearing: {
    bg: "linear-gradient(180deg,#0e1830 0%,#24305a 38%,#5a4b76 64%,#956763 82%,#33262e 100%)",
    glow: "rgba(255,230,170,.3)",
    ground: "#1f1822",
    silhouette: "#0b1020",
  },
};

function StageBackdrop({ habitat }: { habitat: Habitat }) {
  const cfg = HABITATS[habitat];
  const stones = habitat === "dungeon";
  return (
    <div className="absolute inset-0" style={{ background: cfg.bg }}>
      <div className="absolute inset-0" style={{ background: `radial-gradient(62% 58% at 55% 46%, ${cfg.glow}, transparent 70%)` }} />
      <svg
        viewBox="0 0 800 400"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[64%] w-full"
        aria-hidden="true"
      >
        {stones ? (
          <g fill={cfg.silhouette}>
            <rect x="0" y="40" width="170" height="360" />
            <rect x="690" y="20" width="170" height="380" />
            <path d="M170 400V120c0-46 92-80 205-80s205 34 205 80v280H490V170c0-18-44-34-115-34s-115 16-115 34v230Z" />
            <rect x="225" y="120" width="26" height="280" opacity=".7" />
            <rect x="590" y="100" width="26" height="300" opacity=".7" />
            <path d="M60 400V170c0-40 60-64 130-64v294Z" opacity=".9" />
            <path d="M740 400V150c0-36-56-60-124-60v310Z" opacity=".9" />
          </g>
        ) : (
          <g fill={cfg.silhouette}>
            <ellipse cx="130" cy="420" rx="330" ry="160" />
            <ellipse cx="700" cy="430" rx="360" ry="170" />
            <path d="M60 400 100 190l40 210Z" />
            <path d="M74 300 100 150l26 150Z" />
            <path d="M120 400l30-160 30 160Z" />
            <path d="M620 400l34-180 34 180Z" />
            <path d="M660 400l38-220 38 220Z" />
            <path d="M700 400l28-150 28 150Z" />
            <path d="M730 400l42-260 42 260Z" />
          </g>
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-[26%]" style={{ background: `linear-gradient(180deg, transparent, ${cfg.ground})` }} />
      <div
        aria-hidden="true"
        className="absolute bottom-[6%] left-1/2 h-[18%] w-[84%] -translate-x-1/2 rounded-[50%] bg-[rgba(16,12,8,.42)] blur-[3px]"
      />
      {habitat === "clearing" && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {[
            [12, 16, 2],
            [24, 9, 1.5],
            [38, 20, 2],
            [55, 8, 1.5],
            [68, 17, 2],
            [82, 10, 1.5],
            [92, 24, 2],
          ].map(([left, top, size], i) => (
            <span
              key={i}
              className="twinkle absolute rounded-full bg-[#f6e7c0]"
              style={{ left: `${left}%`, top: `${top}%`, width: size, height: size, animationDelay: `${i * 0.4}s` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────── бойцы ─────────────── */

function FighterCanvas({
  draw,
  className,
}: {
  draw: (ctx: CanvasRenderingContext2D, t: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;
    const started = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - started) / 1000;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      draw(g, t);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [draw]);

  return <canvas ref={ref} width={520} height={560} className={cn("h-full w-full", className)} aria-hidden="true" />;
}

function paintHero(g: CanvasRenderingContext2D, t: number) {
  g.save();
  g.translate(262, 510);
  g.scale(11, 11);
  drawMarusya(g, 0, 0, "right", 0, t);
  g.restore();
}

/* ─────────────── сам бой ─────────────── */

function Bar({
  value,
  max,
  className,
}: {
  value: number;
  max: number;
  className: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-black/10">
      <span
        className={cn("block h-full rounded-full transition-[width] duration-300", className)}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}

export function BattleView({
  battle,
  stats,
  items,
  onAction,
  onContinue,
}: {
  battle: BattleUi;
  stats: Stats;
  items: { id: ItemId; qty: number }[];
  onAction: (action: BattleAction) => void;
  onContinue: () => void;
}) {
  const enemy = battle.enemy;
  const primaryRef = useRef<HTMLButtonElement>(null);
  const phase = battle.phase;
  const consumables = items.filter((it) => it.qty > 0 && HEAL_ITEMS[it.id]);

  const drawEnemySprite = useCallback(
    (g: CanvasRenderingContext2D, t: number) => {
      g.save();
      const k = enemy.kind === "badger" ? 12.5 : 16;
      g.translate(262, enemy.kind === "bat" ? 470 : 508);
      g.scale(k, k);
      drawEnemy(g, enemy.kind, 0, 0, t, false);
      g.restore();
    },
    [enemy.kind]
  );

  useEffect(() => {
    if (phase === "busy") return;
    primaryRef.current?.focus({ preventScroll: true });
  }, [phase, battle.menu]);

  const fx = battle.fx;
  const enemyShake = fx?.target === "enemy" && fx.kind === "hit" ? (fx.n % 2 === 0 ? "hit-a" : "hit-b") : "";
  const heroShake = fx?.target === "player" && fx.kind === "hit" ? (fx.n % 2 === 0 ? "hit-b" : "hit-a") : "";
  const heroHeal = fx?.target === "player" && fx.kind === "heal" ? "heal-glow" : "";
  const canAct = phase === "choose";

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#14110e] font-sans text-cocoa">
      {/* сцена занимает всё свободное место, панель — по содержимому; в невысоких окнах сцена фиксированной высоты, а панель прокручивается */}
      <div className="short:flex-none short:min-h-[42%] relative min-h-[34%] flex-1 overflow-hidden sm:min-h-[40%]">
        <StageBackdrop habitat={enemy.habitat} />

        <div
          className={cn(
            "short:w-auto short:h-[104%] short:max-w-none absolute bottom-[4%] left-[3%] aspect-[13/14] w-[40%] max-w-[300px] transition-transform duration-200",
            battle.actor === "player" && "translate-x-4 sm:translate-x-6"
          )}
        >
          <div className={cn("h-full w-full", heroShake, heroHeal)}>
            <FighterCanvas draw={paintHero} />
          </div>
        </div>

        <div
          className={cn(
            "short:w-auto short:h-[104%] short:max-w-none absolute bottom-[7%] right-[4%] aspect-[13/14] w-[38%] max-w-[300px] transition-transform duration-200",
            battle.actor === "enemy" && "-translate-x-4 sm:-translate-x-6"
          )}
        >
          <div className={cn("h-full w-full", enemyShake)}>
            <FighterCanvas draw={drawEnemySprite} />
          </div>
        </div>

        <div className="absolute right-3 top-3 w-[min(58%,300px)] rounded-2xl border border-white/12 bg-[#14110e]/72 px-3 py-2.5 text-cream shadow-lift backdrop-blur-md">
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 truncate font-display text-[13px] leading-none sm:text-[15px]">{enemy.name}</p>
            <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.14em] text-honey-soft/90">
              ур. {enemy.level}
            </span>
          </div>
          <div className="mt-2">
            <Bar value={enemy.hp} max={enemy.maxHp} className="bg-gradient-to-r from-[#b5533c] to-[#e08e7e]" />
          </div>
          <p className="mt-1.5 text-right text-[11px] font-bold tabular-nums leading-none text-cream/65">
            {enemy.hp} / {enemy.maxHp}
          </p>
        </div>

        {fx && (
          <div
            key={fx.n}
            className={cn(
              "dmg-pop pointer-events-none absolute z-20 font-display text-[30px] leading-none drop-shadow-[0_3px_0_rgba(0,0,0,.4)] sm:text-[38px]",
              fx.target === "enemy" ? "right-[12%] top-[22%] sm:top-[24%]" : "left-[12%] top-[42%] sm:top-[46%]",
              fx.kind === "hit"
                ? "text-[#ffe0b5]"
                : fx.kind === "heal"
                  ? "text-[#c6e8a6]"
                  : "text-[#d6dcff]"
            )}
          >
            {fx.kind === "hit" ? `−${fx.value}` : fx.kind === "heal" ? `+${fx.value}` : "…"}
          </div>
        )}
      </div>

      {/* панель */}
      <div
        data-battle-panel
        className="short:max-h-none short:flex-1 short:pb-3 short:pt-3 relative z-10 -mt-5 flex max-h-[66%] min-h-0 flex-none flex-col overflow-y-auto rounded-t-[28px] border-t border-white/50 bg-[#f6ecd9] px-4 pb-4 pt-4 shadow-[0_-18px_40px_-20px_rgba(0,0,0,.65)] sm:px-7 sm:pb-5 sm:pt-5"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e7d6b8] text-caramel">
            <Heart className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline gap-2 font-display text-[15px] leading-none text-cocoa-deep">
              МАРУСЯ
              <span className="font-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-caramel">
                ур. {stats.level}
              </span>
            </p>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2 sm:gap-x-5">
              <div className="flex items-center gap-2">
                <span className="w-8 shrink-0 text-[9px] font-extrabold uppercase tracking-[0.08em] text-cocoa/45">силы</span>
                <span className="min-w-0 flex-1">
                  <Bar value={battle.player.hp} max={battle.player.maxHp} className="bg-gradient-to-r from-[#c4685a] to-[#e08e7e]" />
                </span>
                <span className="w-[52px] shrink-0 text-right text-[11px] font-bold leading-none tabular-nums text-cocoa/65">
                  {battle.player.hp}/{battle.player.maxHp}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex w-8 shrink-0 items-center gap-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-cocoa/45">
                  <Sparkles className="size-3" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <Bar value={battle.player.mp} max={battle.player.maxMp} className="bg-gradient-to-r from-[#6f93c2] to-[#93b5dd]" />
                </span>
                <span className="w-[52px] shrink-0 text-right text-[11px] font-bold leading-none tabular-nums text-cocoa/65">
                  {battle.player.mp}/{battle.player.maxMp}
                </span>
              </div>
            </div>
          </div>
        </div>

        <p key={battle.message} className="fade-up mt-3.5 min-h-[2.6rem] text-[14px] font-extrabold leading-snug text-cocoa sm:text-[15px]">
          {battle.message}
        </p>
        {battle.history.length > 1 && (
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-cocoa/50">
            {battle.history.slice(-3, -1).join(" ")}
          </p>
        )}

        {phase === "win" && battle.rewards && (
          <div className="fade-up mt-4 rounded-[22px] border border-moss/30 bg-[#e9eedd] p-4">
            <p className="font-display text-[20px] leading-none text-moss">Победа!</p>
            <p className="mt-2 text-sm font-bold leading-snug text-cocoa/80">
              Опыт +{battle.rewards.xp}
              {battle.rewards.levelUps.length > 0 && (
                <span className="text-moss"> · новый уровень: {battle.rewards.levelUps.join(", ")}!</span>
              )}
            </p>
            {battle.rewards.items.length > 0 && (
              <p className="mt-1 text-[13px] leading-snug text-cocoa/65">
                Трофеи: {battle.rewards.items.map((it) => ITEM_DEFS[it.id].name).join(", ")}.
              </p>
            )}
            <button
              ref={primaryRef}
              type="button"
              onClick={onContinue}
              className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-cocoa px-6 text-sm font-extrabold leading-none text-cream shadow-lift transition hover:bg-cocoa-deep active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
            >
              Продолжить
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {phase === "lose" && (
          <div className="fade-up mt-4 rounded-[22px] border border-[#b5533c]/30 bg-[#f6e3da] p-4">
            <p className="font-display text-[20px] leading-none text-[#9d4530]">Маруся устала…</p>
            <p className="mt-2 text-sm leading-snug text-cocoa/80">
              Но дома её всегда ждут. Она очнётся у последнего места отдыха, а противник останется ни с чем.
            </p>
            <button
              ref={primaryRef}
              type="button"
              onClick={onContinue}
              className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-cocoa px-6 text-sm font-extrabold leading-none text-cream shadow-lift transition hover:bg-cocoa-deep active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
            >
              Очнуться у костра
            </button>
          </div>
        )}

        {(phase === "choose" || phase === "busy") && (
          <>
            {battle.menu === "items" ? (
              <div className="mt-3">
                {consumables.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-cocoa/20 bg-cream/60 px-4 py-3 text-[13px] leading-snug text-cocoa/65">
                    В сумке нет ничего съестного. Придётся справляться лапками!
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {consumables.map((it, index) => {
                      const effect = HEAL_ITEMS[it.id];
                      return (
                        <button
                          key={it.id}
                          ref={index === 0 ? primaryRef : undefined}
                          type="button"
                          disabled={!canAct}
                          onClick={() => onAction({ type: "item", id: it.id })}
                          className="flex items-center gap-2.5 rounded-2xl border border-cocoa/12 bg-[#f7eddb] px-3 py-2.5 text-left transition hover:border-caramel/40 hover:bg-[#fffaf0] disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-extrabold leading-tight text-cocoa">
                              {ITEM_DEFS[it.id].name} ×{it.qty}
                            </span>
                            <span className="mt-0.5 block text-[10.5px] font-bold leading-tight text-cocoa/50">
                              {effect?.hp ? `силы +${effect.hp}` : `бодрость +${effect?.mp ?? 0}`}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mt-2.5">
                  <button
                    ref={consumables.length === 0 ? primaryRef : undefined}
                    type="button"
                    onClick={() => onAction({ type: "menu", menu: "main" })}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-cocoa/20 px-4 text-[13px] font-bold text-cocoa transition hover:bg-[#efe0c6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
                  >
                    Назад к приёмам
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ABILITIES.map((ab, index) => {
                  const Icon = ab.id === "claw" ? Swords : ab.id === "jump" ? Target : HeartPulse;
                  const disabled = !canAct || battle.player.mp < ab.mp;
                  return (
                    <button
                      key={ab.id}
                      ref={index === 0 ? primaryRef : undefined}
                      type="button"
                      disabled={disabled}
                      onClick={() => onAction({ type: "skill", id: ab.id })}
                      className={cn(
                        "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]",
                        index === 0
                          ? "bg-cocoa text-cream shadow-lift hover:bg-cocoa-deep"
                          : "border border-cocoa/12 bg-[#f7eddb] text-cocoa hover:border-caramel/40 hover:bg-[#fffaf0]"
                      )}
                    >
                      <Icon className="size-5 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-extrabold leading-tight">{ab.name}</span>
                        <span className={cn("mt-0.5 block text-[10.5px] font-bold leading-tight", index === 0 ? "text-cream/60" : "text-cocoa/50")}>
                          {ab.mp === 0 ? "без затрат" : `${ab.mp} бодрости`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {battle.menu === "main" && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!canAct}
                  onClick={() => onAction({ type: "menu", menu: "items" })}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-cocoa/20 px-4 text-[13px] font-bold text-cocoa transition hover:bg-[#efe0c6] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
                >
                  <Backpack className="size-4" aria-hidden="true" />
                  Предметы
                </button>
                <button
                  type="button"
                  disabled={!canAct || !battle.canFlee}
                  onClick={() => onAction({ type: "flee" })}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-bold text-cocoa/60 transition hover:bg-[#efe0c6] hover:text-cocoa disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6ecd9]"
                >
                  <Flag className="size-4" aria-hidden="true" />
                  Сбежать
                </button>
                {phase === "busy" && (
                  <span className="ml-auto text-[11px] font-extrabold uppercase tracking-[0.16em] text-cocoa/35">
                    …
                  </span>
                )}
              </div>
            )}
          </>
        )}

        <p className="mt-3 text-[11px] leading-snug text-cocoa/45">
          {enemy.boss
            ? "Сторож не отпустит просто так: сбежать из этого боя нельзя."
            : "Бой пошаговый: сначала действует Маруся, потом противник. «Сбежать» получается не всегда."}
        </p>
      </div>
    </div>
  );
}
