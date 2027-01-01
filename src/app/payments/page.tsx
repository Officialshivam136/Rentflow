"use client";

import React, { useState } from "react";
import { BellRing, CheckCircle2, CreditCard, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, toPaise } from "@/lib/money";

export default function PaymentsPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [cycleId, setCycleId] = useState("");
  const [amountRupees, setAmountRupees] = useState("20890");
  const [method, setMethod] = useState<"upi" | "bank_transfer" | "cash" | "other">("upi");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading payment ledger...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, billingCycles, payments, leases, summary } = data;
  const isLandlord = profile.role === "landlord";
  const selectedCycleId = cycleId || billingCycles[0]?.id || "";

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCycleId) return;
    setFeedback(null);
    setErrMsg(null);

    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cycleId: selectedCycleId,
        amount: toPaise(Number(amountRupees) || 0),
        method,
        reference: reference || undefined,
        proofUrl: proofUrl || undefined,
        note: note || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to record payment");
      return;
    }
    setReference("");
    setProofUrl("");
    setNote("");
    setFeedback(
      isLandlord
        ? "Payment recorded and verified."
        : "Payment submitted! Waiting for landlord verification."
    );
    await refresh();
  }

  async function handleVerify(paymentId: string, status: "verified" | "rejected" | "disputed") {
    if (status !== "verified") {
      const ok = window.confirm(`Are you sure you want to mark this payment as ${status}?`);
      if (!ok) return;
    }

    const res = await fetch(`/api/payments/${paymentId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setFeedback(`Payment marked ${status}.`);
      await refresh();
    }
  }

  async function handleSendReminder() {
    const tenantId = leases[0]?.tenantId;
    if (!tenantId) return;
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_reminder",
        tenantId,
        message: "Reminder: Your January 2027 rent statement is due.",
      }),
    });
    if (res.ok) {
      setFeedback("Payment reminder sent to tenant.");
      await refresh();
    }
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942]">Payment Ledger</h1>
            <p className="text-sm text-slate-600">
              Record external UPI, bank transfer, or cash payments with reference &amp; proof.
            </p>
          </div>
          {isLandlord ? (
            <button
              type="button"
              onClick={handleSendReminder}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <BellRing className="h-4 w-4" />
              Send Due Reminder
            </button>
          ) : null}
        </div>

        {feedback ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
            {feedback}
          </div>
        ) : null}
        {errMsg ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {errMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Payment History */}
          <div className="lg:col-span-2 space-y-3">
            {payments.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="h-6 w-6" />}
                title="No payments recorded yet"
                description="Record a UPI, bank transfer, or cash payment to build a timestamped ledger."
              />
            ) : (
              payments.map((pay) => {
                const cycle = billingCycles.find((c) => c.id === pay.cycleId);
                return (
                  <div
                    key={pay.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-[#0F2942] tabular-nums">
                          {formatINR(pay.amount)}
                        </span>
                        <StatusBadge status={pay.status} />
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-600">
                          {pay.method.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        Cycle: <strong>{cycle?.period ?? pay.cycleId}</strong> · Paid{" "}
                        {new Date(pay.paidAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                        {pay.reference ? ` · Ref: ${pay.reference}` : ""}
                      </div>
                      {pay.note ? (
                        <div className="text-xs text-slate-500 mt-0.5">{pay.note}</div>
                      ) : null}
                    </div>

                    {isLandlord && pay.status === "pending" ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleVerify(pay.id, "verified")}
                          className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(pay.id, "disputed")}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" /> Dispute
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {/* Record Payment Form */}
          <form
            onSubmit={handleRecordPayment}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-[#0F2942]">
              {isLandlord ? "Record Received Payment" : "Mark Payment as Paid"}
            </h2>
            <p className="text-xs text-slate-500">
              RentFlow never asks for UPI PINs or bank passwords.
            </p>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Billing Cycle</label>
              <select
                value={selectedCycleId}
                onChange={(e) => setCycleId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {billingCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.period} — {formatINR(c.total)} ({c.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Amount Paid (₹)</label>
              <input
                required
                type="number"
                min="1"
                step="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Payment Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                <option value="bank_transfer">Bank Transfer (IMPS / NEFT)</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Transaction Reference / UTR
              </label>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. UPI/701234567890"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Receipt / Proof (JPG, PNG, PDF — max 5 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingProof(true);
                  setErrMsg(null);
                  const fd = new FormData();
                  fd.append("file", file);
                  const res = await fetch("/api/upload", { method: "POST", body: fd });
                  const json = await res.json();
                  setUploadingProof(false);
                  if (!res.ok) {
                    setErrMsg(json.error ?? "Upload failed");
                  } else {
                    setProofUrl(json.filePath);
                    setFeedback(`Uploaded ${file.name}`);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
              />
              {uploadingProof ? (
                <p className="text-[11px] text-blue-600 mt-1">Uploading receipt...</p>
              ) : proofUrl ? (
                <p className="text-[11px] text-teal-700 mt-1">Attached: {proofUrl}</p>
              ) : null}
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">Note</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note or receipt link"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              {isLandlord ? "Record & Verify Payment" : "Submit Payment Proof"}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
