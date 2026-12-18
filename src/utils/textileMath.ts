const KG_TO_LBS = 2.20462;
const METERS_TO_YARDS = 1.0936133;
const YARDS_TO_METERS = 0.9144;
const INCH_TO_METER = 0.0254;

export function kgToLbs(kg: number): number {
  return Number((kg * KG_TO_LBS).toFixed(2));
}

export function lbsToKg(lbs: number): number {
  return Number((lbs / KG_TO_LBS).toFixed(2));
}

export function metersToYards(meters: number): number {
  return Number((meters * METERS_TO_YARDS).toFixed(2));
}

export function yardsToMeters(yards: number): number {
  return Number((yards * YARDS_TO_METERS).toFixed(2));
}

/**
 * Computes fabric weight (kg) from length (meters), GSM (g/m2), and width (inches).
 */
export function fabricMetersToKg(
  meters: number,
  gsm: number,
  widthInches: number
): number {
  if (gsm <= 0 || widthInches <= 0) return 0;
  const widthMeters = widthInches * INCH_TO_METER;
  return Number((meters * widthMeters * (gsm / 1000)).toFixed(2));
}

/**
 * Computes fabric length (meters) from weight (kg), GSM (g/m2), and width (inches).
 */
export function fabricKgToMeters(
  kg: number,
  gsm: number,
  widthInches: number
): number {
  if (gsm <= 0 || widthInches <= 0) return 0;
  const widthMeters = widthInches * INCH_TO_METER;
  const kgPerMeter = widthMeters * (gsm / 1000);
  if (kgPerMeter <= 0) return 0;
  return Number((kg / kgPerMeter).toFixed(2));
}

export function convertFabricQty(
  qty: number,
  fromUnit: 'meters' | 'yards' | 'kg',
  toUnit: 'meters' | 'yards' | 'kg',
  gsm: number,
  widthInches: number
): number {
  if (fromUnit === toUnit) return Number(qty.toFixed(2));

  let meters = qty;
  if (fromUnit === 'yards') meters = yardsToMeters(qty);
  else if (fromUnit === 'kg') meters = fabricKgToMeters(qty, gsm, widthInches);

  if (toUnit === 'meters') return Number(meters.toFixed(2));
  if (toUnit === 'yards') return metersToYards(meters);
  return fabricMetersToKg(meters, gsm, widthInches);
}

export function calculateShrinkagePct(inputQty: number, outputQty: number): number {
  if (inputQty <= 0) return 0;
  return Number((((inputQty - outputQty) / inputQty) * 100).toFixed(2));
}

export function calculateYieldPct(inputQty: number, outputQty: number): number {
  if (inputQty <= 0) return 0;
  return Number(((outputQty / inputQty) * 100).toFixed(2));
}

export function calculateLandedCost(
  baseUnitCost: number,
  inputQty: number,
  outputQty: number,
  totalProcessingCost: number
): number {
  if (outputQty <= 0) return baseUnitCost;
  const totalSpend = baseUnitCost * inputQty + totalProcessingCost;
  return Number((totalSpend / outputQty).toFixed(2));
}

export interface ShadeMismatchResult {
  hasMismatch: boolean;
  uniqueLots: string[];
  uniqueShades: string[];
  reason: string | null;
}

export function checkDyeLotAndShadeMatch(
  rolls: Array<{ dyeLot: string; shadeHex: string; colorName: string }>
): ShadeMismatchResult {
  if (rolls.length <= 1) {
    return {
      hasMismatch: false,
      uniqueLots: rolls.map((r) => r.dyeLot),
      uniqueShades: rolls.map((r) => r.shadeHex),
      reason: null,
    };
  }
  const uniqueLots = Array.from(new Set(rolls.map((r) => r.dyeLot.trim())));
  const uniqueShades = Array.from(
    new Set(rolls.map((r) => r.shadeHex.toLowerCase().trim()))
  );

  if (uniqueShades.length > 1) {
    return {
      hasMismatch: true,
      uniqueLots,
      uniqueShades,
      reason: `Shade variation detected across ${uniqueShades.length} colors (${rolls
        .map((r) => r.colorName)
        .filter((v, i, a) => a.indexOf(v) === i)
        .join(', ')}).`,
    };
  }

  if (uniqueLots.length > 1) {
    return {
      hasMismatch: true,
      uniqueLots,
      uniqueShades,
      reason: `Dye Lot mismatch across ${uniqueLots.length} lots (${uniqueLots.join(
        ', '
      )}). Verify shade continuity before cutting/dispatch.`,
    };
  }

  return {
    hasMismatch: false,
    uniqueLots,
    uniqueShades,
    reason: null,
  };
}
