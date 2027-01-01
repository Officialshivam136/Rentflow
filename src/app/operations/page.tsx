"use client";

import React, { useState } from "react";
import { Megaphone, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function MaintenanceAndAnnouncementsPage() {
  const { data, loading, error, refresh } = useDashboardData();

  // Repair request form
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState("Plumbing");
  const [reqPriority, setReqPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [reqDesc, setReqDesc] = useState("");

  // Announcement form (Landlord)
  const [annPropertyId, setAnnPropertyId] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, properties, leases, requests, notifications, summary } = data;
  const isLandlord = profile.role === "landlord";
  const activeLeaseId = leases[0]?.id ?? "";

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
    const targetPropertyId = annPropertyId || properties[0]?.id || "all";
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId: targetPropertyId,
        title: annTitle,
        message: annMessage,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setAnnTitle("");
      setAnnMessage("");
      setFeedback(
        `Announcement sent to ${json.recipientCount ?? "all"} tenant(s) in the building.`
      );
      await refresh();
    }
  }

  async function handleMarkNotificationsRead() {
    await fetch("/api/notifications", { method: "PATCH" });
    await refresh();
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">
            {isLandlord ? "Building Announcements" : "Maintenance & Announcements"}
          </h1>
          <p className="text-sm text-slate-600">
            {isLandlord
              ? "Send important announcements to all tenants in a building."
              : "Track repair requests and view announcements from your landlord."}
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
            <h2 className="text-lg font-bold text-[#0F2942] flex items-center gap-2">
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
                    <div className="text-[11px] text-slate-400 mt-1">
                      {req.category} · Updated {new Date(req.updatedAt).toLocaleDateString("en-IN")}
                    </div>
                  </div>
                  <select
                    value={req.status}
                    onChange={(e) => handleUpdateReqStatus(req.id, e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    aria-label={`Update status for ${req.title}`}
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
            <h3 className="text-base font-bold text-[#0F2942]">Raise Repair Request</h3>
            <input
              required
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder="Issue title (e.g. Bathroom geyser not heating)"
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
                <option value="Carpentry">Carpentry</option>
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
              className="w-full rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Submit Request
            </button>
          </form>
        </section>
        ) : null}

        {/* Announcements & Alerts */}
        <section id="notifications" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#0F2942] flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-600" />
                Announcements &amp; Alerts
              </h2>
              <button
                type="button"
                onClick={handleMarkNotificationsRead}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            </div>
            <div className="space-y-2">
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500">No announcements yet.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 text-xs ${
                      n.read ? "bg-slate-50 border-slate-200" : "bg-amber-50 border-amber-200"
                    }`}
                  >
                    <div className="font-bold text-slate-900">{n.title}</div>
                    <div className="text-slate-600 mt-0.5">{n.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          {isLandlord ? (
            <form
              onSubmit={handlePostAnnouncement}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <h3 className="text-base font-bold text-[#0F2942]">Post Building Announcement</h3>
              <p className="text-xs text-slate-500">
                Goes directly to every tenant&apos;s app in the selected building.
              </p>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Building</label>
                <select
                  value={annPropertyId || properties[0]?.id || "all"}
                  onChange={(e) => setAnnPropertyId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="all">All Buildings</option>
                </select>
              </div>
              <input
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Title (e.g. Water Tank Cleaning)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Write your announcement..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#0F2942] py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Send to Building Tenants
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
