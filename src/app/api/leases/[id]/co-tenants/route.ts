import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, canAccessLease, getMockStore } from "@/lib/mock-db";
import { mergeCoTenantSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: leaseId } = await context.params;
  const store = getMockStore();
  if (!canAccessLease(store, profile, leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const lease = store.leases.find((l) => l.id === leaseId);
  if (!lease) {
    return NextResponse.json({ error: "Lease not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = mergeCoTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const existing = lease.coTenants ?? [];
  const currentAllocated = existing.reduce((sum, ct) => sum + ct.sharePercent, 0);
  if (currentAllocated + parsed.data.sharePercent >= 100) {
    return NextResponse.json(
      { error: "Total co-tenant share cannot reach or exceed 100%." },
      { status: 400 }
    );
  }

  const coTenant = {
    id: `ct-${Date.now()}`,
    name: parsed.data.name,
    phone: parsed.data.phone,
    sharePercent: parsed.data.sharePercent,
    splitElectricity: parsed.data.splitElectricity,
  };

  lease.coTenants = [...existing, coTenant];

  addAuditLog(store, {
    leaseId: lease.id,
    actorId: profile.id,
    actorName: profile.name,
    action: "MERGED_ROOMMATE_SPLIT",
    entityType: "lease",
    entityId: lease.id,
    metadata: {
      coTenantName: coTenant.name,
      sharePercent: coTenant.sharePercent,
      splitElectricity: coTenant.splitElectricity,
    },
  });

  return NextResponse.json({ lease, coTenant }, { status: 201 });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: leaseId } = await context.params;
  const store = getMockStore();
  if (!canAccessLease(store, profile, leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const lease = store.leases.find((l) => l.id === leaseId);
  if (!lease) {
    return NextResponse.json({ error: "Lease not found" }, { status: 404 });
  }

  const coTenantId = request.nextUrl.searchParams.get("coTenantId");
  if (!coTenantId) {
    return NextResponse.json({ error: "coTenantId is required" }, { status: 400 });
  }

  lease.coTenants = (lease.coTenants ?? []).filter((ct) => ct.id !== coTenantId);
  return NextResponse.json({ lease });
}
