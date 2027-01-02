import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { getMockStore } from "@/lib/mock-db";

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "landlord") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const store = getMockStore();
  const target = store.profiles.find((p) => p.id === profile.id);
  if (!target) {
    return NextResponse.json({ error: "Landlord profile not found" }, { status: 404 });
  }

  if (typeof body.name === "string" && body.name.trim()) {
    target.name = body.name.trim();
  }
  if (typeof body.phone === "string" && body.phone.trim()) {
    target.phone = body.phone.trim();
  }
  if (typeof body.pan === "string") {
    target.pan = body.pan.trim() || undefined;
  }
  if (typeof body.avatarUrl === "string") {
    target.avatarUrl = body.avatarUrl.trim() || undefined;
  }
  if (typeof body.paymentQrUrl === "string") {
    target.paymentQrUrl = body.paymentQrUrl.trim() || undefined;
  }
  if (typeof body.upiId === "string") {
    target.upiId = body.upiId.trim() || undefined;
  }
  if (typeof body.bankAccountName === "string") {
    target.bankAccountName = body.bankAccountName.trim() || undefined;
  }

  return NextResponse.json({
    ok: true,
    name: target.name,
    phone: target.phone,
    pan: target.pan,
    avatarUrl: target.avatarUrl,
    paymentQrUrl: target.paymentQrUrl,
    upiId: target.upiId,
    bankAccountName: target.bankAccountName,
  });
}
