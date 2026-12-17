import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleCheck,
  Compass,
  Flame,
  Footprints,
  HelpCircle,
  MoonStar,
  PawPrint,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from "lucide-react";

import { HERO_POSTER, SCENE_IMAGES, TITLE_POSTER } from "@/rpg/content";
import type { RpgEngine } from "@/rpg/engine";
import type { CutsceneUi, UiSnapshot } from "@/rpg/types";
import { cn } from "@/utils/cn";

/* ─────────────── постер с поддержкой оригиналов ─────────────── */

export function Poster({
  image,
  original,
  alt,
  className,
}: {
  image: string;
  original: string;
  alt: string;
  className?: string;
}) {
  const [useOriginal, setUseOriginal] = useState(true);
  useEffect(() => {
    setUseOriginal(true);
  }, [original]);
  return (
    // Если оригинала ещё нет в /originals, картинка молча подменяется встроенной.
    <img
      src={useOriginal ? original : image}
      alt={alt}
      draggable={false}
      className={className}
      onError={() => {
        if (useOriginal) setUseOriginal(false);
      }}
    />
  );
}

/* ─────────────── обложка ─────────────── */

const FEATURES = [
  { Icon: Compass, label: "открытый мир" },
  { Icon: Swords, label: "противники и бои" },
  { Icon: Footprints, label: "лабиринт и норы" },
  { Icon: Flame, label: "костры и привалы" },
];

export function TitleView({ snap, engine, onHelp }: { snap: UiSnapshot; engine: RpgEngine; onHelp: () => void }) {
  const [armed, setArmed] = useState(false);
  const hasSave = snap.title.hasSave;

  return (
    <div className="absolute inset-0 z-50 overflow-y-auto bg-[#17120e] text-cream">
      <div className="relative min-h-full">
        <img
          src={TITLE_POSTER.image}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_100%_at_15%_20%,rgba(20,14,10,.3)_0%,rgba(20,14,10,.86)_55%,#14100c_100%)]" />

        <div className="relative mx-auto grid min-h-[100svh] w-full max-w-[1240px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.04fr_1fr] lg:gap-12 lg:px-10">
          <div className="fade-up">
            <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-honey-soft/85">
              <Sparkles className="size-4" aria-hidden="true" />
              Уютная RPG · история в десяти главах
            </p>
            <h1 className="mt-4 font-display text-[clamp(3.3rem,11vw,6.2rem)] leading-[0.88] tracking-[0.01em] text-cream">
              МАРУСЯ
            </h1>
            <p className="mt-4 flex items-center gap-3 font-script text-[clamp(1.9rem,4.8vw,2.9rem)] leading-none text-honey-soft">
              <span aria-hidden="true" className="hidden h-px w-10 bg-honey-soft/45 sm:block" />
              Тропа к звёздам
            </p>

            <p className="mt-6 max-w-[52ch] text-[15px] leading-relaxed text-cream/80 sm:text-base">
              Кошечка Маруся собрала узелок и вышла из домика на опушке. Впереди — открытый лес, норы за ручьём и
              три звёздные искры, без которых не зажжётся созвездие Большой Кошечки. Исследуй, сражайся, плутай по
              лабиринту и помоги Марусе дойти до звёзд.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {FEATURES.map(({ Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold leading-none text-cream/75"
                >
                  <Icon className="size-3.5 text-honey-soft" aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {hasSave ? (
                <>
                  <button
                    type="button"
                    onClick={() => engine.continueGame()}
                    className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-honey px-6 text-[15px] font-extrabold leading-none text-[#2b1c0e] shadow-[0_14px_30px_-16px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.35)] transition hover:bg-honey-soft active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#17120e]"
                  >
                    <Play className="size-4" aria-hidden="true" />
                    Продолжить поход
                  </button>
                  <button
                    type="button"
                    onClick={() => (armed ? engine.startNew() : setArmed(true))}
                    className={cn(
                      "inline-flex h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-extrabold leading-none transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#17120e]",
                      armed
                        ? "border-[#d98a6a]/70 bg-[#3a1e16]/80 text-[#ffd9c6]"
                        : "border-white/20 bg-white/5 text-cream/85 hover:bg-white/10"
                    )}
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {armed ? "Точно начать заново?" : "Новая игра"}
                  </button>
                  <button
                    type="button"
                    onClick={onHelp}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-bold text-cream/65 transition hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey"
                  >
                    <HelpCircle className="size-4" aria-hidden="true" />
                    Как играть
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => engine.startNew()}
                    className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-honey px-6 text-[15px] font-extrabold leading-none text-[#2b1c0e] shadow-[0_14px_30px_-16px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.35)] transition hover:bg-honey-soft active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#17120e]"
                  >
                    <Play className="size-4" aria-hidden="true" />
                    Начать поход
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onHelp}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-sm font-bold text-cream/85 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey"
                  >
                    <HelpCircle className="size-4" aria-hidden="true" />
                    Как играть
                  </button>
                </>
              )}
            </div>
            <p className="mt-3 min-h-[1.2rem] text-sm leading-snug text-cream/55">
              {hasSave && !armed && snap.title.saveLabel ? `Сохранение: ${snap.title.saveLabel}.` : ""}
              {hasSave && armed ? "Новая игра перепишет сохранение. Нажми ещё раз, если точно решила." : ""}
              {!hasSave ? "Поход начинается у домика на опушке. Не спеши — лесу некуда торопиться." : ""}
            </p>

            <p className="mt-7 text-[11px] leading-relaxed text-cream/40">
              {snap.touch
                ? "Стрелки на экране — идти, «Действие» — говорить, открывать и касаться. Всё остальное — в меню."
                : "WASD или стрелки — идти · E, Enter или пробел — действие · Esc — пауза и сумка."}
            </p>
          </div>

          <div className="relative mx-auto h-[330px] w-full max-w-[520px] sm:h-[420px] lg:h-[540px]">
            <div className="absolute left-[5%] top-[6%] w-[86%] -rotate-[3deg]">
              <figure className="rounded-[22px] border border-white/12 bg-[#f8efe0] p-2.5 pb-11 shadow-card sm:p-3 sm:pb-12">
                <Poster
                  image={TITLE_POSTER.image}
                  original={TITLE_POSTER.original}
                  alt="Маруся в платочке с узелком выходит из домика на опушке"
                  className="aspect-[3/2] w-full rounded-[15px] object-cover"
                />
                <figcaption className="absolute inset-x-0 bottom-3.5 text-center font-script text-[20px] leading-none text-cocoa/80 sm:text-[23px]">
                  Пора в дорогу!
                </figcaption>
              </figure>
            </div>

            <div className="floaty absolute -bottom-1 right-0 w-[44%] rotate-[6deg] sm:right-[2%]">
              <figure className="rounded-[18px] border border-white/12 bg-[#f8efe0] p-2 pb-8 shadow-lift">
                <Poster
                  image={HERO_POSTER.image}
                  original={HERO_POSTER.original}
                  alt="Маруся в платочке в голубой горошек перед зеркалом"
                  className="aspect-[3/2] w-full rounded-[11px] object-cover"
                />
                <figcaption className="absolute inset-x-0 bottom-2.5 text-center font-script text-[16px] leading-none text-cocoa/75 sm:text-lg">
                  Настоящая путешественница!
                </figcaption>
              </figure>
            </div>

            <div
              aria-hidden="true"
              className="absolute right-[1%] top-[2%] grid size-24 rotate-[8deg] place-items-center rounded-full border-2 border-dashed border-honey-soft/60 bg-[#17120e]/85 text-center font-display text-[13px] leading-tight text-honey-soft shadow-lift sm:size-28 sm:text-[15px]"
            >
              <span>
                <PawPrint className="mx-auto mb-1 size-5" />
                звёздный
                <span className="block text-[10px] uppercase tracking-[0.14em] text-honey-soft/70">поход</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────── заставки между этапами ─────────────── */

export function CutsceneView({
  cs,
  onNext,
  onSkip,
}: {
  cs: CutsceneUi;
  onNext: () => void;
  onSkip: () => void;
}) {
  const nextRef = useRef<HTMLButtonElement>(null);
  const last = cs.index >= cs.total - 1;

  useEffect(() => {
    nextRef.current?.focus();
  }, [cs.index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        onSkip();
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNext, onSkip]);

  return (
    <div className="absolute inset-0 z-50 flex flex-col overflow-y-auto bg-[#120e0a] text-cream">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30 blur-2xl"
        style={{ backgroundImage: `url(${cs.image})`, backgroundSize: "cover", backgroundPosition: "center" }}
      />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(100%_100%_at_50%_20%,rgba(18,14,10,.4),rgba(18,14,10,.92))]" />

      <div className="relative flex min-h-full flex-col px-4 py-4 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-honey-soft/85">
            Заставка · {cs.title}
          </p>
          <button
            type="button"
            onClick={onSkip}
            className="rounded-full px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-cream/55 transition hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey"
          >
            Пропустить
          </button>
        </header>

        <div className="flex flex-1 items-center justify-center py-5 sm:py-7">
          <figure key={cs.index} className="img-in w-full max-w-3xl">
            <div className="rounded-[26px] border border-white/12 bg-[#f8efe0] p-2.5 pb-4 shadow-card sm:p-3 sm:pb-5">
              <Poster
                image={cs.image}
                original={cs.original}
                alt={cs.caption}
                className="aspect-[3/2] w-full rounded-[17px] object-cover"
              />
              <figcaption className="mt-3 px-2 text-center font-script text-[20px] leading-snug text-cocoa sm:mt-4 sm:text-[24px]">
                {cs.caption}
              </figcaption>
            </div>
          </figure>
        </div>

        <footer className="flex flex-col items-center gap-4 pb-2 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: cs.total }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === cs.index ? "w-6 bg-honey-soft" : "w-2.5 bg-white/20"
                )}
              />
            ))}
          </div>
          <button
            ref={nextRef}
            type="button"
            onClick={onNext}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-honey px-6 text-sm font-extrabold leading-none text-[#2b1c0e] shadow-[0_14px_30px_-16px_rgba(0,0,0,.9),inset_0_1px_0_rgba(255,255,255,.35)] transition hover:bg-honey-soft active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#120e0a]"
          >
            {last ? "В путь!" : "Дальше"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
}

/* ─────────────── финал ─────────────── */

function makeStars(count: number) {
  let seed = 20240517;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, (_, id) => ({
    id,
    left: rnd() * 100,
    top: rnd() * 100,
    size: rnd() > 0.82 ? 2.6 : 1.5,
    delay: rnd() * 4,
    opacity: 0.3 + rnd() * 0.55,
  }));
}

const STARS = makeStars(64);

export function EndingView({ snap, engine }: { snap: UiSnapshot; engine: RpgEngine }) {
  const ending = snap.ending;
  const [armed, setArmed] = useState(false);
  if (!ending) return null;
  const minutes = Math.floor(ending.playSeconds / 60);
  const seconds = Math.floor(ending.playSeconds % 60);
  const stats = [
    { label: "Уровень Маруси", value: String(ending.level) },
    { label: "Побед в боях", value: String(ending.battles) },
    { label: "Время в походе", value: `${minutes}:${String(seconds).padStart(2, "0")}` },
    { label: "Звёздных искр", value: `${ending.sparks} / 3` },
  ];

  return (
    <div className="absolute inset-0 z-50 overflow-y-auto bg-[#0b101c] text-cream">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        {STARS.map((star) => (
          <span
            key={star.id}
            className="twinkle absolute rounded-full bg-[#f6e7c0]"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_0%,rgba(52,78,132,.45),transparent_65%),radial-gradient(70%_60%_at_50%_105%,rgba(217,154,62,.3),transparent_70%)]" />
      </div>

      <div className="relative mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.04fr_1fr] lg:items-center lg:gap-12">
          <figure className="relative mx-auto w-full max-w-[540px] lg:mx-0">
            <div
              aria-hidden="true"
              className="absolute inset-x-4 -bottom-2 top-4 rotate-[1.4deg] rounded-[30px] border border-white/10 bg-[#1a2233] shadow-lift"
            />
            <div className="relative -rotate-[1.2deg] rounded-[28px] border border-white/12 bg-[#f8efe0] p-3 pb-14 shadow-card sm:p-4 sm:pb-16">
              <Poster
                image={SCENE_IMAGES.s10}
                original="/originals/panel-10.jpg"
                alt="Маруся спит клубочком под звёздным небом у тёплых углей костра"
                className="aspect-[3/2] w-full rounded-[18px] object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-5 text-center font-script text-[22px] leading-none text-cocoa/80 sm:text-2xl">
                Сладких снов, Маруся…
              </figcaption>
            </div>
            <span
              aria-hidden="true"
              className="absolute -right-2 -top-3 rotate-[10deg] rounded-full border-2 border-dashed border-honey/60 bg-[#f8efe0] px-3 py-2 font-display text-[11px] leading-none text-caramel shadow-lift sm:-right-4"
            >
              поход пройден
            </span>
          </figure>

          <div className="fade-up">
            <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-honey-soft/85">
              <MoonStar className="size-4" aria-hidden="true" />
              Ночь под звёздами
            </p>
            <h1 className="mt-3 font-display text-[clamp(2.1rem,5.4vw,3.4rem)] leading-[1.04] text-cream">
              Сладких снов, Маруся!
            </h1>
            <p className="mt-3 font-script text-[26px] leading-none text-honey-soft">А завтра — новое приключение…</p>
            <p className="mt-5 text-[15px] leading-relaxed text-cream/80">
              Три искры собраны, звёздная завеса растаяла, и над лесом зажглось созвездие Большой Кошечки. Маруся
              спит у тёплых углей, а тропинка за её спиной всё ещё пахнет хвоей и приключениями. Спасибо, что
              проводила её до звёзд.
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-3">
              {stats.map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <dt className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-cream/45">{item.label}</dt>
                  <dd className="mt-1.5 font-display text-[24px] leading-none text-cream">{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => engine.continueAfterEnding()}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-honey px-5 text-sm font-extrabold leading-none text-[#2b1c0e] shadow-[0_14px_30px_-16px_rgba(0,0,0,.9)] transition hover:bg-honey-soft active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b101c]"
              >
                <PawPrint className="size-4" aria-hidden="true" />
                Продолжить прогулку
              </button>
              <button
                type="button"
                onClick={() => (armed ? engine.startNew() : setArmed(true))}
                className={cn(
                  "inline-flex h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-bold leading-none transition active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-honey focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b101c]",
                  armed ? "border-[#d98a6a]/70 bg-[#3a1e16]/70 text-[#ffd9c6]" : "border-white/20 bg-white/5 text-cream/80 hover:bg-white/10"
                )}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                {armed ? "Точно начать заново?" : "Пройти поход заново"}
              </button>
            </div>
            <p className="mt-3 min-h-[1.2rem] text-xs leading-snug text-cream/45">
              {armed ? "Новая игра начнётся с утра в домике на опушке." : "После финала можно ещё погулять по лесу."}
            </p>
          </div>
        </div>

        <section className="mt-12 rounded-[26px] border border-white/10 bg-white/5 p-5 backdrop-blur-sm sm:mt-16 sm:p-6">
          <h2 className="font-display text-[18px] leading-none text-cream">Дневник похода</h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {snap.journal.map((item) => (
              <li key={item.text} className="flex items-start gap-2.5 text-sm leading-snug">
                <CircleCheck
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 shrink-0", item.done ? "text-[#a8c57d]" : "text-cream/25")}
                />
                <span className={item.done ? "text-cream/85" : "text-cream/45"}>{item.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="mt-8 text-center text-xs leading-relaxed text-cream/35">
          Маруся: Тропа к звёздам · уютная RPG · открытый мир, противники, лабиринт и Каменные норы
        </p>
      </div>
    </div>
  );
}
