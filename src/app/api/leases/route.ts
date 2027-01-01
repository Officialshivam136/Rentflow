import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, getMockStore, saveMockStore } from "@/lib/mock-db";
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

  // Create or find tenant profile if tenantName + tenantPhone provided
  let tenantId = parsed.data.tenantId ?? null;
  const tenantName = typeof body?.tenantName === "string" ? body.tenantName.trim() : "";
  const tenantPhone = typeof body?.tenantPhone === "string" ? body.tenantPhone.trim() : "";
  const kycDocUrl = typeof body?.kycDocUrl === "string" ? body.kycDocUrl.trim() : undefined;

  if (!tenantId && tenantName && tenantPhone) {
    const existingTenant = store.profiles.find(
      (p) => p.role === "tenant" && p.phone === tenantPhone
    );
    if (existingTenant) {
      tenantId = existingTenant.id;
    } else {
      const newTenant = {
        id: `prof-tenant-${Date.now()}`,
        userId: `user-tenant-${Date.now()}`,
        role: "tenant" as const,
        name: tenantName,
        phone: tenantPhone,
        createdAt: new Date().toISOString(),
      };
      store.profiles.push(newTenant);
      tenantId = newTenant.id;
    }
  } else if (!tenantId) {
    tenantId = "prof-tenant-1";
  }

  const inviteCode = `RNT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const lease = {
    id: `lease-${Date.now()}`,
    unitId: unit.id,
    tenantId,
    inviteContact: tenantPhone || parsed.data.inviteContact,
    inviteCode,
    kycDocUrl,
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
  saveMockStore();

  addAuditLog(store, {
    leaseId: lease.id,
    actorId: profile.id,
    actorName: profile.name,
    action: "ONBOARDED_TENANT",
    entityType: "lease",
    entityId: lease.id,
    metadata: { unitLabel: unit.label, rentAmount: lease.rentAmount, inviteCode },
  });

  return NextResponse.json({ lease, inviteCode }, { status: 201 });
}
