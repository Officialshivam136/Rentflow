import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  addNotification,
  canAccessLease,
  getMockStore,
  recalculateCycleTotals,
} from "@/lib/mock-db";
import { calculateElectricityBill, formatINR } from "@/lib/money";
import { paiseSchema } from "@/lib/validation";

const generateInvoiceSchema = z.object({
  leaseId: z.string().min(1),
  period: z.string().regex(/^\d{4}-\d{2}$/, "Period must be YYYY-MM"),
  dueDate: z.string().min(8),
  baseRentPaise: paiseSchema,
  electricity: z
    .object({
      previous: z.number().int().min(0),
      current: z.number().int().min(0),
      ratePaise: paiseSchema,
      fixedChargePaise: paiseSchema.default(0),
    })
    .optional(),
  waterPaise: paiseSchema.default(0),
  maintenancePaise: paiseSchema.default(0),
  lateFeePaise: paiseSchema.default(0),
  previousBalancePaise: paiseSchema.default(0),
});

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = generateInvoiceSchema.safeParse(body);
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

  const {
    leaseId,
    period,
    dueDate,
    baseRentPaise,
    electricity,
    waterPaise,
    maintenancePaise,
    lateFeePaise,
    previousBalancePaise,
  } = parsed.data;

  let cycle = store.billingCycles.find(
    (c) => c.leaseId === leaseId && c.period === period
  );
  if (!cycle) {
    cycle = {
      id: `cycle-${period}-${Date.now()}`,
      leaseId,
      period,
      subtotal: 0,
      total: 0,
      dueDate,
      status: "pending",
      submittedByRole: "landlord",
      createdAt: new Date().toISOString(),
    };
    store.billingCycles.unshift(cycle);
  } else {
    cycle.dueDate = dueDate;
    cycle.submittedByRole = "landlord";
  }

  const now = new Date().toISOString();
  if (baseRentPaise > 0) {
    store.charges.push({
      id: `chg-rent-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      cycleId: cycle.id,
      category: "rent",
      description: `Monthly Base Rent — ${period}`,
      amount: baseRentPaise,
      status: "active",
      createdAt: now,
    });
  }

  if (electricity && electricity.current >= electricity.previous) {
    const calc = calculateElectricityBill({
      previous: electricity.previous,
      current: electricity.current,
      ratePaise: electricity.ratePaise,
      fixedChargePaise: electricity.fixedChargePaise,
    });
    store.meterReadings.push({
      id: `mr-${Date.now()}`,
      leaseId,
      cycleId: cycle.id,
      previous: calc.previous,
      current: calc.current,
      units: calc.units,
      rate: calc.ratePaise,
      fixedCharge: calc.fixedChargePaise,
      billAmount: calc.billAmountPaise,
      submittedByRole: "landlord",
      recordedAt: now,
    });
    if (calc.billAmountPaise > 0) {
      store.charges.push({
        id: `chg-elec-${Date.now()}`,
        cycleId: cycle.id,
        category: "electricity",
        description: `Electricity (${calc.units} units × ${formatINR(calc.ratePaise)})`,
        amount: calc.billAmountPaise,
        note: `Meter ${calc.previous} → ${calc.current}`,
        status: "active",
        createdAt: now,
      });
    }
  }

  if (waterPaise > 0) {
    store.charges.push({
      id: `chg-water-${Date.now()}`,
      cycleId: cycle.id,
      category: "water",
      description: `Water Charges — ${period}`,
      amount: waterPaise,
      status: "active",
      createdAt: now,
    });
  }

  if (maintenancePaise > 0) {
    store.charges.push({
      id: `chg-maint-${Date.now()}`,
      cycleId: cycle.id,
      category: "maintenance",
      description: `Maintenance Charges — ${period}`,
      amount: maintenancePaise,
      status: "active",
      createdAt: now,
    });
  }

  if (lateFeePaise > 0) {
    store.charges.push({
      id: `chg-late-${Date.now()}`,
      cycleId: cycle.id,
      category: "other",
      description: `Late Fee — ${period}`,
      amount: lateFeePaise,
      status: "active",
      createdAt: now,
    });
  }

  if (previousBalancePaise > 0) {
    store.charges.push({
      id: `chg-prev-${Date.now()}`,
      cycleId: cycle.id,
      category: "other",
      description: "Previous Pending Balance",
      amount: previousBalancePaise,
      status: "active",
      createdAt: now,
    });
  }

  const updatedCycle = recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "GENERATED_INVOICE",
    entityType: "billing_cycle",
    entityId: cycle.id,
    metadata: { period, totalPaise: updatedCycle?.total ?? 0 },
  });

  const lease = store.leases.find((l) => l.id === leaseId);
  if (lease?.tenantId && updatedCycle) {
    addNotification(store, {
      userId: lease.tenantId,
      title: `New Invoice Sent (${period})`,
      message: `Your itemized monthly invoice of ${formatINR(updatedCycle.total)} is due on ${dueDate}.`,
      type: "bill",
    });
  }

  return NextResponse.json({ cycle: updatedCycle }, { status: 201 });
}
