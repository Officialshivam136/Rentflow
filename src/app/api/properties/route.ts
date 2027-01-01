import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, getMockStore } from "@/lib/mock-db";
import { createPropertySchema } from "@/lib/validation";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = getMockStore();
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const properties = store.properties.filter((p) => p.ownerId === profile.id);
  const units = store.units.filter((u) =>
    properties.some((p) => p.id === u.propertyId)
  );

  return NextResponse.json({ properties, units });
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createPropertySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const store = getMockStore();
  const property = {
    id: `prop-${Date.now()}`,
    ownerId: profile.id,
    name: parsed.data.name,
    address: parsed.data.address,
    propertyType: parsed.data.propertyType,
    createdAt: new Date().toISOString(),
  };
  store.properties.push(property);

  const unit = {
    id: `unit-${Date.now()}`,
    propertyId: property.id,
    label: parsed.data.unitLabel || "Unit 1",
    floor: typeof body?.floor === "string" && body.floor.trim() ? body.floor.trim() : "Ground Floor",
    occupancyType: "entire_unit",
    status: "vacant" as const,
    createdAt: new Date().toISOString(),
  };
  store.units.push(unit);

  addAuditLog(store, {
    actorId: profile.id,
    actorName: profile.name,
    action: "CREATED_PROPERTY",
    entityType: "property",
    entityId: property.id,
    metadata: { name: property.name, unitLabel: unit.label },
  });

  return NextResponse.json({ property, unit }, { status: 201 });
}
