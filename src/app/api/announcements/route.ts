import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth";
import { addNotification, getMockStore, saveMockStore } from "@/lib/mock-db";

const createAnnouncementSchema = z.object({
  scope: z.enum(["all_properties", "property", "floor", "unit"]).default("property"),
  propertyId: z.string().optional(),
  floor: z.string().optional(),
  unitId: z.string().optional(),
  title: z.string().trim().min(2).max(140),
  message: z.string().trim().min(3).max(1000),
});

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json({ error: "Forbidden: Landlord only" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const store = getMockStore();
  const { scope, propertyId, floor, unitId, title, message } = parsed.data;

  let targetUnits = store.units.filter((u) =>
    store.properties.some((p) => p.id === u.propertyId && p.ownerId === profile.id)
  );
  let targetLabel = "All Properties";

  if (scope === "property" && propertyId) {
    const prop = store.properties.find((p) => p.id === propertyId);
    targetLabel = prop?.name ?? "Selected Building";
    targetUnits = targetUnits.filter((u) => u.propertyId === propertyId);
  } else if (scope === "floor" && propertyId && floor) {
    const prop = store.properties.find((p) => p.id === propertyId);
    targetLabel = `${prop?.name ?? "Building"} · ${floor}`;
    targetUnits = targetUnits.filter(
      (u) => u.propertyId === propertyId && u.floor === floor
    );
  } else if (scope === "unit" && unitId) {
    const unit = store.units.find((u) => u.id === unitId);
    targetLabel = unit?.label ?? "Single Flat";
    targetUnits = targetUnits.filter((u) => u.id === unitId);
  }

  const unitIds = new Set(targetUnits.map((u) => u.id));
  const recipientTenantIds = Array.from(
    new Set(
      store.leases
        .filter((l) => unitIds.has(l.unitId) && Boolean(l.tenantId))
        .map((l) => l.tenantId as string)
    )
  );

  const announcement = {
    id: `ann-${Date.now()}`,
    authorId: profile.id,
    scope,
    propertyId,
    floor,
    unitId,
    targetLabel,
    title,
    message,
    recipientTenantIds,
    createdAt: new Date().toISOString(),
  };

  store.announcements.unshift(announcement);

  for (const tenantId of recipientTenantIds) {
    addNotification(store, {
      userId: tenantId,
      title: `[${targetLabel}] ${title}`,
      message,
      type: "info",
    });
  }

  saveMockStore();
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const announcementId =
    typeof body?.announcementId === "string" ? body.announcementId : "";
  if (!announcementId) {
    return NextResponse.json({ error: "announcementId is required" }, { status: 400 });
  }

  const store = getMockStore();
  const already = store.announcementReads.find(
    (r) => r.announcementId === announcementId && r.tenantId === profile.id
  );
  if (!already) {
    store.announcementReads.push({
      id: `ann-read-${Date.now()}`,
      announcementId,
      tenantId: profile.id,
      readAt: new Date().toISOString(),
    });
    saveMockStore();
  }

  return NextResponse.json({ ok: true });
}
