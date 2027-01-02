"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Eye, Megaphone, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function AnnouncementsAndMaintenancePage() {
  const { data, loading, error, refresh } = useDashboardData();

  // Tenant Repair request form
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState("Plumbing");
  const [reqPriority, setReqPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [reqDesc, setReqDesc] = useState("");

  // Landlord Announcement form
  const [scope, setScope] = useState<"all_properties" | "property" | "floor" | "unit">("property");
  const [annPropertyId, setAnnPropertyId] = useState("");
  const [annFloor, setAnnFloor] = useState("");
  const [annUnitId, setAnnUnitId] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const isLandlord = data?.profile.role === "landlord";

  // Automatically record read receipts when Tenant opens Notice Board
  useEffect(() => {
    if (!data || isLandlord) return;
    const readIds = new Set(
      data.announcementReads
        .filter((r) => r.tenantId === data.profile.id)
        .map((r) => r.announcementId)
    );
    const unread = data.announcements.filter((a) => !readIds.has(a.id));
    if (unread.length === 0) return;

    Promise.all(
      unread.map((a) =>
        fetch("/api/announcements", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ announcementId: a.id }),
        })
      )
    )
      .then(() => refresh())
      .catch(() => {});
  }, [data, isLandlord, refresh]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const {
    profile,
    properties,
    units,
    profiles,
    leases,
    requests,
    announcements,
    announcementReads,
    summary,
  } = data;

  const activeLeaseId = leases[0]?.id ?? "";
  const selectedPropId = annPropertyId || properties[0]?.id || "";
  const floorsInProp = Array.from(
    new Set(
      units
        .filter((u) => u.propertyId === selectedPropId && u.floor)
        .map((u) => u.floor as string)
    )
  );

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLeaseId) return;
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leaseId: activeLeaseId,
        category: reqCategory,
        title: reqTitle,
        description: reqDesc,
        priority: reqPriority,
      }),
    });
    if (res.ok) {
      setReqTitle("");
      setReqDesc("");
      setFeedback("Maintenance request submitted.");
      await refresh();
    }
  }

  async function handleUpdateReqStatus(id: string, status: string) {
    const res = await fetch(`/api/requests/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(`Request updated to ${status.replace("_", " ")}.`);
      await refresh();
    }
  }

  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope,
        propertyId: selectedPropId || undefined,
        floor: scope === "floor" ? annFloor || floorsInProp[0] : undefined,
        unitId: scope === "unit" ? annUnitId || units[0]?.id : undefined,
        title: annTitle,
        message: annMessage,
      }),
    });
    if (res.ok) {
      setAnnTitle("");
      setAnnMessage("");
      setFeedback("Announcement broadcasted! Read receipts are now live.");
      await refresh();
    }
  }

  async function handleMarkAnnouncementRead(announcementId: string) {
    const res = await fetch("/api/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ announcementId }),
    });
    if (res.ok) {
      setFeedback("Marked announcement as read.");
      await refresh();
    }
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2432]">
            {isLandlord ? "Announcements & Notice Board" : "Maintenance & Announcements"}
          </h1>
          <p className="text-sm text-slate-600">
            {isLandlord
              ? "Broadcast notices to all properties, a specific building/floor, or a single flat with live read receipts."
              : "View notices from your landlord and track repair requests."}
          </p>
        </div>

        {feedback ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
            {feedback}
          </div>
        ) : null}

        {/* Maintenance Requests (Tenant Only) */}
        {!isLandlord ? (
          <section id="requests" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              <h2 className="text-lg font-bold text-[#1B2432] flex items-center gap-2">
                <Wrench className="h-5 w-5 text-blue-600" />
                Maintenance Requests
              </h2>
              {requests.length === 0 ? (
                <EmptyState
                  icon={<Wrench className="h-6 w-6" />}
                  title="No repair requests"
                  description="Everything looks good! Raise a request if something needs attention."
                />
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-bold text-slate-900">{req.title}</span>
                        <StatusBadge status={req.status} />
                        <StatusBadge status={req.priority} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{req.description}</p>
                    </div>
                    <select
                      value={req.status}
                      onChange={(e) => handleUpdateReqStatus(req.id, e.target.value)}
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleCreateRequest}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <h3 className="text-base font-bold text-[#1B2432]">Raise Repair Request</h3>
              <input
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="Issue title"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={reqCategory}
                  onChange={(e) => setReqCategory(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Plumbing">Plumbing</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Appliance">Appliance</option>
                  <option value="Other">Other</option>
                </select>
                <select
                  value={reqPriority}
                  onChange={(e) => setReqPriority(e.target.value as typeof reqPriority)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                placeholder="Describe the issue..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#1B2432] py-2.5 text-sm font-semibold text-white hover:bg-[#273346] cursor-pointer"
              >
                Submit Request
              </button>
            </form>
          </section>
        ) : null}

        {/* Announcements & Read Receipts */}
        <section id="notifications" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-lg font-bold text-[#1B2432] flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-amber-600" />
              Posted Notices &amp; Read Receipts
            </h2>

            {announcements.length === 0 ? (
              <EmptyState
                icon={<Megaphone className="h-6 w-6" />}
                title="No announcements yet"
                description="Post a notice to notify tenants across your properties."
              />
            ) : (
              announcements.map((ann) => {
                const reads = announcementReads.filter(
                  (r) => r.announcementId === ann.id
                );
                const readTenantIds = new Set(reads.map((r) => r.tenantId));
                const seenCount = ann.recipientTenantIds.filter((id) =>
                  readTenantIds.has(id)
                ).length;
                const totalCount = ann.recipientTenantIds.length;
                const iHaveRead = readTenantIds.has(profile.id);

                return (
                  <div
                    key={ann.id}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 mb-1">
                          {ann.targetLabel}
                        </span>
                        <h3 className="text-base font-bold text-[#1B2432]">{ann.title}</h3>
                      </div>
                      {isLandlord ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-800">
                          <Eye className="h-3.5 w-3.5" />
                          Seen by {seenCount}/{totalCount} tenants
                        </span>
                      ) : iHaveRead ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-3 py-1 text-xs font-bold text-teal-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Read
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarkAnnouncementRead(ann.id)}
                          className="rounded-full bg-[#1B2432] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#273346] cursor-pointer"
                        >
                          Mark as Read
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-slate-700">{ann.message}</p>

                    {isLandlord && totalCount > 0 ? (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1.5">
                        <div className="font-semibold text-slate-700">Read Receipt Details</div>
                        <div className="flex flex-wrap gap-1.5">
                          {ann.recipientTenantIds.map((tid) => {
                            const t = profiles.find((p) => p.id === tid);
                            const seen = readTenantIds.has(tid);
                            return (
                              <span
                                key={tid}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                                  seen
                                    ? "bg-teal-50 text-teal-800 border-teal-200"
                                    : "bg-white text-slate-500 border-slate-200"
                                }`}
                              >
                                {seen ? "✓ " : "○ "}
                                {t?.name ?? "Tenant"}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {isLandlord ? (
            <form
              onSubmit={handlePostAnnouncement}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <h3 className="text-base font-bold text-[#1B2432]">Broadcast Notice</h3>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Target Audience</label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as typeof scope)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="all_properties">All Properties</option>
                  <option value="property">Specific Building</option>
                  <option value="floor">Specific Floor</option>
                  <option value="unit">Single Flat / Unit</option>
                </select>
              </div>

              {scope === "property" || scope === "floor" ? (
                <select
                  value={selectedPropId}
                  onChange={(e) => setAnnPropertyId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {properties.length === 0 ? (
                    <option value="">No buildings yet — add a tenant first</option>
                  ) : (
                    properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
              ) : null}

              {scope === "floor" ? (
                <select
                  value={annFloor || floorsInProp[0] || ""}
                  onChange={(e) => setAnnFloor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {floorsInProp.length === 0 ? (
                    <option value="">No floors available yet</option>
                  ) : (
                    floorsInProp.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))
                  )}
                </select>
              ) : null}

              {scope === "unit" ? (
                <select
                  value={annUnitId || units[0]?.id || ""}
                  onChange={(e) => setAnnUnitId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {units.length === 0 ? (
                    <option value="">No flats/units available yet</option>
                  ) : (
                    units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label} ({u.floor ?? "Unit"})
                      </option>
                    ))
                  )}
                </select>
              ) : null}

              <input
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Notice title (e.g. Water Cut)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Write notice details..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#1B2432] py-2.5 text-sm font-semibold text-white hover:bg-[#273346] cursor-pointer"
              >
                Broadcast Notice
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
