"use client";

import React, { useState } from "react";
import { Bell, FileText, Lock, Share2, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function OperationsPage() {
  const { data, loading, error, refresh } = useDashboardData();

  // Repair request form
  const [reqTitle, setReqTitle] = useState("");
  const [reqCategory, setReqCategory] = useState("Plumbing");
  const [reqPriority, setReqPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [reqDesc, setReqDesc] = useState("");

  // Document form
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState<
    "agreement" | "id_proof" | "receipt" | "notice" | "other"
  >("receipt");
  const [docVisibility, setDocVisibility] = useState<"shared" | "private">("shared");
  const [docFilePath, setDocFilePath] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading operations...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, leases, requests, documents, notifications, auditLogs, summary } = data;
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

  async function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLeaseId) return;
    const res = await fetch("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leaseId: activeLeaseId,
        category: docCategory,
        title: docTitle,
        filePath:
          docFilePath ||
          `/demo/uploads/${Date.now()}-${docTitle.toLowerCase().replace(/\s+/g, "-")}.pdf`,
        visibility: docVisibility,
      }),
    });
    if (res.ok) {
      setDocTitle("");
      setDocFilePath("");
      setFeedback("Document added to vault.");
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
          <h1 className="text-2xl font-bold text-[#0F2942]">Operations, Documents &amp; Audit</h1>
          <p className="text-sm text-slate-600">
            Track repair requests, manage shared/private documents, and review notifications.
          </p>
        </div>

        {feedback ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
            {feedback}
          </div>
        ) : null}

        {/* Maintenance Requests */}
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

        {/* Document Vault */}
        <section id="documents" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-lg font-bold text-[#0F2942] flex items-center gap-2">
              <FileText className="h-5 w-5 text-teal-600" />
              Document Vault (Role-Protected)
            </h2>
            <div className="space-y-2.5">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">{doc.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 capitalize">
                      {doc.category.replace("_", " ")} · {doc.filePath}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                      doc.visibility === "private"
                        ? "bg-slate-100 text-slate-700 border-slate-300"
                        : "bg-teal-50 text-teal-700 border-teal-200"
                    }`}
                  >
                    {doc.visibility === "private" ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <Share2 className="h-3 w-3" />
                    )}
                    {doc.visibility}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleUploadDoc}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
          >
            <h3 className="text-base font-bold text-[#0F2942]">Add Document</h3>
            <input
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Document title"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={docCategory}
              onChange={(e) => setDocCategory(e.target.value as typeof docCategory)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="agreement">Rental Agreement</option>
              <option value="id_proof">ID Proof</option>
              <option value="receipt">Receipt</option>
              <option value="notice">Notice</option>
              <option value="other">Other</option>
            </select>
            <select
              value={docVisibility}
              onChange={(e) => setDocVisibility(e.target.value as typeof docVisibility)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="shared">Shared (Landlord &amp; Tenant)</option>
              <option value="private">Private (Only Me)</option>
            </select>
            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Upload File (JPG, PNG, PDF — max 5 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingDoc(true);
                  const fd = new FormData();
                  fd.append("file", file);
                  const res = await fetch("/api/upload", { method: "POST", body: fd });
                  const json = await res.json();
                  setUploadingDoc(false);
                  if (res.ok) {
                    setDocFilePath(json.filePath);
                    setFeedback(`Uploaded ${file.name}`);
                  } else {
                    setFeedback(json.error ?? "Upload failed");
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
              />
              {uploadingDoc ? (
                <p className="text-[11px] text-blue-600 mt-1">Uploading file...</p>
              ) : docFilePath ? (
                <p className="text-[11px] text-teal-700 mt-1">Attached: {docFilePath}</p>
              ) : null}
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#0F2942] py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Save to Vault
            </button>
          </form>
        </section>

        {/* Notifications & Audit Log */}
        <section id="notifications" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#0F2942] flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-600" />
                Notifications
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
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.read ? "bg-slate-50 border-slate-200" : "bg-amber-50 border-amber-200"
                  }`}
                >
                  <div className="font-bold text-slate-900">{n.title}</div>
                  <div className="text-slate-600 mt-0.5">{n.message}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <h2 className="text-base font-bold text-[#0F2942] mb-3">Audit Trail</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {log.action.replaceAll("_", " ")}
                    </span>{" "}
                    <span className="text-slate-500">by {log.actorName}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(log.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
