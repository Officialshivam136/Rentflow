import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, canAccessLease, getMockStore } from "@/lib/mock-db";
import { updateRequestStatusSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = getMockStore();
  const reqItem = store.requests.find((r) => r.id === id);
  if (!reqItem) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  if (!canAccessLease(store, profile, reqItem.leaseId)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateRequestStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  reqItem.status = parsed.data.status;
  reqItem.updatedAt = new Date().toISOString();

  addAuditLog(store, {
    leaseId: reqItem.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "UPDATED_REQUEST_STATUS",
    entityType: "request",
    entityId: reqItem.id,
    metadata: { status: reqItem.status },
  });

  return NextResponse.json({ request: reqItem });
}
