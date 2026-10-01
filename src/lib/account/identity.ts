/**
 * Vorzeliqzy — Account + Cloud Data Foundation: device identity
 * ─────────────────────────────────────────────────────────────
 * The marketplace foundation minted a device-local `usr_*` identity
 * (vz_marketplace.identity.v1). This module READS that identity as the
 * LEGACY MIGRATION KEY — it never mints account identity and never creates
 * a new device identity (that stays the marketplace store's job).
 *
 * Strict no-duplication rule: the marketplace store remains the only writer
 * of vz_marketplace.identity.v1; this module is read-only.
 */

export const LEGACY_IDENTITY_KEY = "vz_marketplace.identity.v1";

interface LegacyIdentityShape {
  userId?: unknown;
  sellerName?: unknown;
  createdAt?: unknown;
}

export interface DeviceIdentity {
  userId: string;
  sellerName: string;
  createdAt: number;
}

export function readDeviceIdentity(): DeviceIdentity | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_IDENTITY_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as LegacyIdentityShape;
    if (typeof obj.userId !== "string" || !obj.userId.startsWith("usr_")) return null;
    return {
      userId: obj.userId,
      sellerName: typeof obj.sellerName === "string" ? obj.sellerName : "My Studio",
      createdAt: typeof obj.createdAt === "number" ? obj.createdAt : 0,
    };
  } catch {
    return null;
  }
}
