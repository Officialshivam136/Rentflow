import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, getMockStore } from "@/lib/mock-db";
import { createLeaseSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createLeaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const store = getMockStore();
  const unit = store.units.find((u) => u.id === parsed.data.unitId);
  if (!unit) {
    return NextResponse.json({ error: "Unit not found" }, { status: 404 });
  }

  const property = store.properties.find(
    (p) => p.id === unit.propertyId && p.ownerId === profile.id
  );
  if (!property) {
    return NextResponse.json({ error: "Forbidden: Not your property" }, { status: 403 });
  }

  // Link demo tenant if no tenantId provided, or keep pending_invite
  const tenantId = parsed.data.tenantId ?? "prof-tenant-1";
  const lease = {
    id: `lease-${Date.now()}`,
    unitId: unit.id,
    tenantId,
    inviteContact: parsed.data.inviteContact,
    rentAmount: parsed.data.rentAmount,
    deposit: parsed.data.deposit,
    dueDay: parsed.data.dueDay,
    lateFeePolicy: parsed.data.lateFeePolicy,
    includedUtilities: parsed.data.includedUtilities,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    noticeDays: parsed.data.noticeDays,
    status: "active" as const,
    createdAt: new Date().toISOString(),
  };

  store.leases.push(lease);
  unit.status = "occupied";

  addAuditLog(store, {
    leaseId: lease.id,
    actorId: profile.id,
    actorName: profile.name,
    action: "CREATED_LEASE",
    entityType: "lease",
    entityId: lease.id,
    metadata: { unitLabel: unit.label, rentAmount: lease.rentAmount },
  });

  return NextResponse.json({ lease }, { status: 201 });
}
