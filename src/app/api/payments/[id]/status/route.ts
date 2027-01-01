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
import { updatePaymentStatusSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json(
      { error: "Only landlords can verify or reject payments" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const store = getMockStore();
  const payment = store.payments.find((p) => p.id === id);
  if (!payment) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }

  const cycle = store.billingCycles.find((c) => c.id === payment.cycleId);
  if (!cycle || !canAccessLease(store, profile, cycle.leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updatePaymentStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  payment.status = parsed.data.status;
  if (parsed.data.status === "verified") {
    payment.verifiedBy = profile.id;
  }
  if (parsed.data.note) {
    payment.note = parsed.data.note;
  }

  const updatedCycle = recalculateCycleTotals(store, cycle.id);

  addAuditLog(store, {
    leaseId: cycle.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: `PAYMENT_${parsed.data.status.toUpperCase()}`,
    entityType: "payment",
    entityId: payment.id,
    metadata: { amountPaise: payment.amount, status: payment.status },
  });

  const lease = store.leases.find((l) => l.id === cycle.leaseId);
  if (lease?.tenantId) {
    addNotification(store, {
      userId: lease.tenantId,
      title: `Payment ${parsed.data.status}`,
      message: `Your payment of ${formatINR(payment.amount)} for ${cycle.period} was marked ${parsed.data.status}.`,
      type: "payment",
    });
  }

  return NextResponse.json({ payment, cycle: updatedCycle });
}
