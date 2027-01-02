import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, canAccessLease, getMockStore, saveMockStore } from "@/lib/mock-db";
import { paiseSchema } from "@/lib/validation";

const updateLeaseSchema = z.object({
  endDate: z.string().min(8).optional(),
  rentAmount: paiseSchema.optional(),
});

export async function PATCH(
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

  const { id } = await context.params;
  const store = getMockStore();
  if (!canAccessLease(store, profile, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const lease = store.leases.find((l) => l.id === id);
  if (!lease) {
    return NextResponse.json({ error: "Lease not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateLeaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  if (parsed.data.endDate) lease.endDate = parsed.data.endDate;
  if (parsed.data.rentAmount !== undefined) lease.rentAmount = parsed.data.rentAmount;

  saveMockStore();
  addAuditLog(store, {
    leaseId: lease.id,
    actorId: profile.id,
    actorName: profile.name,
    action: "RENEWED_LEASE",
    entityType: "lease",
    entityId: lease.id,
    metadata: { endDate: lease.endDate, rentAmount: lease.rentAmount },
  });

  return NextResponse.json({ lease });
}
