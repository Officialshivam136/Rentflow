import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, getMockStore } from "@/lib/mock-db";
import { inviteTenantSchema } from "@/lib/validation";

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

  const { id: propertyId } = await context.params;
  const store = getMockStore();
  const property = store.properties.find(
    (p) => p.id === propertyId && p.ownerId === profile.id
  );
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = inviteTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const unit = store.units.find(
    (u) => u.id === parsed.data.unitId && u.propertyId === property.id
  );
  if (!unit) {
    return NextResponse.json({ error: "Unit not found in property" }, { status: 404 });
  }

  const inviteToken = `inv-${Math.random().toString(36).slice(2, 10)}`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteLink = `${appUrl}/?invite=${inviteToken}&unit=${unit.id}`;

  addAuditLog(store, {
    actorId: profile.id,
    actorName: profile.name,
    action: "INVITED_TENANT",
    entityType: "unit",
    entityId: unit.id,
    metadata: { contact: parsed.data.contact, inviteToken },
  });

  return NextResponse.json(
    {
      inviteToken,
      inviteLink,
      contact: parsed.data.contact,
      unitId: unit.id,
    },
    { status: 201 }
  );
}
