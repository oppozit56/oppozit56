import { useEffect, useRef, useState } from "react";
import {
  Backpack,
  BookOpen,
  Check,
  CircleCheck,
  Heart,
  HelpCircle,
  PawPrint,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { ABILITIES, ITEM_DEFS, MAX_LEVEL } from "@/rpg/content";
import type { RpgEngine } from "@/rpg/engine";
import type { UiSnapshot } from "@/rpg/types";
import { cn } from "@/utils/cn";

type Tab = "bag" | "hero" | "journal" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "bag", label: "Сумка" },
  { id: "hero", label: "Маруся" },
  { id: "journal", label: "Записи" },
  { id: "settings", label: "Настройки" },
];

/* ─────────────── пауза ─────────────── */

export function PauseMenu({
  snap,
  engine,
  onHelp,
}: {
  snap: UiSnapshot;
  engine: RpgEngine;
  onHelp: () => void;
}) {
  const [tab, setTab] = useState<Tab>("bag");
  const [armed, setArmed] = useState(false);
  const resumeRef = useRef<HTMLButtonElement>(null);
  const st = snap.stats;

  useEffect(() => {
    resumeRef.current?.focus({ preventScroll: true });
  }, []);

  const xpBase = st.level <= 1 ? 0 : Math.max(0, snap.xpNext - 1);
  const xpPct = st.level < MAX_LEVEL && snap.xpNext > xpBase ? Math.min(100, Math.max(0, ((st.xp - xpBase) / (snap.xpNext - xpBase)) * 100)) : 100;

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-[#0c0a08]/65 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Пауза"
        className="fade-up flex max-h-[93svh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] border border-cocoa/15 bg-cream text-cocoa shadow-card sm:rounded-[28px]"
      >
        <div className="flex items-center gap-3 border-b border-cocoa/10 bg-[#f7eddb] px-5 py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-cocoa/15 bg-cream text-caramel">
            <PawPrint className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[19px] leading-none text-cocoa-deep">Пауза</p>
            <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-cocoa/40">
              Маруся · Тропа к звёздам
            </p>
          </div>
          <button
            type="button"
            aria-label="Продолжить игру"
            onClick={() => engine.setPaused(false)}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-cocoa/12 bg-cream/70 text-cocoa/75 transition hover:bg-cream hover:text-cocoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-4 pt-3.5 sm:px-5">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setArmed(false);
              }}
              className={cn(
                "rounded-full px-4 py-2 text-[13px] font-extrabold leading-none transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-cream",
                tab === item.id ? "bg-cocoa text-cream shadow-lift" : "bg-[#efe0c6] text-cocoa/75 hover:bg-[#e8d6b6]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === "bag" && (
            <div>
              <h3 className="flex items-center gap-2 font-display text-[17px] leading-none text-cocoa-deep">
                <Backpack className="size-4 text-caramel" aria-hidden="true" />
                Узелок и кармашки
              </h3>
              {snap.items.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-cocoa/20 bg-[#f7eddb] px-4 py-4 text-sm leading-relaxed text-cocoa/65">
                  Пока в сумке пусто. Оглядись по сторонам: на опушке и в лесу много сундуков, а кое-что можно
                  получить и у местных жителей.
                </p>
              ) : (
                <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {snap.items.map((item) => (
                    <li key={item.id} className="rounded-2xl border border-cocoa/10 bg-[#f7eddb] p-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-extrabold leading-tight text-cocoa">{ITEM_DEFS[item.id].name}</p>
                        <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 text-[11px] font-extrabold leading-none text-cocoa/60">
                          ×{item.qty}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-cocoa/65">{ITEM_DEFS[item.id].desc}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[12px] leading-relaxed text-cocoa/50">
                Яблоко, сыр и молоко можно использовать в бою. Искры и ключ — сюжетные находки, их не съесть.
              </p>
            </div>
          )}

          {tab === "hero" && (
            <div>
              <h3 className="flex items-center gap-2 font-display text-[17px] leading-none text-cocoa-deep">
                <Heart className="size-4 text-caramel" aria-hidden="true" />
                Маруся
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {[
                  { label: "Уровень", value: String(st.level) },
                  { label: "Силы", value: `${st.hp} / ${st.maxHp}` },
                  { label: "Бодрость", value: `${st.mp} / ${st.maxMp}` },
                  { label: "Атака", value: String(st.atk) },
                  { label: "Защита", value: String(st.def) },
                  { label: "Скорость", value: String(st.spd) },
                ].map((cell) => (
                  <div key={cell.label} className="rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-3.5 py-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cocoa/40">{cell.label}</p>
                    <p className="mt-1.5 font-display text-[19px] leading-none text-cocoa">{cell.value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cocoa/40">Опыт</p>
                  <p className="text-[11px] font-bold tabular-nums text-cocoa/55">
                    {st.level >= MAX_LEVEL ? "максимальный уровень" : `${st.xp} / ${snap.xpNext}`}
                  </p>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-cocoa/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-honey to-[#f0d08a] transition-[width] duration-300" style={{ width: `${xpPct}%` }} />
                </div>
              </div>

              <h4 className="mt-4 flex items-center gap-2 text-[13px] font-extrabold text-cocoa/75">
                <Sparkles className="size-3.5 text-caramel" aria-hidden="true" />
                Приёмы в бою
              </h4>
              <ul className="mt-2 grid gap-2">
                {ABILITIES.map((ab) => (
                  <li key={ab.id} className="rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-3.5 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[13px] font-extrabold leading-tight text-cocoa">{ab.name}</p>
                      <span className="shrink-0 text-[11px] font-bold leading-none text-cocoa/50">
                        {ab.mp === 0 ? "без затрат" : `${ab.mp} бодрости`}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-cocoa/65">{ab.desc}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "journal" && (
            <div>
              <h3 className="flex items-center gap-2 font-display text-[17px] leading-none text-cocoa-deep">
                <BookOpen className="size-4 text-caramel" aria-hidden="true" />
                Записи о походе
              </h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-cocoa/60">{snap.hint}</p>
              <ul className="mt-3 grid gap-2">
                {snap.journal.map((item) => (
                  <li
                    key={item.text}
                    className={cn(
                      "flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-[13px] font-bold leading-snug",
                      item.done ? "border-moss/25 bg-[#e9eedd] text-cocoa/75" : "border-cocoa/10 bg-[#f7eddb] text-cocoa/65"
                    )}
                  >
                    <CircleCheck
                      aria-hidden="true"
                      className={cn("mt-0.5 size-4 shrink-0", item.done ? "text-moss" : "text-cocoa/25")}
                    />
                    <span className="min-w-0 flex-1">{item.text}</span>
                    <span
                      className={cn(
                        "mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase leading-none tracking-[0.08em]",
                        item.done ? "bg-moss text-cream" : "bg-cocoa/8 text-cocoa/45"
                      )}
                    >
                      {item.done ? "сделано" : "впереди"}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[12px] leading-relaxed text-cocoa/50">
                Карта леса: опушка с домиком — на юго-западе, Сосновый бор — в центре, Зелёный лабиринт — к северу от
                него, Туманный ручей с мостом — на востоке, Каменные норы — за ручьём. Звёздная поляна прячется за
                лабиринтом.
              </p>
            </div>
          )}

          {tab === "settings" && (
            <div>
              <h3 className="font-display text-[17px] leading-none text-cocoa-deep">Настройки</h3>
              <div className="mt-3 grid gap-2.5">
                <button
                  type="button"
                  onClick={() => engine.setSound(!snap.soundOn)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-4 py-3.5 text-left transition hover:border-caramel/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
                >
                  <span className="flex items-center gap-3">
                    {snap.soundOn ? (
                      <Volume2 className="size-5 text-caramel" aria-hidden="true" />
                    ) : (
                      <VolumeX className="size-5 text-cocoa/45" aria-hidden="true" />
                    )}
                    <span className="text-sm font-extrabold text-cocoa">Звук</span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-extrabold leading-none",
                      snap.soundOn ? "bg-moss text-cream" : "bg-cocoa/10 text-cocoa/55"
                    )}
                  >
                    {snap.soundOn ? "включён" : "выключен"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onHelp}
                  className="flex items-center gap-3 rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-4 py-3.5 text-left transition hover:border-caramel/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
                >
                  <HelpCircle className="size-5 text-caramel" aria-hidden="true" />
                  <span className="text-sm font-extrabold text-cocoa">Как играть</span>
                </button>

                <button
                  type="button"
                  onClick={() => (armed ? engine.restart() : setArmed(true))}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel",
                    armed
                      ? "border-[#b5533c]/50 bg-[#f6e3da] text-[#9d4530]"
                      : "border-cocoa/10 bg-[#f7eddb] text-cocoa hover:border-caramel/40"
                  )}
                >
                  <RotateCcw className="size-5 text-caramel" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold">{armed ? "Точно начать заново?" : "Начать поход заново"}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-cocoa/55">
                      {armed
                        ? "Нажми ещё раз — прогресс будет потерян."
                        : "Маруся снова проснётся в домике на опушке."}
                    </span>
                  </span>
                </button>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-cocoa/50">
                Игра сохраняется сама: после боёв, находок, отдыха у костров и при переходе между локациями.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cocoa/10 bg-[#f7eddb] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onHelp}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-bold text-cocoa/60 transition hover:bg-[#efe0c6] hover:text-cocoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
          >
            <HelpCircle className="size-4" aria-hidden="true" />
            Как играть
          </button>
          <button
            ref={resumeRef}
            type="button"
            onClick={() => engine.setPaused(false)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-cocoa px-6 text-sm font-extrabold leading-none text-cream shadow-lift transition hover:bg-cocoa-deep active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7eddb]"
          >
            <Check className="size-4" aria-hidden="true" />
            Продолжить
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────── справка ─────────────── */

const HELP_SECTIONS: { title: string; text: string }[] = [
  {
    title: "Цель похода",
    text: "Собрать три звёздные искры, открыть звёздную завесу на Звёздной поляне и зажечь созвездие Большой Кошечки. Одна искра спрятана в Зелёном лабиринте, вторая — у белки Ириски (она очень любит сыр), третья — в Каменных норах за ручьём.",
  },
  {
    title: "Как идти",
    text: "WASD или стрелки на клавиатуре. На телефоне и планшете — стрелки в левом нижнем углу экрана. Маруся ходит по клеточкам и не проходит сквозь воду, деревья и изгороди.",
  },
  {
    title: "Действие",
    text: "E, Enter или пробел; на сенсорном экране — круглая кнопка «Действие». Так Маруся разговаривает, открывает сундуки, читает таблички, отдыхает у костров и касается звёздных камней. Подойди к объекту или встань рядом с ним.",
  },
  {
    title: "Бой",
    text: "Противники начинают бой, если подойти близко. Бой пошаговый: Маруся выбирает приём, предмет или побег, затем отвечает противник. «Коготки» бесплатны, «Прыжок» и «Мурлыканье» тратят бодрость. Сбежать можно не от каждого, а от сторожа нор — нельзя вовсе.",
  },
  {
    title: "Костры и сохранение",
    text: "У костра Маруся восстанавливает силы, а игра сохраняется. Если она проиграет бой, то очнётся у последнего места отдыха с половиной сил. Дома на опушке тоже можно отдохнуть.",
  },
  {
    title: "Что ещё стоит знать",
    text: "На поверхности противники через время возвращаются, а в Каменных норах — нет. В норах темно: светятся только факелы и сама Маруся. Сундук в лабиринте даёт искру и ржавый ключ — без ключа дверь в норы заперта. Надписи на табличках подсказывают дорогу.",
  },
];

export function HelpModal({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-[70] flex items-center justify-center bg-[#0c0a08]/75 p-3 backdrop-blur-sm sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Как играть"
        data-modal="help"
        className="fade-up flex max-h-[92svh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-cocoa/15 bg-cream text-cocoa shadow-card"
      >
        <div className="flex items-center gap-3 border-b border-cocoa/10 bg-[#f7eddb] px-5 py-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-cocoa/15 bg-cream text-caramel">
            <HelpCircle className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[19px] leading-none text-cocoa-deep">Как играть</p>
            <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-cocoa/40">
              Маруся · Тропа к звёздам
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Закрыть справку"
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-cocoa/12 bg-cream/70 text-cocoa/75 transition hover:bg-cream hover:text-cocoa focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <dl className="grid gap-2.5 sm:grid-cols-2">
            {HELP_SECTIONS.map((section) => (
              <div key={section.title} className="rounded-2xl border border-cocoa/10 bg-[#f7eddb] p-3.5">
                <dt className="text-[13px] font-extrabold leading-tight text-cocoa">{section.title}</dt>
                <dd className="mt-1.5 text-[12.5px] leading-relaxed text-cocoa/70">{section.text}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-cocoa/10 bg-[#f7eddb] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full bg-cocoa px-6 text-sm font-extrabold leading-none text-cream shadow-lift transition hover:bg-cocoa-deep active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7eddb]"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
