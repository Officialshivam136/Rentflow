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

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (profile.role !== "landlord") {
    return NextResponse.json(
      { error: "Only landlords can post announcements" },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";

  if (title.length < 2 || message.length < 3) {
    return NextResponse.json(
      { error: "Announcement title and message are required" },
      { status: 400 }
    );
  }

  const store = getMockStore();
  const tenants = store.profiles.filter((p) => p.role === "tenant");

  for (const tenant of tenants) {
    addNotification(store, {
      userId: tenant.id,
      title: `Announcement: ${title}`,
      message,
      type: "info",
    });
  }

  // Also record a copy for the landlord so they see sent announcements
  const landlordCopy = addNotification(store, {
    userId: profile.id,
    title: `Announcement: ${title}`,
    message,
    type: "info",
  });

  return NextResponse.json({ announcement: landlordCopy }, { status: 201 });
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
