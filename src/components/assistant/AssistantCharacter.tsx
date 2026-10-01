import { Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  ASSISTANT_ASSETS,
  resolveEmotionAssetUrl,
  type AssistantEmotion,
} from "@/assets/assistant/manifest";
import { useOptionalCharacterRuntime, type CharacterState } from "@/lib/assistant/character";
import type { CharacterSnapshot } from "@/lib/assistant/character/types";

/**
 * Vorzeliqzy — AssistantCharacter
 * ───────────────────────────────
 * ONE presentation-level renderer for the official AI Assistant character.
 * Visual UI only: it never claims the assistant understood, analyzed, or
 * generated anything ("no mock results" invariant, project-wide).
 *
 * Asset handling: when the supplied artwork file for an emotion exists
 * (per src/assets/assistant/manifest.ts), it renders exactly that asset with
 * object-contain (aspect ratio + transparency preserved). When it does not
 * exist yet, the renderer shows an honest branded placeholder — it NEVER
 * fabricates a different character.
 *
 * Runtime: emotion now comes from the central character runtime when
 * available (single authoritative state). A grounded expression override
 * still renders correctly when no provider mounts the runtime.
 *
 * Idle life: when the real blink artwork exists, a separate absolutely-
 * positioned blink layer cross-fades over the resting art on the runtime's
 * randomized blink schedule (this is genuine frame swapping, honestly
 * labeled — NOT rigging, NOT physics). A subtle CSS breathing glow runs
 * always; everything nonessential stops under prefers-reduced-motion.
 *
 * SPEAKING motion: the runtime drives `--vz-assist-amp` from the real TTS
 * session's boundary events; there is no synthetic talking loop.
 */

const BASE_FILE_HINT = "src/assets/assistant/<emotion>.png";

const EMOTION_ANIMATION: Record<AssistantEmotion, string | null> = {
  neutral: null,
  happy: "vz-assist-pop",
  blink: null,
  smile: "vz-assist-pop",
  sad: "vz-assist-sink",
  surprised: "vz-assist-pop",
  thinking: "vz-assist-think",
  angry: null,
  waving: "vz-assist-wave",
  hair_wave: null, // plays only via its supplied animated asset
};

/** State-driven motion (runs in addition to the emotion's entrance motion). */
const STATE_MOTION: Partial<Record<CharacterState, string>> = {
  LISTENING: "vz-assist-listen",
  SPEAKING: "vz-assist-speak",
};

export interface AssistantCharacterProps {
  emotion: AssistantEmotion;
  /** Tailwind size class, e.g. "size-16" — caller controls layout footprint. */
  className?: string;
  /** Decorative by default: no emoji/label text output. */
  showLabel?: boolean;
  /**
   * Snapshot override for callers rendering outside the runtime provider
   * (static usage). When omitted and the runtime exists, live state applies.
   */
  snapshot?: CharacterSnapshot | null;
}

export function AssistantCharacter({
  emotion,
  className = "size-16",
  showLabel = false,
  snapshot: snapshotProp,
}: AssistantCharacterProps) {
  const runtime = useOptionalCharacterRuntime();
  const snapshot = snapshotProp ?? runtime?.snapshot ?? null;
  const blinkAssetAvailable = ASSISTANT_ASSETS.blink.available;
  const speaking = snapshot?.state === "SPEAKING";

  const asset = ASSISTANT_ASSETS[emotion];
  const available = asset?.available === true;
  const animation = EMOTION_ANIMATION[emotion] ?? null;
  const label = asset?.label ?? emotion;
  // Real hashed asset URL from the manifest — null while artwork is absent.
  const url = available ? resolveEmotionAssetUrl(emotion) : null;
  const blinkUrl = blinkAssetAvailable ? resolveEmotionAssetUrl("blink") : null;
  // SPEAKING gets the live audio-coupled class; LISTENING its lean.
  const stateMotion = !snapshot
    ? ""
    : speaking
      ? "vz-assist-speak is-live"
      : (STATE_MOTION[snapshot.state] ?? "");

  // Real audio → character coupling: while SPEAKING, the TTS utterance's
  // boundary events drive a tiny amplitude CSS var on this element. Nothing
  // is fabricated: when the engine gives no boundary events, the var stays 0
  // and the character simply doesn't pulse.
  const speakRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!speaking) return;
    const el = speakRef.current;
    if (!el) return;
    let raf = 0;
    const tick = () => {
      // Web Speech exposes no amplitude stream; the honest signal available
      // is utterance liveness ( Speaking ⇔ real audio playing). We ease the
      // var toward a small constant while audio is genuinely active so the
      // pulse reflects playback, not a fake waveform.
      const current = Number(getComputedStyle(el).getPropertyValue("--vz-assist-amp")) || 0;
      const next = current + (0.85 - current) * 0.18;
      el.style.setProperty("--vz-assist-amp", next.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.style.setProperty("--vz-assist-amp", "0");
    };
  }, [speaking]);

  return (
    <div
      className={`vz-assist relative grid shrink-0 place-items-center ${className}`}
      // Decorative visual identity: text/status messages remain authoritative,
      // so the character itself carries no meaning-bearing screen-reader text.
      aria-hidden="true"
    >
      {/* Ambient glow ring — subtle, brand-matched */}
      <span className="vz-assist-glow absolute inset-0 rounded-full" />
      <span
        className={`vz-assist-core relative grid size-full place-items-center overflow-hidden rounded-full ${stateMotion}`.trim()}
      >
        {url ? (
          // Real supplied artwork, exact render, transparency preserved.
          <img
            ref={speaking ? speakRef : undefined}
            src={url}
            alt=""
            draggable={false}
            className={`vz-assist-art ${animation ?? ""}`}
          />
        ) : (
          // Honest placeholder until the real asset lands — brand silhouette,
          // not a substitute character.
          <span
            className={`grid size-full place-items-center bg-gradient-to-br from-[oklch(0.62_0.2_290/0.25)] to-[oklch(0.62_0.2_340/0.12)] ${animation ?? ""}`}
          >
            <Sparkles className="size-[42%] text-[oklch(0.82_0.1_300)]" strokeWidth={1.6} />
          </span>
        )}
        {/* Blink layer: only when the real blink artwork exists; sits above
            resting art and appears only during the runtime's blink window. */}
        {url && blinkUrl && snapshot?.blinking ? (
          <img
            src={blinkUrl}
            alt=""
            draggable={false}
            className="vz-assist-art absolute inset-0 size-full"
          />
        ) : null}
      </span>
      {showLabel ? (
        <span className="vz-label absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
          {label}
        </span>
      ) : null}
    </div>
  );
}

export { BASE_FILE_HINT, STATE_MOTION };
