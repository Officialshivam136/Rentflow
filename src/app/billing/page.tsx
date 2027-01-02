"use client";

import React, { useState } from "react";
import { Building2, Calculator, CheckCircle2, FileText, Printer, Send, Upload, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import { calculateElectricityBill, formatINR, toPaise } from "@/lib/money";

export default function BillingPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [selectedCycleId, setSelectedCycleId] = useState("");

  // Landlord Invoice Generator state
  const [invLeaseId, setInvLeaseId] = useState("");
  const [invPeriod, setInvPeriod] = useState("2027-02");
  const [invDueDate, setInvDueDate] = useState("2027-02-05");
  const [invWaterRupees, setInvWaterRupees] = useState("400");
  const [invMaintRupees, setInvMaintRupees] = useState("500");
  const [invLateFeeRupees, setInvLateFeeRupees] = useState("0");
  const [invPrevBalRupees, setInvPrevBalRupees] = useState("0");

  // Shared Electricity Meter state
  const [prevReading, setPrevReading] = useState("4455");
  const [currReading, setCurrReading] = useState("4615");
  const [rateRupees, setRateRupees] = useState("8");
  const [fixedRupees, setFixedRupees] = useState("200");
  const [meterProofUrl, setMeterProofUrl] = useState("");
  const [uploadingMeterProof, setUploadingMeterProof] = useState(false);
  const [billMonth, setBillMonth] = useState("2027-01");
  const [tenantRoomRentRupees, setTenantRoomRentRupees] = useState("4100");
  const [payingBill, setPayingBill] = useState(false);
  const [autoReceipt, setAutoReceipt] = useState<{
    receiptNo: string;
    totalRupees: number;
    roomRentRupees: number;
    electricityRupees: number;
    paidAt: string;
    month?: string;
  } | null>(null);
  const [billHistory, setBillHistory] = useState<
    Array<{
      receiptNo: string;
      month: string;
      totalRupees: number;
      roomRentRupees: number;
      electricityRupees: number;
      paidAt: string;
    }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("rentflow_tenant_bill_history");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        Loading bills &amp; invoices...
      </div>
    );
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const {
    profile,
    leases,
    units,
    profiles,
    billingCycles,
    charges,
    meterReadings,
    payments,
    summary,
  } = data;

  const isLandlord = profile.role === "landlord";
  const selectedInvLease = leases.find((l) => l.id === invLeaseId) ?? leases[0];

  // For Landlord: show bills where tenant uploaded proof/meter OR landlord generated invoice
  const visibleCycles = isLandlord
    ? billingCycles.filter((cycle) => {
        const hasTenantMeter = meterReadings.some(
          (m) =>
            m.cycleId === cycle.id &&
            (m.submittedByRole === "tenant" || Boolean(m.proofUrl))
        );
        const hasTenantPayment = payments.some((p) => p.cycleId === cycle.id);
        return (
          cycle.submittedByRole === "tenant" ||
          cycle.submittedByRole === "landlord" ||
          hasTenantMeter ||
          hasTenantPayment
        );
      })
    : billingCycles;

  const activeCycleId = selectedCycleId || visibleCycles[0]?.id || "";
  const activeCycle = visibleCycles.find((c) => c.id === activeCycleId);

  let liveMeterPreview: ReturnType<typeof calculateElectricityBill> | null = null;
  try {
    liveMeterPreview = calculateElectricityBill({
      previous: Number(prevReading) || 0,
      current: Number(currReading) || 0,
      ratePaise: toPaise(Number(rateRupees) || 0),
      fixedChargePaise: toPaise(Number(fixedRupees) || 0),
    });
  } catch {
    liveMeterPreview = null;
  }

  async function handleGenerateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInvLease) return;
    setFeedback(null);
    setErrMsg(null);

    const res = await fetch("/api/invoices/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leaseId: selectedInvLease.id,
        period: invPeriod,
        dueDate: invDueDate,
        baseRentPaise: selectedInvLease.rentAmount,
        electricity:
          liveMeterPreview
            ? {
                previous: liveMeterPreview.previous,
                current: liveMeterPreview.current,
                ratePaise: liveMeterPreview.ratePaise,
                fixedChargePaise: liveMeterPreview.fixedChargePaise,
              }
            : undefined,
        waterPaise: toPaise(Number(invWaterRupees) || 0),
        maintenancePaise: toPaise(Number(invMaintRupees) || 0),
        lateFeePaise: toPaise(Number(invLateFeeRupees) || 0),
        previousBalancePaise: toPaise(Number(invPrevBalRupees) || 0),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to generate invoice");
      return;
    }
    setFeedback(
      `Invoice generated & sent to Tenant App (${formatINR(json.cycle.total)}) for ${invPeriod}.`
    );
    await refresh();
  }

  async function handleSaveMeterToCycle(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCycle) return;
    setFeedback(null);
    setErrMsg(null);

    const res = await fetch("/api/meter-readings/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leaseId: activeCycle.leaseId,
        cycleId: activeCycle.id,
        previous: Number(prevReading),
        current: Number(currReading),
        rate: toPaise(Number(rateRupees) || 0),
        fixedCharge: toPaise(Number(fixedRupees) || 0),
        proofUrl: meterProofUrl || undefined,
        saveToCycle: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to submit meter reading");
      return;
    }
    setMeterProofUrl("");
    setFeedback(
      `Meter reading & electricity bill (${formatINR(json.calculation.billAmountPaise)}) submitted to landlord for ${activeCycle.period}.`
    );
    await refresh();
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1B2432]">
              {isLandlord ? "Invoices & Bills (Rent & Electricity)" : "My Bills & Meter Upload"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? "Generate monthly invoices or review tenant-uploaded rent & electricity bills."
                : "Rent and electricity are shown separately. Upload your meter reading & photo below."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer w-fit"
          >
            <Printer className="h-4 w-4" /> Print / PDF
          </button>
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

        {/* LANDLORD: Monthly Summary Cards */}
        {isLandlord ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Expected
              </p>
              <p className="mt-1 text-lg font-bold text-[#1B2432]">
                {formatINR(
                  visibleCycles.reduce((acc, c) => acc + c.total, 0)
                )}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Collected
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-800">
                {formatINR(
                  visibleCycles
                    .filter((c) => c.status === "paid")
                    .reduce((acc, c) => acc + c.total, 0)
                )}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                Pending
              </p>
              <p className="mt-1 text-lg font-bold text-amber-800">
                {formatINR(
                  visibleCycles
                    .filter((c) => c.status === "pending" || c.status === "draft")
                    .reduce((acc, c) => acc + c.total, 0)
                )}
              </p>
            </div>
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                Overdue
              </p>
              <p className="mt-1 text-lg font-bold text-rose-800">
                {formatINR(
                  visibleCycles
                    .filter((c) => c.status === "overdue")
                    .reduce((acc, c) => acc + c.total, 0)
                )}
              </p>
            </div>
          </div>
        ) : null}

        {/* LANDLORD: Monthly Invoice Generator */}
        {isLandlord && selectedInvLease ? (
          <form
            onSubmit={handleGenerateInvoice}
            className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-bold text-[#1B2432]">
                <Send className="h-4 w-4 text-blue-600" />
                <span>Monthly Invoice Generator</span>
              </div>
              <span className="text-xs text-slate-500">
                Auto-fills Base Rent ({formatINR(selectedInvLease.rentAmount)}) + notifies Tenant App
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Unit &amp; Tenant</label>
                <select
                  value={invLeaseId || selectedInvLease.id}
                  onChange={(e) => setInvLeaseId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {leases.map((l) => {
                    const u = units.find((x) => x.id === l.unitId);
                    const t = profiles.find((p) => p.id === l.tenantId);
                    return (
                      <option key={l.id} value={l.id}>
                        {u?.label ?? l.unitId} — {t?.name ?? "Tenant"} ({formatINR(l.rentAmount)})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Billing Month</label>
                <input
                  type="month"
                  value={invPeriod}
                  onChange={(e) => setInvPeriod(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Due Date</label>
                <input
                  type="date"
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Prev Meter</label>
                <input
                  type="number"
                  min="0"
                  value={prevReading}
                  onChange={(e) => setPrevReading(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Curr Meter</label>
                <input
                  type="number"
                  min="0"
                  value={currReading}
                  onChange={(e) => setCurrReading(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Rate (₹/unit)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={rateRupees}
                  onChange={(e) => setRateRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Fixed (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={fixedRupees}
                  onChange={(e) => setFixedRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Water (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={invWaterRupees}
                  onChange={(e) => setInvWaterRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Maintenance (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={invMaintRupees}
                  onChange={(e) => setInvMaintRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Late Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={invLateFeeRupees}
                  onChange={(e) => setInvLateFeeRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Prev Balance (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={invPrevBalRupees}
                  onChange={(e) => setInvPrevBalRupees(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs">
              <span>
                Electricity:{" "}
                <strong>
                  {liveMeterPreview ? formatINR(liveMeterPreview.billAmountPaise) : "Invalid meter"}
                </strong>{" "}
                · Estimated Invoice Total:{" "}
                <strong className="text-[#1B2432] text-sm">
                  {formatINR(
                    selectedInvLease.rentAmount +
                      (liveMeterPreview?.billAmountPaise ?? 0) +
                      toPaise(Number(invWaterRupees) || 0) +
                      toPaise(Number(invMaintRupees) || 0) +
                      toPaise(Number(invLateFeeRupees) || 0) +
                      toPaise(Number(invPrevBalRupees) || 0)
                  )}
                </strong>
              </span>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Send className="h-4 w-4" /> Generate &amp; Send Invoice
              </button>
            </div>
          </form>
        ) : null}

        {!isLandlord ? (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#1B2432]">
                  Room Rent + Electricity Bill &amp; Auto Receipt
                </h3>
                <p className="text-xs text-slate-600">
                  Select month, enter room rent, electricity units &amp; rate, upload meter photo, then pay directly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Month
                  </label>
                  <input
                    type="month"
                    value={billMonth}
                    onChange={(e) => setBillMonth(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Monthly Room Rent (₹)
                  </label>
                  <input
                    type="number"
                    value={tenantRoomRentRupees}
                    onChange={(e) => setTenantRoomRentRupees(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Previous Electricity Units
                  </label>
                  <input
                    type="number"
                    value={prevReading}
                    onChange={(e) => setPrevReading(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Electricity Units
                  </label>
                  <input
                    type="number"
                    value={currReading}
                    onChange={(e) => setCurrReading(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Electricity Rate (₹/unit)
                  </label>
                  <input
                    type="number"
                    value={rateRupees}
                    onChange={(e) => setRateRupees(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upload Electricity Bill Photo
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={uploadingMeterProof}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingMeterProof(true);
                      const fd = new FormData();
                      fd.append("file", file);
                      const res = await fetch("/api/upload", { method: "POST", body: fd });
                      const json = await res.json();
                      setUploadingMeterProof(false);
                      if (res.ok) {
                        setMeterProofUrl(json.url || json.filePath || "");
                        setFeedback("Electricity bill photo uploaded!");
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#1B2432] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F7F8FA] border border-slate-200/80 p-4">
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Total Payable ({billMonth}) · Rent ₹{Number(tenantRoomRentRupees) || 0} + Elec ₹
                    {Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100)}
                  </p>
                  <p className="text-xl font-bold text-[#1B2432]">
                    ₹
                    {(Number(tenantRoomRentRupees) || 0) +
                      Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const roomRupees = Number(tenantRoomRentRupees) || 0;
                    const elecRupees = Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100);
                    const totalRupees = roomRupees + elecRupees;
                    const landlordProf = data.profiles.find((p) => p.role === "landlord");
                    const upiId = landlordProf?.upiId || "landlord@okicici";
                    const upiLink = `upi://pay?pa=${encodeURIComponent(
                      upiId
                    )}&pn=${encodeURIComponent(
                      landlordProf?.name || "Landlord"
                    )}&am=${totalRupees.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
                      `Rent + Elec ${billMonth}`
                    )}`;
                    const receiptEntry = {
                      receiptNo: `RCPT-${Date.now().toString().slice(-6)}`,
                      month: billMonth,
                      totalRupees,
                      roomRentRupees: roomRupees,
                      electricityRupees: elecRupees,
                      paidAt: new Date().toLocaleString("en-IN"),
                    };
                    setAutoReceipt(receiptEntry);
                    const updatedHistory = [receiptEntry, ...billHistory];
                    setBillHistory(updatedHistory);
                    try {
                      window.localStorage.setItem(
                        "rentflow_tenant_bill_history",
                        JSON.stringify(updatedHistory)
                      );
                    } catch {
                      // ignore storage errors
                    }
                    if (activeCycle?.id) {
                      fetch("/api/payments", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          cycleId: activeCycle.id,
                          amountPaise: totalRupees * 100,
                          method: "upi",
                          note: `Room Rent + Electricity (${billMonth})`,
                        }),
                      }).catch(() => {});
                    }
                    window.location.href = upiLink;
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1B2432] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#273346] cursor-pointer"
                >
                  Submit &amp; Pay ₹
                  {(Number(tenantRoomRentRupees) || 0) +
                    Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100)}
                </button>
              </div>

              {autoReceipt ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    Auto-Generated Receipt · {autoReceipt.receiptNo}
                  </div>
                  <p className="text-xs text-emerald-900">
                    Paid ₹{autoReceipt.totalRupees} (Room Rent ₹{autoReceipt.roomRentRupees} + Electricity ₹{autoReceipt.electricityRupees}) on {autoReceipt.paidAt}
                  </p>
                </div>
              ) : null}

              {billHistory.length > 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Paid Bills History (Every Month)
                  </h4>
                  <div className="divide-y divide-slate-200/80 rounded-xl bg-white border border-slate-200/80">
                    {billHistory.map((item) => (
                      <div
                        key={item.receiptNo}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div>
                          <p className="text-xs font-bold text-[#1B2432]">
                            {item.month} · {item.receiptNo}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Rent ₹{item.roomRentRupees} + Elec ₹{item.electricityRupees} · {item.paidAt}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-emerald-700">
                          ₹{item.totalRupees} Paid
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {visibleCycles.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title={isLandlord ? "No tenant-uploaded bills yet" : "No billing cycles yet"}
            description={
              isLandlord
                ? "Generate an invoice above or wait for a tenant to upload their meter reading."
                : "Your monthly rent cycle will appear here."
            }
          />
        ) : (
          <div className="space-y-8">
            {/* SECTION 1: RENT BILLS */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B2432] text-white">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#1B2432]">Rent Bills</h2>
                  <p className="text-xs text-slate-500">
                    Monthly room/flat rent and uploaded payment proofs
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleCycles.map((cycle) => {
                  const cycleLease = leases.find((l) => l.id === cycle.leaseId);
                  const cycleUnit = cycleLease
                    ? units.find((u) => u.id === cycleLease.unitId)
                    : undefined;
                  const cycleTenant = cycleLease
                    ? profiles.find((p) => p.id === cycleLease.tenantId)
                    : undefined;
                  const rentCharge = charges.find(
                    (c) =>
                      c.cycleId === cycle.id &&
                      c.category === "rent" &&
                      c.status === "active"
                  );
                  const rentAmount = rentCharge?.amount ?? cycleLease?.rentAmount ?? 0;
                  const cyclePayments = payments.filter((p) => p.cycleId === cycle.id);

                  return (
                    <div
                      key={`rent-${cycle.id}`}
                      onClick={() => setSelectedCycleId(cycle.id)}
                      className={`rounded-2xl bg-white border p-5 shadow-sm transition cursor-pointer ${
                        cycle.id === activeCycleId && !isLandlord
                          ? "border-blue-400 ring-1 ring-blue-100"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-bold text-[#1B2432]">
                            {cycleTenant?.name ?? "Rent"} · {cycle.period}
                          </div>
                          <div className="text-xs text-slate-500">
                            {cycleUnit?.label ?? "Unit"} · Due {cycle.dueDate}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={cycle.status} />
                          <span className="text-lg font-bold text-[#1B2432] tabular-nums">
                            {formatINR(rentAmount)}
                          </span>
                        </div>
                      </div>

                      {cyclePayments.length > 0 ? (
                        <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
                          {cyclePayments.map((p) => (
                            <div
                              key={p.id}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>
                                Paid {formatINR(p.amount)} ({p.method.toUpperCase()})
                                {p.reference ? ` · ${p.reference}` : ""}
                              </span>
                              <div className="flex items-center gap-2">
                                {p.proofUrl ? (
                                  <a
                                    href={p.proofUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-blue-600 hover:underline"
                                  >
                                    View receipt
                                  </a>
                                ) : null}
                                <StatusBadge status={p.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* SECTION 2: ELECTRICITY BILLS & METER READINGS */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                  <Zap className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#1B2432]">
                    Electricity Bills &amp; Meter Readings
                  </h2>
                  <p className="text-xs text-slate-500">
                    Separate electricity meter readings, unit calculations, and meter photos
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div
                  className={`${
                    isLandlord
                      ? "lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4"
                      : "lg:col-span-2 space-y-4"
                  }`}
                >
                  {visibleCycles.map((cycle) => {
                    const cycleLease = leases.find((l) => l.id === cycle.leaseId);
                    const cycleUnit = cycleLease
                      ? units.find((u) => u.id === cycleLease.unitId)
                      : undefined;
                    const cycleTenant = cycleLease
                      ? profiles.find((p) => p.id === cycleLease.tenantId)
                      : undefined;
                    const cycleMeters = meterReadings.filter((m) => m.cycleId === cycle.id);
                    const elecCharges = charges.filter(
                      (c) =>
                        c.cycleId === cycle.id &&
                        c.category === "electricity" &&
                        c.status === "active"
                    );
                    const elecTotal = elecCharges.reduce((s, c) => s + c.amount, 0);

                    return (
                      <div
                        key={`elec-${cycle.id}`}
                        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-bold text-[#1B2432]">
                              {cycleTenant?.name ?? "Electricity"} · {cycle.period}
                            </div>
                            <div className="text-xs text-slate-500">
                              {cycleUnit?.label ?? "Unit"}
                            </div>
                          </div>
                          <span className="text-lg font-bold text-amber-600 tabular-nums">
                            {formatINR(elecTotal)}
                          </span>
                        </div>

                        {cycleMeters.length > 0 ? (
                          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs text-slate-800 space-y-1.5">
                            {cycleMeters.map((m) => (
                              <div key={m.id} className="space-y-1">
                                <div>
                                  Previous: <strong>{m.previous}</strong> → Current:{" "}
                                  <strong>{m.current}</strong> ={" "}
                                  <strong>{m.units} units</strong> × {formatINR(m.rate)} +{" "}
                                  {formatINR(m.fixedCharge)} fixed ={" "}
                                  <strong>{formatINR(m.billAmount)}</strong>
                                </div>
                                {m.proofUrl ? (
                                  <a
                                    href={m.proofUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-block font-semibold text-blue-600 hover:underline"
                                  >
                                    View meter photo / proof
                                  </a>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            No meter reading uploaded for this cycle yet.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Tenant Meter Upload Form */}
                {isLandlord ? (
                  <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#1B2432]">
                          Rent &amp; Bill Payments Received
                        </h3>
                        <p className="text-xs text-slate-600">
                          See which tenants have paid their rent/bills, the exact date, and notify tenants for rent.
                        </p>
                      </div>
                      <button
                        id="notify-rent"
                        type="button"
                        onClick={async () => {
                          setFeedback(null);
                          const res = await fetch("/api/announcements", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              title: "Rent Payment Reminder",
                              message: "Please pay your monthly rent & electricity bill via the RentFlow Tenant app.",
                              targetType: "all",
                            }),
                          });
                          if (res.ok) {
                            setFeedback("Rent reminder notification sent to all tenants!");
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2432] px-4 py-2 text-xs font-semibold text-white hover:bg-[#273346] cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Notify Tenants for Rent
                      </button>
                    </div>

                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100">
                      {data.payments.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No rent payments received yet.
                        </div>
                      ) : (
                        data.payments.map((payment) => {
                          const cycle = billingCycles.find((c) => c.id === payment.cycleId);
                          const lease = leases.find((l) => l.id === cycle?.leaseId);
                          const tenant = profiles.find((p) => p.id === lease?.tenantId);
                          return (
                            <div
                              key={payment.id}
                              className="flex items-center justify-between px-4 py-3"
                            >
                              <div>
                                <p className="text-sm font-semibold text-[#1B2432]">
                                  {tenant?.name || "Tenant"}
                                </p>
                                <p className="text-xs text-slate-500">
                                  Paid on {payment.paidAt.slice(0, 10)} · {payment.method.toUpperCase()}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-bold text-emerald-600">
                                  {formatINR(payment.amount)}
                                </p>
                                <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  {payment.status}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                ) : null}

                {!isLandlord ? (
                  <div className="space-y-4">
                    <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
                      <div>
                        <h3 className="text-base font-bold text-[#1B2432]">
                          Room Rent + Electricity Bill &amp; Auto Receipt
                        </h3>
                        <p className="text-xs text-slate-600">
                          Upload your electricity meter photo, enter units &amp; assigned room rent, then pay directly.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Select Month
                          </label>
                          <input
                            type="month"
                            value={billMonth}
                            onChange={(e) => setBillMonth(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Monthly Room Rent (₹)
                          </label>
                          <input
                            type="number"
                            value={tenantRoomRentRupees}
                            onChange={(e) => setTenantRoomRentRupees(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Previous Electricity Units
                          </label>
                          <input
                            type="number"
                            value={prevReading}
                            onChange={(e) => setPrevReading(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Current Electricity Units
                          </label>
                          <input
                            type="number"
                            value={currReading}
                            onChange={(e) => setCurrReading(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Electricity Rate (₹/unit)
                          </label>
                          <input
                            type="number"
                            value={rateRupees}
                            onChange={(e) => setRateRupees(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Upload Electricity Bill Photo
                          </label>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={uploadingMeterProof}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingMeterProof(true);
                              const fd = new FormData();
                              fd.append("file", file);
                              const r = await fetch("/api/upload", { method: "POST", body: fd });
                              const j = await r.json().catch(() => ({}));
                              setUploadingMeterProof(false);
                              if (r.ok && j.url) {
                                setMeterProofUrl(j.url);
                                setFeedback("Electricity bill photo uploaded!");
                              } else {
                                setErrMsg(j.error ?? "Photo upload failed");
                              }
                            }}
                            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#1B2432] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1B2432] p-4 text-white">
                        <div>
                          <p className="text-xs text-slate-300">Total Payable</p>
                          <p className="text-xl font-bold">
                            ₹
                            {(Number(tenantRoomRentRupees) || 0) +
                              Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={payingBill}
                          onClick={async () => {
                            const elecRupees = Math.round((liveMeterPreview?.billAmountPaise ?? 0) / 100);
                            const roomRupees = Number(tenantRoomRentRupees) || 0;
                            const totalRupees = roomRupees + elecRupees;
                            if (totalRupees <= 0 || !activeCycleId) return;
                            setPayingBill(true);
                            setErrMsg(null);
                            const res = await fetch("/api/payments", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                cycleId: activeCycleId,
                                amount: toPaise(totalRupees),
                                method: "upi",
                                reference: `UPI-${Date.now().toString().slice(-6)}`,
                                note: `Room Rent ₹${roomRupees} + Electricity ₹${elecRupees}`,
                                proofUrl: meterProofUrl || undefined,
                              }),
                            });
                            setPayingBill(false);
                            if (!res.ok) {
                              const j = await res.json().catch(() => ({}));
                              setErrMsg(j.error ?? "Payment failed");
                              return;
                            }
                            setAutoReceipt({
                              receiptNo: `RCP-${Date.now().toString().slice(-6)}`,
                              totalRupees,
                              roomRentRupees: roomRupees,
                              electricityRupees: elecRupees,
                              paidAt: new Date().toISOString().slice(0, 10),
                            });
                            setFeedback("Bill submitted! Opening UPI app to pay...");
                            await refresh();
                            const landlordProf = data.profiles.find((p) => p.role === "landlord");
                            const upi = landlordProf?.upiId || "landlord@okicici";
                            const upiUrl = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(
                              landlordProf?.name || "Landlord"
                            )}&am=${totalRupees}&cu=INR&tn=${encodeURIComponent(`RentFlow ${billMonth}`)}`;
                            window.location.href = upiUrl;
                          }}
                          className="rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
                        >
                          {payingBill ? "Processing..." : "Submit & Pay via UPI"}
                        </button>
                      </div>

                      {autoReceipt ? (
                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-800">
                              Auto-Generated Receipt · {autoReceipt.receiptNo}
                            </span>
                            <button
                              type="button"
                              onClick={() => window.print()}
                              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1B2432] border border-emerald-200 cursor-pointer"
                            >
                              <Printer className="h-3 w-3" /> Print / PDF
                            </button>
                          </div>
                          <p className="text-xs text-emerald-900">
                            Paid ₹{autoReceipt.totalRupees} (Room Rent ₹{autoReceipt.roomRentRupees} + Electricity ₹{autoReceipt.electricityRupees}) on {autoReceipt.paidAt}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {!isLandlord ? (
                  <form
                    onSubmit={handleSaveMeterToCycle}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
                  >
                    <div className="flex items-center gap-2 font-bold text-[#1B2432]">
                      <Calculator className="h-4 w-4 text-blue-600" />
                      <span>Upload Meter Reading</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Submit your electricity meter reading &amp; photo for {activeCycle?.period}.
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Previous
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={prevReading}
                          onChange={(e) => setPrevReading(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Current
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={currReading}
                          onChange={(e) => setCurrReading(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Rate (₹/unit)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={rateRupees}
                          onChange={(e) => setRateRupees(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Fixed (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={fixedRupees}
                          onChange={(e) => setFixedRupees(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    {liveMeterPreview ? (
                      <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                        {liveMeterPreview.formulaText}
                      </div>
                    ) : (
                      <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                        Current reading must be ≥ previous reading.
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                        <Upload className="h-3.5 w-3.5" />
                        Meter Photo / Bill (JPG, PNG, PDF)
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setUploadingMeterProof(true);
                          setErrMsg(null);
                          const fd = new FormData();
                          fd.append("file", file);
                          const res = await fetch("/api/upload", {
                            method: "POST",
                            body: fd,
                          });
                          const json = await res.json();
                          setUploadingMeterProof(false);
                          if (!res.ok) {
                            setErrMsg(json.error ?? "Meter photo upload failed");
                          } else {
                            setMeterProofUrl(json.filePath);
                            setFeedback(`Meter photo attached: ${file.name}`);
                          }
                        }}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
                      />
                      {uploadingMeterProof ? (
                        <p className="text-[11px] text-blue-600 mt-1">
                          Uploading meter photo...
                        </p>
                      ) : meterProofUrl ? (
                        <p className="text-[11px] text-teal-700 mt-1">
                          Attached: {meterProofUrl}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="submit"
                      disabled={!liveMeterPreview || !activeCycle}
                      className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      Submit Electricity Bill
                    </button>
                  </form>
                ) : null}
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
