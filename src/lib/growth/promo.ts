/**
 * Vorzeliqzy — Organic Growth Foundation: promo content generator
 * ────────────────────────────────────────────────────────────────
 * FOUNDATION ONLY (brief §7): deterministic, template-based generation of
 * structured promotional copy from a REAL existing creation. NOT an AI
 * engine — the generator id is recorded so a future provider-backed AI
 * generation can replace the template set without changing callers.
 *
 * HONESTY:
 *  - Source of truth is always the real output (title/ref from the real
 *    record); generated copy is clearly separate metadata.
 *  - No performance claims, no engagement numbers, no "will go viral".
 *  - Every generated field is deterministic: same input → same output.
 */

import {
  promoIdOf,
  stableHash,
  type ActingIdentity,
  type GrowthOutputType,
  type PromoContent,
} from "./types";

/* ─── The provider-ready seam ────────────────────────────────────────────── */

export interface PromoSource {
  outputType: GrowthOutputType;
  outputRef: string;
  /** The real title of the referenced output. */
  title: string;
  /** Real, user-chosen context (optional, never fabricated). */
  tone?: "neutral" | "energetic" | "calm" | undefined;
}

export interface PromoGenerator {
  readonly id: string;
  generate(
    source: PromoSource,
    variant: number,
  ): {
    title: string;
    shortDescription: string;
    caption: string;
    callToAction: string;
    attributionText: string;
  };
}

/**
 * Deterministic template generator (v1). Variants rotate templates by
 * hashing the source ref — same input + variant → identical copy.
 */
export class TemplatePromoGenerator implements PromoGenerator {
  readonly id = "template-v1";

  generate(
    source: PromoSource,
    variant: number,
  ): {
    title: string;
    shortDescription: string;
    caption: string;
    callToAction: string;
    attributionText: "Made with Vorzeliqzy";
  } {
    const t = source.title.trim() || "Untitled creation";
    const kind = kindLabel(source.outputType);
    const h = stableHash(`${source.outputRef}:${variant}`);
    const pick = <T>(arr: T[]): T => arr[h % arr.length]!;

    const title = pick([`${t}`, `${t} — ${kind} by me`, `${t} · made on my phone`]);

    const shortDescription = pick([
      `A ${kind.toLowerCase()} I created with Vorzeliqzy.`,
      `My latest ${kind.toLowerCase()}, built in the Vorzeliqzy ${studioFor(source.outputType)}.`,
      `${t}: a ${kind.toLowerCase()} made with Vorzeliqzy.`,
    ]);

    const caption = pick([
      `${t} 🎬 Just wrapped this ${kind.toLowerCase()} with Vorzeliqzy — fully on my phone.`,
      `New ${kind.toLowerCase()} drop: ${t}. Edited end-to-end in Vorzeliqzy.`,
      `${t} — started from a template, made it mine, all in Vorzeliqzy.`,
    ]);

    const callToAction = pick([
      "Try it free on Vorzeliqzy",
      "Make your own in Vorzeliqzy",
      "Edit yours on Vorzeliqzy",
    ]);

    return {
      title,
      shortDescription,
      caption,
      callToAction,
      attributionText: "Made with Vorzeliqzy" as const,
    };
  }
}

function kindLabel(t: GrowthOutputType): string {
  switch (t) {
    case "video":
      return "Video";
    case "photo":
      return "Photo edit";
    case "audio":
      return "Audio";
    case "animation":
      return "Animation";
    case "template":
      return "Template";
    case "effect":
      return "Effect";
    default:
      return "Creation";
  }
}

function studioFor(t: GrowthOutputType): string {
  switch (t) {
    case "video":
      return "Video Studio";
    case "photo":
      return "Photo Studio";
    case "audio":
      return "Audio Studio";
    case "animation":
      return "Animation Studio";
    default:
      return "app";
  }
}

/** The single generator instance the app uses (swap point for a real AI provider). */
export const promoGenerator: PromoGenerator = new TemplatePromoGenerator();

/**
 * Generates + validates a PromoContent record for a real creation.
 * Deterministic per (output, variant); the caller persists it via the store.
 */
export function generatePromoContent(
  acting: ActingIdentity,
  source: PromoSource,
  variant: number,
): { ok: boolean; error: string | null; promo: PromoContent | null } {
  if (!source.title.trim()) {
    return { ok: false, error: "The creation needs a real title first.", promo: null };
  }
  const generated = promoGenerator.generate(source, variant);
  const promo: PromoContent = {
    promoId: promoIdOf(source.outputType, source.outputRef, variant),
    accountId: acting.accountId,
    accountKind: acting.kind,
    outputType: source.outputType,
    outputRef: source.outputRef,
    sourceTitle: source.title.trim(),
    title: generated.title,
    shortDescription: generated.shortDescription,
    caption: generated.caption,
    callToAction: generated.callToAction,
    attributionText: generated.attributionText,
    generator: "template-v1",
    variant: Math.max(0, Math.min(9, Math.floor(variant))),
    scope: "local",
    createdAt: Date.now(),
  };
  return { ok: true, error: null, promo };
}
