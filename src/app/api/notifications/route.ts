import { NextRequest, NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { addNotification, getMockStore } from "@/lib/mock-db";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = getMockStore();
  const notifications = store.notifications.filter((n) => n.userId === profile.id);
  return NextResponse.json({ notifications });
}

export async function PATCH(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const store = getMockStore();

  if (body?.action === "send_reminder" && profile.role === "landlord" && body?.tenantId) {
    const notif = addNotification(store, {
      userId: body.tenantId,
      title: "Rent Payment Reminder",
      message: body.message || "Friendly reminder: your monthly rent cycle is due.",
      type: "reminder",
    });
    return NextResponse.json({ notification: notif });
  }

  store.notifications
    .filter((n) => n.userId === profile.id)
    .forEach((n) => {
      n.read = true;
    });

  return NextResponse.json({ ok: true });
}
