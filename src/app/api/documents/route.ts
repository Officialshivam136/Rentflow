import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addAuditLog, canAccessLease, getMockStore } from "@/lib/mock-db";
import { createDocumentSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createDocumentSchema.safeParse(body);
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

  const doc = {
    id: `doc-${Date.now()}`,
    leaseId: parsed.data.leaseId,
    uploadedBy: profile.id,
    category: parsed.data.category,
    title: parsed.data.title,
    filePath: parsed.data.filePath,
    visibility: parsed.data.visibility,
    createdAt: new Date().toISOString(),
  };

  store.documents.unshift(doc);

  addAuditLog(store, {
    leaseId: doc.leaseId,
    actorId: profile.id,
    actorName: profile.name,
    action: "UPLOADED_DOCUMENT",
    entityType: "document",
    entityId: doc.id,
    metadata: { title: doc.title, visibility: doc.visibility },
  });

  return NextResponse.json({ document: doc }, { status: 201 });
}
