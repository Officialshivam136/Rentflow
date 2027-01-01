import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { canAccessLease, getMockStore } from "@/lib/mock-db";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = getMockStore();

  if (!canAccessLease(store, profile, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const lease = store.leases.find((l) => l.id === id);
  if (!lease) {
    return NextResponse.json({ error: "Lease not found" }, { status: 404 });
  }

  const unit = store.units.find((u) => u.id === lease.unitId);
  const property = unit
    ? store.properties.find((p) => p.id === unit.propertyId)
    : null;
  const cycles = store.billingCycles.filter((c) => c.leaseId === lease.id);
  const cycleIds = new Set(cycles.map((c) => c.id));
  const payments = store.payments.filter((p) => cycleIds.has(p.cycleId));

  return NextResponse.json({
    lease,
    unit,
    property,
    cycles,
    payments,
  });
}
