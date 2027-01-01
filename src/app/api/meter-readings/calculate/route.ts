import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  addNotification,
  canAccessLease,
  getMockStore,
  recalculateCycleTotals,
} from "@/lib/mock-db";
import { calculateElectricityBill, formatINR } from "@/lib/money";
import { meterCalculateSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = meterCalculateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const store = getMockStore();
  if (!canAccessLease(store, profile, parsed.data.leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const calc = calculateElectricityBill({
    previous: parsed.data.previous,
    current: parsed.data.current,
    ratePaise: parsed.data.rate,
    fixedChargePaise: parsed.data.fixedCharge,
  });

  if (!parsed.data.saveToCycle) {
    return NextResponse.json({ calculation: calc });
  }

  if (!parsed.data.cycleId) {
    return NextResponse.json(
      { error: "cycleId is required when saveToCycle is true" },
      { status: 400 }
    );
  }

  const cycle = store.billingCycles.find(
    (c) => c.id === parsed.data.cycleId && c.leaseId === parsed.data.leaseId
  );
  if (!cycle) {
    return NextResponse.json({ error: "Billing cycle not found" }, { status: 404 });
  }

  const reading = {
    id: `mr-${Date.now()}`,
    leaseId: parsed.data.leaseId,
    cycleId: cycle.id,
    previous: calc.previous,
    current: calc.current,
    units: calc.units,
    rate: calc.ratePaise,
    fixedCharge: calc.fixedChargePaise,
    billAmount: calc.billAmountPaise,
    proofUrl: parsed.data.proofUrl,
    submittedByRole: profile.role,
    recordedAt: new Date().toISOString(),
  };
  store.meterReadings.push(reading);

  if (profile.role === "tenant") {
    cycle.submittedByRole = "tenant";
  }

  const charge = {
    id: `chg-elec-${Date.now()}`,
    cycleId: cycle.id,
    category: "electricity" as const,
    description: `Electricity (${calc.units} units × ${formatINR(calc.ratePaise)} + ${formatINR(calc.fixedChargePaise)} fixed)`,
    amount: calc.billAmountPaise,
    proofUrl: parsed.data.proofUrl,
    note: `Meter reading ${calc.previous} → ${calc.current}`,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };
  store.charges.push(charge);

  const updatedCycle = recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId: cycle.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "RECORDED_METER_READING",
    entityType: "meter_reading",
    entityId: reading.id,
    metadata: {
      units: calc.units,
      billAmountPaise: calc.billAmountPaise,
      submittedByRole: profile.role,
    },
  });

  if (profile.role === "tenant") {
    const lease = store.leases.find((l) => l.id === cycle.leaseId);
    const unit = lease ? store.units.find((u) => u.id === lease.unitId) : null;
    const prop = unit ? store.properties.find((p) => p.id === unit.propertyId) : null;
    if (prop?.ownerId) {
      addNotification(store, {
        userId: prop.ownerId,
        title: `Meter Reading & Bill Uploaded (${profile.name})`,
        message: `${calc.units} units (${formatINR(calc.billAmountPaise)}) uploaded for ${cycle.period}.`,
        type: "bill",
      });
    }
  }

  return NextResponse.json(
    { calculation: calc, reading, charge, cycle: updatedCycle },
    { status: 201 }
  );
}
