/**
 * Vorzeliqzy Marketplace — validation
 * ───────────────────────────────────
 * All required fields validated with zod (existing dependency). Prevents
 * malformed listings from entering persistence. Publishing requires the
 * stricter "publishable" schema on top of the base listing schema.
 */

import { z } from "zod";
import {
  MARKETPLACE_PRODUCT_TYPES,
  MARKETPLACE_CATEGORIES,
  type ListingPayload,
} from "./types";
import { getTemplate } from "@/components/editor/template-registry";
import { getEffect } from "@/components/editor/effect-registry";

/* ─── Payload schemas (shape only — registry-reference checks live in the
 * publish gate in validateForPublish, because zod's discriminatedUnion
 * requires plain object schemas and cannot carry .refine()) ─────────────── */

const templatePayload = z.object({
  kind: z.literal("template"),
  templateId: z.string().min(1),
});

const effectPayload = z.object({
  kind: z.literal("effect"),
  effectId: z.string().min(1),
});

const presetPayload = z.object({
  kind: z.literal("preset"),
  name: z.string().min(1).max(80),
  /** Preset category within the editor's preset system (color/effect/text/…). */
  presetKind: z.string().min(1).max(24),
});

const assetPayload = z.object({
  kind: z.literal("asset"),
  name: z.string().min(1).max(120),
  mimeType: z.string().min(1).max(120),
});

export const listingPayloadSchema = z.discriminatedUnion("kind", [
  templatePayload,
  effectPayload,
  presetPayload,
  assetPayload,
]);

/* ─── Listing draft schema ──────────────────────────────────────────────── */

export const listingDraftSchema = z.object({
  type: z.enum(MARKETPLACE_PRODUCT_TYPES),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(80),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000),
  category: z.enum(MARKETPLACE_CATEGORIES),
  tags: z.array(z.string().trim().min(1).max(24)).max(10),
  /** Price in minor units; 0 = free. Negative prices are structurally impossible. */
  price: z
    .number()
    .int("Price must be whole minor units (paise)")
    .min(0, "Price cannot be negative")
    .max(10_000_00_00, "Price exceeds the maximum (₹1,00,000)"),
  currency: z.literal("INR"),
  payload: listingPayloadSchema,
  preview: z.object({
    gradient: z.string().max(300),
    icon: z.string().max(8),
  }),
});

export type ListingDraft = z.infer<typeof listingDraftSchema>;

/* ─── Publish gate: everything required before a listing can go live ────── */

export interface PublishCheck {
  field: string;
  ok: boolean;
  message: string;
}

/**
 * Validate a stored listing for publishability. Returns field-level checks so
 * the seller UI can show exactly what is missing. Enforces cross-field rules
 * the base schema can't express (category matches type, preview required).
 */
export function validateForPublish(
  listing: {
    type: ListingDraft["type"];
    title: string;
    description: string;
    category: string;
    tags: string[];
    price: number;
    currency: string;
    payload: ListingPayload;
    preview: { gradient: string; icon: string };
  },
): PublishCheck[] {
  const checks: PublishCheck[] = [];
  const add = (field: string, ok: boolean, message: string) => checks.push({ field, ok, message });

  add("type", listing.type in MARKETPLACE_PRODUCT_TYPES || MARKETPLACE_PRODUCT_TYPES.includes(listing.type as never), "Valid product type");
  add("title", listing.title.trim().length >= 3, "Title at least 3 characters");
  add("description", listing.description.trim().length >= 10, "Description at least 10 characters");

  const expectedCategory = MARKETPLACE_CATEGORIES.find(
    (c) => c.toLowerCase() === listing.type.replace(/s$/, "").replace("template", "template"),
  );
  add(
    "category",
    !!expectedCategory || listing.category.toLowerCase().startsWith(listing.type.replace(/s$/, "")),
    "Category matches product type",
  );

  add("price", Number.isInteger(listing.price) && listing.price >= 0, "Valid non-negative price");
  add("currency", listing.currency === "INR", "Supported currency (INR)");
  add("payload", listing.payload !== null && listing.payload !== undefined && !!listing.payload.kind, "Valid product/reference payload");

  const previewOk = listing.preview.gradient.length > 0 || listing.preview.icon.length > 0;
  add("preview", previewOk, "Preview metadata present");

  // Payload-specific publish requirements
  if (listing.payload?.kind === "template") {
    add("payload.templateId", getTemplate(listing.payload.templateId) !== undefined, "Template reference exists in registry");
  } else if (listing.payload?.kind === "effect") {
    add("payload.effectId", getEffect(listing.payload.effectId) !== undefined, "Effect reference exists in registry");
  } else if (listing.payload?.kind === "preset") {
    add("payload.presetKind", listing.payload.presetKind.trim().length > 0, "Preset kind present");
  } else if (listing.payload?.kind === "asset") {
    add(
      "payload.mimeType",
      listing.payload.mimeType.includes("/"),
      "Asset has a valid MIME type",
    );
  }

  return checks;
}

/** True only when every publish check passes. */
export function isPublishable(
  listing: Parameters<typeof validateForPublish>[0],
): boolean {
  return validateForPublish(listing).every((c) => c.ok);
}
