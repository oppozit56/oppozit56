import { useRef, type ButtonHTMLAttributes, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  HelpCircle,
  Menu,
  PawPrint,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";

import type { RpgEngine } from "@/rpg/engine";
import type { Dir, UiSnapshot } from "@/rpg/types";
import { cn } from "@/utils/cn";

function Meter({
  label,
  icon,
  value,
  max,
  bar,
}: {
  label: string;
  icon: ReactNode;
  value: number;
  max: number;
  bar: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="flex w-[78px] shrink-0 items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-cream/55">
        {icon}
        {label}
      </span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
        <span
          className={cn("block h-full rounded-full transition-[width] duration-300", bar)}
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="w-[54px] shrink-0 text-right text-[11px] font-bold leading-none tabular-nums text-cream/70">
        {value}/{max}
      </span>
    </div>
  );
}

function TopButton({
  label,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full border border-white/12 bg-[#17130f]/75 text-cream/85 shadow-[0_8px_18px_-12px_rgba(0,0,0,.8)] backdrop-blur transition hover:border-white/25 hover:text-cream active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey disabled:pointer-events-none disabled:opacity-35 sm:size-11",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

function PadButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "flex size-11 touch-none select-none items-center justify-center rounded-2xl sm:size-12 border border-white/15 bg-[#17130f]/75 text-cream/90 shadow-[0_8px_18px_-12px_rgba(0,0,0,.9)] backdrop-blur transition active:scale-95 active:bg-[#2a231c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Hud({
  snap,
  engine,
  onHelp,
}: {
  snap: UiSnapshot;
  engine: RpgEngine;
  onHelp: () => void;
}) {
  const st = snap.stats;
  const touch = snap.touch;
  const prompt = snap.mode === "world" ? snap.prompt : null;
  const dim = snap.mode === "dialogue" ? "pointer-events-none opacity-30" : "";

  /* Удержание — Маруся идёт; короткое касание — один шаг. */
  const pressRef = useRef<{ dir: Dir; at: number } | null>(null);
  const hold = (dir: Dir) => ({
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pressRef.current = { dir, at: performance.now() };
      engine.setInput(dir, true, event.pointerId);
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => {
      engine.setInput(dir, false, event.pointerId);
      const press = pressRef.current;
      pressRef.current = null;
      if (press && press.dir === dir && performance.now() - press.at < 130) {
        engine.stepOnce(dir);
      }
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => {
      engine.setInput(dir, false, event.pointerId);
      pressRef.current = null;
    },
    onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => {
      engine.setInput(dir, false, event.pointerId);
    },
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto w-[min(68vw,330px)] rounded-[22px] border border-white/10 bg-[#17130f]/80 p-3 text-cream shadow-card backdrop-blur-md sm:p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full border border-honey/25 bg-honey/10 text-honey-soft">
              <PawPrint className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2 font-display text-[15px] leading-none tracking-[0.06em]">
                МАРУСЯ
                <span className="font-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-honey-soft">
                  ур. {st.level}
                </span>
              </p>
              <p className="mt-1 truncate text-[11px] font-bold leading-none text-cream/55">{snap.region}</p>
              <p className="mt-1.5 line-clamp-2 text-[10px] leading-snug text-cream/45 xl:hidden">{snap.hint}</p>
            </div>
            <span
              aria-label={`Звёздных искр: ${snap.sparks} из 3`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-honey/20 bg-honey/10 px-2 py-1 text-[11px] font-extrabold leading-none text-honey-soft"
            >
              <Star className="size-3 fill-honey text-honey" aria-hidden="true" />
              {snap.sparks}/3
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5 sm:mt-3">
            <Meter
              label="Силы"
              icon={<Heart className="size-3 shrink-0" aria-hidden="true" />}
              value={st.hp}
              max={st.maxHp}
              bar="bg-gradient-to-r from-[#c4685a] to-[#e08e7e]"
            />
            <Meter
              label="Бодрость"
              icon={<Sparkles className="size-3 shrink-0" aria-hidden="true" />}
              value={st.mp}
              max={st.maxMp}
              bar="bg-gradient-to-r from-[#6f93c2] to-[#93b5dd]"
            />
          </div>

          <p className="mt-2.5 hidden line-clamp-2 text-[11px] leading-snug text-cream/60 xl:block">{snap.hint}</p>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <TopButton label={snap.soundOn ? "Выключить звук" : "Включить звук"} onClick={() => engine.setSound(!snap.soundOn)}>
            {snap.soundOn ? (
              <Volume2 className="size-5" aria-hidden="true" />
            ) : (
              <VolumeX className="size-5" aria-hidden="true" />
            )}
          </TopButton>
          <TopButton label="Как играть" onClick={onHelp}>
            <HelpCircle className="size-5" aria-hidden="true" />
          </TopButton>
          <TopButton
            label="Меню и сумка"
            disabled={snap.mode !== "world"}
            onClick={() => engine.setPaused(true)}
          >
            <Menu className="size-5" aria-hidden="true" />
          </TopButton>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center gap-1.5 px-3">
        {snap.notices.map((notice) => (
          <p
            key={notice.id}
            role="status"
            className={cn(
              "notice-in flex max-w-[min(92vw,440px)] items-start gap-2 rounded-2xl border px-3.5 py-2 text-[12px] font-bold leading-snug shadow-card backdrop-blur-md",
              notice.tone === "good"
                ? "border-[#7d9a5f]/40 bg-[#1b2416]/92 text-[#dbe8c8]"
                : notice.tone === "warn"
                  ? "border-honey/40 bg-[#231a10]/92 text-[#f3dcb6]"
                  : "border-white/12 bg-[#17130f]/88 text-cream/90"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-1.5 size-1.5 shrink-0 rounded-full",
                notice.tone === "good" ? "bg-[#a8c57d]" : notice.tone === "warn" ? "bg-honey-soft" : "bg-cream/70"
              )}
            />
            {notice.text}
          </p>
        ))}
      </div>

      <div className="flex items-end justify-between gap-3 p-3 sm:p-4">
        <div className={cn(dim, "pointer-events-auto touch-none select-none", touch ? "" : "lg:hidden")}>
          <div className="grid grid-cols-3 grid-rows-3 gap-1.5">
            <span />
            <PadButton label="Идти вверх" {...hold("up")}>
              <ChevronUp className="size-5" aria-hidden="true" />
            </PadButton>
            <span />
            <PadButton label="Идти влево" {...hold("left")}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </PadButton>
            <span />
            <PadButton label="Идти вправо" {...hold("right")}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </PadButton>
            <span />
            <PadButton label="Идти вниз" {...hold("down")}>
              <ChevronDown className="size-5" aria-hidden="true" />
            </PadButton>
            <span />
          </div>
        </div>

        <p
          className={cn(
            dim,
            "hidden rounded-full border border-white/10 bg-[#17130f]/70 px-4 py-2 text-[11px] font-bold text-cream/65 backdrop-blur lg:block",
            touch && "lg:hidden"
          )}
        >
          WASD или стрелки — идти · E — действие · Esc — пауза и сумка
        </p>

        <div className={cn(dim, "flex flex-col items-end gap-2")}>
          {prompt && (
            <p className="hidden max-w-[62vw] items-center gap-1.5 rounded-2xl border border-white/12 bg-[#17130f]/85 px-3 py-2 text-[12px] font-bold leading-snug text-cream shadow-lift backdrop-blur sm:flex sm:max-w-[330px]">
              <kbd className="inline-block shrink-0 rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-wider text-honey-soft">
                {touch ? "Действие" : "E"}
              </kbd>
              <span className="min-w-0">{prompt}</span>
            </p>
          )}
          <button
            type="button"
            aria-label="Действие: поговорить, открыть, коснуться"
            onClick={() => engine.interact()}
            className={cn(
              "pointer-events-auto flex size-[68px] touch-none select-none flex-col items-center justify-center gap-0.5 rounded-full border-2 bg-[#17130f]/85 text-honey-soft shadow-card backdrop-blur transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#141c17]",
              prompt ? "border-honey-soft/80 ring-4 ring-honey/20" : "border-white/20"
            )}
          >
            <PawPrint className="size-7 sm:size-6" aria-hidden="true" />
            <span className="hidden text-[9px] font-extrabold uppercase tracking-[0.12em] sm:block">Действие</span>
          </button>
        </div>
      </div>
    </div>
  );
}
