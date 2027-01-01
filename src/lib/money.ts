/**
 * Currency & Meter Calculation Utilities
 * All monetary amounts in RentFlow are stored and computed in integer paise (1 INR = 100 paise).
 */

export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new Error("Amount must be a non-negative finite number");
  }
  return Math.round(rupees * 100);
}

export function toRupees(paise: number): number {
  return paise / 100;
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}

export function splitAmountByShare(totalPaise: number, sharePercent: number): number {
  if (sharePercent <= 0 || sharePercent > 100) {
    throw new Error("Share percent must be between 1 and 100");
  }
  return Math.round((totalPaise * sharePercent) / 100);
}

export function getPrimarySharePercent(
  coTenants?: Array<{ sharePercent: number }>
): number {
  if (!coTenants || coTenants.length === 0) return 100;
  const coTotal = coTenants.reduce((sum, ct) => sum + ct.sharePercent, 0);
  return Math.max(0, 100 - coTotal);
}

export interface ElectricityCalculation {
  previous: number;
  current: number;
  units: number;
  ratePaise: number;
  fixedChargePaise: number;
  billAmountPaise: number;
  formulaText: string;
}

export function calculateElectricityBill(params: {
  previous: number;
  current: number;
  ratePaise: number;
  fixedChargePaise?: number;
}): ElectricityCalculation {
  const { previous, current, ratePaise, fixedChargePaise = 0 } = params;

  if (!Number.isInteger(previous) || previous < 0) {
    throw new Error("Previous reading must be a non-negative integer");
  }
  if (!Number.isInteger(current) || current < previous) {
    throw new Error("Current reading must be an integer >= previous reading");
  }
  if (!Number.isInteger(ratePaise) || ratePaise < 0) {
    throw new Error("Rate per unit (paise) must be a non-negative integer");
  }
  if (!Number.isInteger(fixedChargePaise) || fixedChargePaise < 0) {
    throw new Error("Fixed charge (paise) must be a non-negative integer");
  }

  const units = current - previous;
  const billAmountPaise = units * ratePaise + fixedChargePaise;

  const formulaText = `${units} units (${current} - ${previous}) × ${formatINR(ratePaise)}/unit + ${formatINR(fixedChargePaise)} fixed = ${formatINR(billAmountPaise)}`;

  return {
    previous,
    current,
    units,
    ratePaise,
    fixedChargePaise,
    billAmountPaise,
    formulaText,
  };
}
