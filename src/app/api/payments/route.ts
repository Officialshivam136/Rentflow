import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  addNotification,
  canAccessLease,
  getMockStore,
  recalculateCycleTotals,
} from "@/lib/mock-db";
import { formatINR } from "@/lib/money";
import { createPaymentSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const store = getMockStore();
  const cycle = store.billingCycles.find((c) => c.id === parsed.data.cycleId);
  if (!cycle) {
    return NextResponse.json({ error: "Billing cycle not found" }, { status: 404 });
  }

  if (!canAccessLease(store, profile, cycle.leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Duplicate prevention: same reference on same cycle
  if (parsed.data.reference) {
    const refNorm = parsed.data.reference.trim().toLowerCase();
    const dup = store.payments.find(
      (p) =>
        p.cycleId === cycle.id &&
        p.status !== "rejected" &&
        p.reference?.trim().toLowerCase() === refNorm
    );
    if (dup) {
      return NextResponse.json(
        { error: "Duplicate payment reference already recorded for this cycle" },
        { status: 409 }
      );
    }
  }

  const isLandlord = profile.role === "landlord";
  const payment = {
    id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    cycleId: cycle.id,
    amount: parsed.data.amount,
    method: parsed.data.method,
    reference: parsed.data.reference,
    proofUrl: parsed.data.proofUrl,
    note: parsed.data.note,
    paidAt: parsed.data.paidAt || new Date().toISOString(),
    status: (isLandlord ? "verified" : "pending") as "verified" | "pending",
    recordedBy: profile.id,
    verifiedBy: isLandlord ? profile.id : undefined,
    createdAt: new Date().toISOString(),
  };

  store.payments.unshift(payment);
  const updatedCycle = recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId: cycle.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: isLandlord ? "RECORDED_AND_VERIFIED_PAYMENT" : "SUBMITTED_PAYMENT_PROOF",
    entityType: "payment",
    entityId: payment.id,
    metadata: {
      amountPaise: payment.amount,
      method: payment.method,
      reference: payment.reference,
    },
  });

  // Notify the other party
  const lease = store.leases.find((l) => l.id === cycle.leaseId);
  if (lease) {
    const unit = store.units.find((u) => u.id === lease.unitId);
    const property = unit
      ? store.properties.find((p) => p.id === unit.propertyId)
      : null;
    const recipientId = isLandlord ? lease.tenantId : property?.ownerId;
    if (recipientId) {
      addNotification(store, {
        userId: recipientId,
        title: isLandlord ? "Payment Recorded" : "Payment Proof Submitted",
        message: `${profile.name} recorded ${formatINR(payment.amount)} for ${cycle.period}.`,
        type: "payment",
      });
    }
  }

  return NextResponse.json({ payment, cycle: updatedCycle }, { status: 201 });
}
