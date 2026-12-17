import { useEffect, useRef } from "react";
import { ChevronRight, PawPrint } from "lucide-react";

import type { DialogueUi } from "@/rpg/types";
import { cn } from "@/utils/cn";

export function DialogueView({
  dialogue,
  onAdvance,
  onChoose,
}: {
  dialogue: DialogueUi;
  onAdvance: () => void;
  onChoose: (index: number) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [dialogue.speaker, dialogue.text]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Enter" || event.code === "Space") {
        if (!dialogue.canContinue) return;
        event.preventDefault();
        onAdvance();
        return;
      }
      const match = /^Digit([1-9])$/.exec(event.code);
      if (match) {
        const index = Number(match[1]) - 1;
        if (index < dialogue.choices.length) {
          event.preventDefault();
          onChoose(index);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialogue, onAdvance, onChoose]);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-end">
      <div className="w-full bg-[linear-gradient(180deg,rgba(18,14,10,0)_0%,rgba(18,14,10,.45)_38%,rgba(18,14,10,.86)_100%)] px-3 pb-3 pt-16 sm:px-6 sm:pb-6 sm:pt-24">
        <div
          ref={cardRef}
          tabIndex={-1}
          role="dialog"
          aria-label={`${dialogue.speaker}: ${dialogue.text}`}
          onClick={() => {
            if (dialogue.canContinue) onAdvance();
          }}
          className={cn(
            "pointer-events-auto mx-auto w-full max-w-3xl rounded-[26px] border border-[#5a3b26]/15 bg-cream p-4 text-cocoa shadow-card outline-none fade-up focus-visible:ring-2 focus-visible:ring-honey sm:p-6",
            dialogue.canContinue && "cursor-pointer"
          )}
        >
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#efe0c6] text-caramel">
              <PawPrint className="size-4" aria-hidden="true" />
            </span>
            <p className="font-display text-[15px] leading-none text-cocoa-deep">{dialogue.speaker}</p>
            <span className="ml-auto hidden text-[10px] font-extrabold uppercase tracking-[0.16em] text-cocoa/35 sm:block">
              {dialogue.choices.length > 0 ? "Выбери ответ" : "Enter или клик — дальше"}
            </span>
          </div>

          <p key={dialogue.text} className="fade-up mt-3 text-[15px] leading-relaxed text-cocoa/90 sm:text-base">
            {dialogue.text}
          </p>

          {dialogue.choices.length > 0 ? (
            <div className="mt-4 grid gap-2">
              {dialogue.choices.map((choice, index) => (
                <button
                  key={choice}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onChoose(index);
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-cocoa/10 bg-[#f7eddb] px-3.5 py-3 text-left text-[14px] font-bold leading-snug text-cocoa transition hover:border-caramel/40 hover:bg-[#fffaf0] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel focus-visible:ring-offset-2 focus-visible:ring-offset-cream"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-full border border-cocoa/15 bg-cream font-display text-[13px] leading-none text-cocoa/60"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">{choice}</span>
                  <ChevronRight className="size-4 shrink-0 text-cocoa/35" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cocoa px-4 py-2 text-[13px] font-bold leading-none text-cream">
                Дальше
                <ChevronRight className="size-4" aria-hidden="true" />
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
