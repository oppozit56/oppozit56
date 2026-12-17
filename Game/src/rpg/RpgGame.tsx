import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { RpgEngine } from "./engine";
import { BattleView } from "./ui/BattleView";
import { DialogueView } from "./ui/DialogueView";
import { Hud } from "./ui/Hud";
import { HelpModal, PauseMenu } from "./ui/Menus";
import { CutsceneView, EndingView, TitleView } from "./ui/Screens";

export default function RpgGame() {
  const [engine] = useState(() => new RpgEngine());
  const snap = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    engine.attach(canvas);
    // Небольшой отладочный доступ: помогает автотестам и не мешает игре.
    (window as unknown as { __marusya?: RpgEngine }).__marusya = engine;
    return () => engine.detach();
  }, [engine]);

  const inWorld = snap.mode === "world" || snap.mode === "dialogue";

  return (
    <div className="relative h-[100svh] w-full select-none overflow-hidden bg-[#141c17] font-sans text-cream">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full touch-none" aria-label="Мир Маруси" />

      {snap.mode === "title" && (
        <TitleView snap={snap} engine={engine} onHelp={() => setHelp(true)} />
      )}

      {inWorld && <Hud snap={snap} engine={engine} onHelp={() => setHelp(true)} />}

      {snap.mode === "cutscene" && snap.cutscene && (
        <CutsceneView cs={snap.cutscene} onNext={() => engine.nextCutscene()} onSkip={() => engine.skipCutscene()} />
      )}

      {snap.mode === "dialogue" && snap.dialogue && (
        <DialogueView
          dialogue={snap.dialogue}
          onAdvance={() => engine.dialogueAdvance()}
          onChoose={(index) => engine.dialogueChoose(index)}
        />
      )}

      {snap.mode === "battle" && snap.battle && (
        <BattleView
          battle={snap.battle}
          stats={snap.stats}
          items={snap.items}
          onAction={(action) => engine.battleAction(action)}
          onContinue={() => engine.battleContinue()}
        />
      )}

      {snap.mode === "ending" && snap.ending && <EndingView snap={snap} engine={engine} />}

      {snap.mode === "world" && snap.paused && (
        <PauseMenu snap={snap} engine={engine} onHelp={() => setHelp(true)} />
      )}

      {help && <HelpModal onClose={() => setHelp(false)} />}
    </div>
  );
}
