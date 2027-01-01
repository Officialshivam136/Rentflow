import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import {
  addAuditLog,
  addNotification,
  canAccessLease,
  getMockStore,
} from "@/lib/mock-db";
import { createRequestSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createRequestSchema.safeParse(body);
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

  const now = new Date().toISOString();
  const reqItem = {
    id: `req-${Date.now()}`,
    leaseId: parsed.data.leaseId,
    category: parsed.data.category,
    title: parsed.data.title,
    description: parsed.data.description,
    imageUrl: parsed.data.imageUrl,
    priority: parsed.data.priority,
    status: "open" as const,
    createdBy: profile.id,
    createdAt: now,
    updatedAt: now,
  };

  store.requests.unshift(reqItem);

  addAuditLog(store, {
    leaseId: reqItem.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "CREATED_MAINTENANCE_REQUEST",
    entityType: "request",
    entityId: reqItem.id,
    metadata: { title: reqItem.title, priority: reqItem.priority },
  });

  const lease = store.leases.find((l) => l.id === reqItem.leaseId);
  if (lease) {
    const unit = store.units.find((u) => u.id === lease.unitId);
    const prop = unit ? store.properties.find((p) => p.id === unit.propertyId) : null;
    const recipient = profile.role === "tenant" ? prop?.ownerId : lease.tenantId;
    if (recipient) {
      addNotification(store, {
        userId: recipient,
        title: `New ${reqItem.priority.toUpperCase()} Repair Request`,
        message: `${reqItem.title} (${reqItem.category})`,
        type: "request",
      });
    }
  }

  return NextResponse.json({ request: reqItem }, { status: 201 });
}
