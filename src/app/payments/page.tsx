"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  BellRing,
  CheckCircle2,
  CreditCard,
  Printer,
  Share2,
  ShieldAlert,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, toPaise } from "@/lib/money";
import { Payment } from "@/lib/types";

export default function PaymentsPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [cycleId, setCycleId] = useState("");
  const [amountRupees, setAmountRupees] = useState("20890");
  const [method, setMethod] = useState<"upi" | "bank_transfer" | "cash" | "other">("upi");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [upiId, setUpiId] = useState("landlord@okicici");
  const [customQrUrl, setCustomQrUrl] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [qrVisible, setQrVisible] = useState(false);
  const [splitCount, setSplitCount] = useState(2);
  const [splitTotalRupees, setSplitTotalRupees] = useState("");
  const [roommateName, setRoommateName] = useState("");
  const [roommatePhone, setRoommatePhone] = useState("");
  const [invoicePayment, setInvoicePayment] = useState<Payment | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading payment ledger...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, billingCycles, payments, leases, units, properties, profiles, summary } =
    data;
  const isLandlord = profile.role === "landlord";
  const landlordProfile = isLandlord
    ? profile
    : profiles.find((p) => p.role === "landlord");
  const selectedCycleId = cycleId || billingCycles[0]?.id || "";
  const effectiveUpiId = isLandlord
    ? upiId || profile.upiId || "landlord@okicici"
    : landlordProfile?.upiId || "landlord@okicici";
  const effectiveQrUrl = isLandlord
    ? customQrUrl || profile.paymentQrUrl
    : landlordProfile?.paymentQrUrl;

  async function handleUploadBankQr(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setErrMsg(null);
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const json = await res.json().catch(() => ({}));
    setUploadingQr(false);
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to upload QR image");
      return;
    }
    setCustomQrUrl(json.url);
    setFeedback("QR image uploaded. Click Save Bank QR to apply for all tenants.");
  }

  async function handleSaveBankQr() {
    setSavingQr(true);
    setErrMsg(null);
    setFeedback(null);
    const res = await fetch("/api/landlord/payment-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentQrUrl: effectiveQrUrl || "",
        upiId: effectiveUpiId,
        bankAccountName: bankAccountName || profile.bankAccountName || profile.name,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSavingQr(false);
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to save bank QR settings");
      return;
    }
    setFeedback("Bank Account QR saved! Tenants can now scan and pay directly.");
    await refresh();
  }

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
    if (isLandlord && json.payment) {
      setInvoicePayment(json.payment);
    }
    setFeedback(
      isLandlord
        ? "Payment recorded & verified! Your invoice is ready below."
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
    const json = await res.json().catch(() => null);
    if (res.ok) {
      if (status === "verified" && json?.payment) {
        setInvoicePayment(json.payment);
      }
      setFeedback(
        status === "verified"
          ? "Payment verified! Invoice is ready to view or share."
          : `Payment marked ${status}.`
      );
      await refresh();
    }
  }

  async function handleSendReminder() {
    const selectedCycle = billingCycles.find((c) => c.id === selectedCycleId);
    const lease = selectedCycle
      ? leases.find((l) => l.id === selectedCycle.leaseId)
      : leases[0];
    const tenantId = lease?.tenantId;
    if (!tenantId) return;

    const amountRupeesForCycle = selectedCycle
      ? (selectedCycle.total / 100).toFixed(0)
      : amountRupees;

    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_reminder",
        tenantId,
        message: `Rent payment of ₹${amountRupeesForCycle} is due. Pay via UPI (${upiId}) or scan the QR code in your Rentals Payments tab.`,
      }),
    });
    if (res.ok) {
      setQrVisible(true);
      setFeedback("Payment reminder & UPI QR sent to tenant!");
      await refresh();
    }
  }

  const activeCycleForQr =
    billingCycles.find((c) => c.id === selectedCycleId) ?? billingCycles[0];
  const qrAmountRupees = activeCycleForQr
    ? ((activeCycleForQr?.total ?? 410000) / 100).toFixed(2)
    : Number(amountRupees || 0).toFixed(2);
  const upiDeepLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    "Rentals"
  )}&am=${qrAmountRupees}&cu=INR&tn=${encodeURIComponent(
    `Rent ${activeCycleForQr?.period ?? ""}`
  )}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    upiDeepLink
  )}`;

  function buildInvoiceDetails(pay: Payment) {
    const cycle = billingCycles.find((c) => c.id === pay.cycleId);
    const lease = cycle ? leases.find((l) => l.id === cycle.leaseId) : undefined;
    const unit = lease ? units.find((u) => u.id === lease.unitId) : undefined;
    const property = unit ? properties.find((p) => p.id === unit.propertyId) : undefined;
    const tenant = lease ? profiles.find((p) => p.id === lease.tenantId) : undefined;
    const landlord = property
      ? profiles.find((p) => p.id === property.ownerId)
      : profiles.find((p) => p.role === "landlord");
    const invoiceNo = `HRA-${cycle?.period ?? "2027"}-${pay.id.slice(-4).toUpperCase()}`;

    const text = [
      `RENTALS HRA-COMPLIANT RENT RECEIPT (${invoiceNo})`,
      `Status: VERIFIED & PAID`,
      `Tenant: ${tenant?.name ?? "Tenant"}`,
      `Landlord: ${landlord?.name ?? "Landlord"}${landlord?.pan ? ` (PAN: ${landlord.pan})` : ""}`,
      `Property Address: ${property?.name ?? "Property"}, ${unit?.label ?? "Unit"} — ${property?.address ?? ""}`,
      `Rent Period: ${cycle?.period ?? "-"}`,
      `Amount Paid: ${formatINR(pay.amount)}`,
      `Method: ${pay.method.toUpperCase()}${pay.reference ? ` (Ref: ${pay.reference})` : ""}`,
      `Payment Date: ${new Date(pay.paidAt).toLocaleDateString("en-IN")}`,
    ].join("\n");

    return { cycle, unit, property, tenant, landlord, invoiceNo, text };
  }

  async function handleShareInvoice(pay: Payment) {
    const { invoiceNo, text } = buildInvoiceDetails(pay);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `RentFlow Invoice ${invoiceNo}`,
          text,
        });
        return;
      } catch {
        // Fallback to modal + copy
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setFeedback(`Invoice ${invoiceNo} copied to clipboard!`);
    } catch {
      // Open modal anyway
    }
    setInvoicePayment(pay);
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1B2432]">Payment Ledger</h1>
            <p className="text-sm text-slate-600">
              Receive monthly rents and bills here, track UPI/cash payments, and download receipts.
            </p>
          </div>
          {isLandlord ? (
            <button
              type="button"
              onClick={handleSendReminder}
              className="inline-flex items-center gap-2 rounded-full bg-[#1B2432] px-4 py-2 text-xs font-semibold text-white hover:bg-[#273346] cursor-pointer w-fit"
            >
              <BellRing className="h-4 w-4" />
              Notify &amp; Send QR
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

        {/* UPI QR Code & Direct Pay Card (shown when Landlord clicks Notify & Send QR, or always for Tenant with pending bill) */}
        {(qrVisible || !isLandlord) ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="space-y-2 text-center sm:text-left">
              <span className="inline-block rounded-full bg-teal-50 border border-teal-200 px-3 py-0.5 text-xs font-bold text-teal-800">
                Direct UPI Payment &amp; QR
              </span>
              <h2 className="text-lg font-bold text-[#1B2432]">
                {isLandlord
                  ? `Payment QR Sent (${formatINR(activeCycleForQr?.total ?? 0)})`
                  : `Pay ${formatINR(activeCycleForQr?.total ?? 0)} via UPI`}
              </h2>
              <p className="text-xs text-slate-600">
                UPI ID: <strong className="font-mono">{upiId}</strong> · Scan QR with GPay, PhonePe, or Paytm
              </p>
              <a
                href={upiDeepLink}
                className="inline-flex items-center justify-center rounded-full bg-[#1B2432] px-5 py-2 text-xs font-semibold text-white hover:bg-[#273346]"
              >
                Open UPI App to Pay
              </a>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-xs shrink-0">
              <img
                src={effectiveQrUrl || qrImageUrl}
                alt="UPI Payment QR Code"
                className="h-36 w-36 rounded-xl object-contain"
              />
            </div>
          </div>
        ) : null}

        {!isLandlord ? (
          <div id="splitwise" className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1B2432]">
                  Roommate Splitwise &amp; Request Money
                </h2>
                <p className="text-xs text-slate-600">
                  Split room rent equally. Anyone can pay the full rent to the landlord.
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                ₹{Math.round((Number(splitTotalRupees) || (activeCycleForQr?.total ?? 410000) / 100) / Math.max(1, splitCount))} / person
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Month Amount (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  value={splitTotalRupees}
                  onChange={(e) => setSplitTotalRupees(e.target.value)}
                  placeholder={String(Math.round((activeCycleForQr?.total ?? 410000) / 100))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Split Between (People)
                </label>
                <select
                  value={splitCount}
                  onChange={(e) => setSplitCount(Number(e.target.value) || 2)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value={2}>2 Roommates</option>
                  <option value={3}>3 Roommates</option>
                  <option value={4}>4 Roommates</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Roommate Name
                </label>
                <input
                  type="text"
                  value={roommateName}
                  onChange={(e) => setRoommateName(e.target.value)}
                  placeholder="e.g. Rahul"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Roommate WhatsApp / Phone
                </label>
                <input
                  type="tel"
                  value={roommatePhone}
                  onChange={(e) => setRoommatePhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`https://wa.me/${roommatePhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                  `Hi ${roommateName || "Roommate"}, our total monthly rent & bill is ₹${
                    Number(splitTotalRupees) || Math.round((activeCycleForQr?.total ?? 410000) / 100)
                  }. Your equal share (${splitCount} roommates) is ₹${Math.round(
                    (Number(splitTotalRupees) || (activeCycleForQr?.total ?? 410000) / 100) / Math.max(1, splitCount)
                  )}. Please send your share!`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2432] px-4 py-2 text-xs font-semibold text-white hover:bg-[#273346]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Request ₹{Math.round((Number(splitTotalRupees) || (activeCycleForQr?.total ?? 410000) / 100) / Math.max(1, splitCount))} on WhatsApp
              </a>
            </div>
          </div>
        ) : null}

        {isLandlord ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#1B2432]">Bank Account / UPI QR Code</h2>
                <p className="text-xs text-slate-600">
                  Upload your bank or UPI QR code. Tenants will see this QR when paying rent, and invoices are auto-generated upon payment.
                </p>
              </div>
              {effectiveQrUrl ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> QR Active
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Holder / Bank Name
                </label>
                <input
                  type="text"
                  value={bankAccountName || profile.bankAccountName || ""}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder={profile.name}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Upload Bank / UPI QR Image
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadBankQr}
                  disabled={uploadingQr}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#1B2432] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveBankQr}
                  disabled={savingQr || uploadingQr}
                  className="w-full sm:w-auto rounded-full bg-[#1B2432] px-5 py-2 text-xs font-semibold text-white hover:bg-[#273346] disabled:opacity-50 cursor-pointer"
                >
                  {uploadingQr ? "Uploading..." : savingQr ? "Saving..." : "Save Bank QR"}
                </button>
              </div>
            </div>

            {effectiveQrUrl ? (
              <div className="flex items-center gap-4 pt-1">
                <img
                  src={effectiveQrUrl}
                  alt="Uploaded Bank QR"
                  className="h-24 w-24 rounded-xl border border-slate-200 object-contain bg-white p-1"
                />
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="font-semibold text-[#1B2432]">
                    {bankAccountName || profile.bankAccountName || profile.name}
                  </p>
                  <p>UPI: <span className="font-mono">{effectiveUpiId}</span></p>
                </div>
              </div>
            ) : null}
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
                const lease = cycle ? leases.find((l) => l.id === cycle.leaseId) : undefined;
                const tenant = lease ? profiles.find((p) => p.id === lease.tenantId) : undefined;

                return (
                  <div
                    key={pay.id}
                    className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg font-bold text-[#1B2432] tabular-nums">
                          {formatINR(pay.amount)}
                        </span>
                        {pay.status === "verified" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                            <BadgeCheck className="h-3.5 w-3.5" /> Verified ✓
                          </span>
                        ) : (
                          <StatusBadge status={pay.status} />
                        )}
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-600">
                          {pay.method.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {tenant ? <strong>{tenant.name} · </strong> : null}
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

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {pay.status === "verified" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setInvoicePayment(pay)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            View Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareInvoice(pay)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#1B2432] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5" /> Share Invoice
                          </button>
                        </>
                      ) : null}

                      {isLandlord && pay.status === "pending" ? (
                        <>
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
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Record Payment Form removed for direct online UPI flow */}
          {false ? (
          <form
            onSubmit={handleRecordPayment}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
          >
            <h2 className="text-base font-bold text-[#1B2432]">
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
                {billingCycles.length === 0 ? (
                  <option value="">No billing cycles yet — generate an invoice first</option>
                ) : (
                  billingCycles.map((c) => {
                    const l = leases.find((x) => x.id === c.leaseId);
                    const t = l ? profiles.find((p) => p.id === l.tenantId) : undefined;
                    return (
                      <option key={c.id} value={c.id}>
                        {t ? `${t.name} · ` : ""}
                        {c.period} — {formatINR(c.total)} ({c.status})
                      </option>
                    );
                  })
                )}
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
              className="w-full rounded-full bg-[#1B2432] py-2.5 text-sm font-semibold text-white hover:bg-[#273346] cursor-pointer"
            >
              {isLandlord ? "Record & Verify Payment" : "Submit Payment Proof"}
            </button>
          </form>
          ) : null}
        </div>

        {/* HRA-Compliant Rent Receipt Modal */}
        {invoicePayment ? (() => {
          const { cycle, unit, property, tenant, landlord, invoiceNo } =
            buildInvoiceDetails(invoicePayment);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                      <BadgeCheck className="h-3.5 w-3.5" /> HRA Rent Receipt · Verified
                    </span>
                    <h3 className="mt-2 text-lg font-bold text-[#1B2432]">
                      Receipt ({invoiceNo})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInvoicePayment(null)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Tenant Name</span>
                    <span className="font-semibold text-slate-900">
                      {tenant?.name ?? "Tenant"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Landlord &amp; PAN</span>
                    <span className="font-semibold text-slate-900 text-right">
                      {landlord?.name ?? "Landlord"}
                      {landlord?.pan ? ` · PAN: ${landlord.pan}` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Property Address</span>
                    <span className="font-semibold text-slate-900 text-right max-w-[220px]">
                      {property?.name ?? "Rentals"} · {unit?.label ?? "Unit"}
                      {property?.address ? `, ${property.address}` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Rent Period</span>
                    <span className="font-semibold text-slate-900">
                      {cycle?.period ?? "-"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Method / Ref</span>
                    <span className="font-semibold text-slate-900">
                      {invoicePayment.method.toUpperCase()}
                      {invoicePayment.reference ? ` · ${invoicePayment.reference}` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Payment Date</span>
                    <span className="font-semibold text-slate-900">
                      {new Date(invoicePayment.paidAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-[#1B2432]">
                    <span>Amount Paid (HRA)</span>
                    <span className="tabular-nums">
                      {formatINR(invoicePayment.amount)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="h-4 w-4" /> Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareInvoice(invoicePayment)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1B2432] py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Share2 className="h-4 w-4" /> Share Invoice
                  </button>
                </div>
              </div>
            </div>
          );
        })() : null}
      </div>
    </AppShell>
  );
}
