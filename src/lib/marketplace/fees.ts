/**
 * Vorzeliqzy Marketplace — platform fee (single authoritative calculation)
 * ────────────────────────────────────────────────────────────────────────
 * 0.7% of the applicable completed marketplace transaction amount.
 *
 * This is the ONLY fee formula in the codebase. UI components must call this,
 * never re-derive the math (brief §12).
 *
 * Rounding is deterministic and currency-appropriate: for INR, the smallest
 * practical unit users see is the paisa, so fees are computed in paise and
 * rounded half-up (never float-accumulated). sellerNet is always
 * gross − fee, so fee + net === gross by construction.
 */

export const PLATFORM_FEE_RATE = 0.007; // 0.7%

/** Round half-up to the nearest integer (banker-friendly for positive values). */
function roundHalfUp(x: number): number {
  return Math.floor(x + 0.5);
}

/**
 * Compute the 0.7% platform fee for a gross amount given in minor units
 * (paise for INR). Deterministic, idempotent, integer-safe.
 */
export function calculatePlatformFee(grossMinor: number): number {
  if (!Number.isFinite(grossMinor)) return 0;
  if (grossMinor <= 0) return 0;
  return roundHalfUp(grossMinor * PLATFORM_FEE_RATE);
}

/**
 * Split a gross amount into fee + seller net. Authoritative split used by
 * transaction creation and the seller dashboard.
 */
export function calculateFeeSplit(grossMinor: number): {
  feeMinor: number;
  netMinor: number;
} {
  const feeMinor = calculatePlatformFee(grossMinor);
  return { feeMinor, netMinor: grossMinor - feeMinor };
}

/** Convenience formatting for INR from minor units. */
export function formatINR(minor: number): string {
  const n = minor / 100;
  const hasPaise = minor % 100 !== 0;
  return (
    "₹" +
    n.toLocaleString("en-IN", {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}
