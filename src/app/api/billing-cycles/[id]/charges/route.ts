import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  canAccessLease,
  getMockStore,
  recalculateCycleTotals,
} from "@/lib/mock-db";
import { createChargeSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const { id: cycleId } = await context.params;
  const store = getMockStore();
  const cycle = store.billingCycles.find((c) => c.id === cycleId);
  if (!cycle) {
    return NextResponse.json({ error: "Billing cycle not found" }, { status: 404 });
  }

  if (!canAccessLease(store, profile, cycle.leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createChargeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const charge = {
    id: `chg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    cycleId: cycle.id,
    category: parsed.data.category,
    description: parsed.data.description,
    amount: parsed.data.amount,
    proofUrl: parsed.data.proofUrl,
    note: parsed.data.note,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };

  store.charges.push(charge);
  const updatedCycle = recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId: cycle.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "ADDED_CHARGE",
    entityType: "charge",
    entityId: charge.id,
    metadata: {
      category: charge.category,
      amountPaise: charge.amount,
      description: charge.description,
    },
  });

  return NextResponse.json({ charge, cycle: updatedCycle }, { status: 201 });
}
