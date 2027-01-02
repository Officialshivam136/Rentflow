import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { canAccessLease, getMockStore } from "@/lib/mock-db";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = getMockStore();

  const accessibleLeases = store.leases.filter((l) =>
    canAccessLease(store, profile, l.id)
  );
  const leaseIds = new Set(accessibleLeases.map((l) => l.id));

  const properties =
    profile.role === "landlord"
      ? store.properties.filter((p) => p.ownerId === profile.id)
      : store.properties.filter((p) =>
          store.units.some(
            (u) =>
              u.propertyId === p.id &&
              accessibleLeases.some((l) => l.unitId === u.id)
          )
        );

  const propertyIds = new Set(properties.map((p) => p.id));
  const units = store.units.filter((u) => propertyIds.has(u.propertyId));

  const billingCycles = store.billingCycles.filter((c) => leaseIds.has(c.leaseId));
  const cycleIds = new Set(billingCycles.map((c) => c.id));
  const charges = store.charges.filter((ch) => cycleIds.has(ch.cycleId));
  const meterReadings = store.meterReadings.filter((m) => leaseIds.has(m.leaseId));
  const payments = store.payments.filter((p) => cycleIds.has(p.cycleId));

  const documents = store.documents.filter(
    (d) =>
      leaseIds.has(d.leaseId) &&
      (d.visibility === "shared" || d.uploadedBy === profile.id)
  );

  const requests = store.requests.filter((r) => leaseIds.has(r.leaseId));
  const notifications = store.notifications.filter((n) => n.userId === profile.id);
  const announcements =
    profile.role === "landlord"
      ? store.announcements.filter((a) => a.authorId === profile.id)
      : store.announcements.filter((a) => a.recipientTenantIds.includes(profile.id));
  const announcementIds = new Set(announcements.map((a) => a.id));
  const announcementReads = store.announcementReads.filter((ar) =>
    announcementIds.has(ar.announcementId)
  );
  const auditLogs = store.auditLogs.filter(
    (a) => !a.leaseId || leaseIds.has(a.leaseId)
  );

  const totalDuePaise = billingCycles
    .filter((c) => c.status === "pending" || c.status === "overdue")
    .reduce((sum, c) => sum + c.total, 0);

  const totalPaidPaise = payments
    .filter((p) => p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);

  const overduePaise = billingCycles
    .filter((c) => c.status === "overdue")
    .reduce((sum, c) => sum + c.total, 0);

  return NextResponse.json({
    profile,
    summary: {
      totalDuePaise,
      totalPaidPaise,
      overduePaise,
      openRequestsCount: requests.filter(
        (r) => r.status === "open" || r.status === "in_progress"
      ).length,
      unreadNotificationsCount: notifications.filter((n) => !n.read).length,
    },
    properties,
    units,
    leases: accessibleLeases,
    profiles: store.profiles.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      phone: p.phone,
      pan: p.pan,
      paymentQrUrl: p.paymentQrUrl,
      upiId: p.upiId,
      bankAccountName: p.bankAccountName,
    })),
    billingCycles,
    charges,
    meterReadings,
    payments,
    documents,
    requests,
    notifications,
    announcements,
    announcementReads,
    auditLogs,
  });
}
