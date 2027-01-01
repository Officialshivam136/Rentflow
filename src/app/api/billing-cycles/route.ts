import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  addNotification,
  canAccessLease,
  getMockStore,
  recalculateCycleTotals,
} from "@/lib/mock-db";
import { createBillingCycleSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createBillingCycleSchema.safeParse(body);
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

  const existing = store.billingCycles.find(
    (c) => c.leaseId === parsed.data.leaseId && c.period === parsed.data.period
  );
  if (existing) {
    return NextResponse.json(
      { error: `Billing cycle for ${parsed.data.period} already exists` },
      { status: 409 }
    );
  }

  const lease = store.leases.find((l) => l.id === parsed.data.leaseId)!;
  const cycle = {
    id: `cycle-${parsed.data.period}-${Date.now()}`,
    leaseId: lease.id,
    period: parsed.data.period,
    subtotal: lease.rentAmount,
    total: lease.rentAmount,
    dueDate: parsed.data.dueDate,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };
  store.billingCycles.unshift(cycle);

  // Automatically add base rent charge
  store.charges.push({
    id: `chg-rent-${Date.now()}`,
    cycleId: cycle.id,
    category: "rent",
    description: `Monthly Rent — ${parsed.data.period}`,
    amount: lease.rentAmount,
    status: "active",
    createdAt: new Date().toISOString(),
  });

  recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId: lease.id,
    actorId: profile.id,
    actorName: profile.name,
    action: "OPENED_BILLING_CYCLE",
    entityType: "billing_cycle",
    entityId: cycle.id,
    metadata: { period: cycle.period, rentAmount: lease.rentAmount },
  });

  if (lease.tenantId) {
    addNotification(store, {
      userId: lease.tenantId,
      title: `New Bill Opened (${cycle.period})`,
      message: `Monthly cycle for ${cycle.period} has been opened. Due ${cycle.dueDate}.`,
      type: "bill",
    });
  }

  return NextResponse.json({ cycle }, { status: 201 });
}
