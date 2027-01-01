"use client";

import React, { useState } from "react";
import { Building2, Calculator, FileText, Printer, Upload, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import {
  calculateElectricityBill,
  formatINR,
  getPrimarySharePercent,
  splitAmountByShare,
  toPaise,
} from "@/lib/money";

export default function BillingPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [selectedCycleId, setSelectedCycleId] = useState("");

  // Tenant Meter & Bill Upload state
  const [prevReading, setPrevReading] = useState("4455");
  const [currReading, setCurrReading] = useState("4615");
  const [rateRupees, setRateRupees] = useState("8");
  const [fixedRupees, setFixedRupees] = useState("200");
  const [meterProofUrl, setMeterProofUrl] = useState("");
  const [uploadingMeterProof, setUploadingMeterProof] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        Loading bills &amp; meter readings...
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

  // For Landlord: ONLY show cycles where the tenant has uploaded a meter reading or payment/bill proof
  const visibleCycles = isLandlord
    ? billingCycles.filter((cycle) => {
        const hasTenantMeter = meterReadings.some(
          (m) =>
            m.cycleId === cycle.id &&
            (m.submittedByRole === "tenant" || Boolean(m.proofUrl))
        );
        const hasTenantPayment = payments.some((p) => p.cycleId === cycle.id);
        return cycle.submittedByRole === "tenant" || hasTenantMeter || hasTenantPayment;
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
            <h1 className="text-2xl font-bold text-[#0F2942]">
              {isLandlord ? "Bills (Rent & Electricity)" : "My Bills & Meter Upload"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? "Rent and electricity bills are shown in separate sections for tenant-uploaded records."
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

        {visibleCycles.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title={isLandlord ? "No tenant-uploaded bills yet" : "No billing cycles yet"}
            description={
              isLandlord
                ? "Rent and electricity bills will appear here once a tenant uploads their meter reading or bill proof."
                : "Your monthly rent cycle will appear here."
            }
          />
        ) : (
          <div className="space-y-8">
            {/* SECTION 1: RENT BILLS */}
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2942] text-white">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[#0F2942]">Rent Bills</h2>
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

                  const primaryPct = getPrimarySharePercent(cycleLease?.coTenants);
                  const hasSplit = Boolean(
                    cycleLease?.coTenants && cycleLease.coTenants.length > 0
                  );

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
                          <div className="text-base font-bold text-[#0F2942]">
                            {cycleTenant?.name ?? "Rent"} · {cycle.period}
                          </div>
                          <div className="text-xs text-slate-500">
                            {cycleUnit?.label ?? "Unit"} · Due {cycle.dueDate}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={cycle.status} />
                          <span className="text-lg font-bold text-[#0F2942] tabular-nums">
                            {formatINR(rentAmount)}
                          </span>
                        </div>
                      </div>

                      {!isLandlord && hasSplit && cycleLease?.coTenants ? (
                        <div className="mt-3 rounded-xl bg-teal-50 border border-teal-200 p-2.5 text-xs text-teal-900 space-y-1">
                          <div className="font-semibold">Rent Split</div>
                          <div className="flex justify-between">
                            <span>Primary ({primaryPct}%)</span>
                            <span className="font-semibold tabular-nums">
                              {formatINR(splitAmountByShare(rentAmount, primaryPct))}
                            </span>
                          </div>
                          {cycleLease.coTenants.map((ct) => (
                            <div key={ct.id} className="flex justify-between">
                              <span>
                                {ct.name} ({ct.sharePercent}%)
                              </span>
                              <span className="font-semibold tabular-nums">
                                {formatINR(splitAmountByShare(rentAmount, ct.sharePercent))}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}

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
                  <h2 className="text-lg font-bold text-[#0F2942]">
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
                    isLandlord ? "lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4" : "lg:col-span-2 space-y-4"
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

                    const primaryPct = getPrimarySharePercent(cycleLease?.coTenants);
                    const hasElecSplit = Boolean(
                      cycleLease?.coTenants?.some((ct) => ct.splitElectricity)
                    );

                    return (
                      <div
                        key={`elec-${cycle.id}`}
                        className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-bold text-[#0F2942]">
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

                        {!isLandlord && hasElecSplit && elecTotal > 0 && cycleLease?.coTenants ? (
                          <div className="rounded-xl bg-teal-50 border border-teal-200 p-2.5 text-xs text-teal-900 space-y-1">
                            <div className="font-semibold">Electricity Split</div>
                            <div className="flex justify-between">
                              <span>Primary ({primaryPct}%)</span>
                              <span className="font-semibold tabular-nums">
                                {formatINR(splitAmountByShare(elecTotal, primaryPct))}
                              </span>
                            </div>
                            {cycleLease.coTenants
                              .filter((ct) => ct.splitElectricity)
                              .map((ct) => (
                                <div key={ct.id} className="flex justify-between">
                                  <span>
                                    {ct.name} ({ct.sharePercent}%)
                                  </span>
                                  <span className="font-semibold tabular-nums">
                                    {formatINR(
                                      splitAmountByShare(elecTotal, ct.sharePercent)
                                    )}
                                  </span>
                                </div>
                              ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Tenant Meter Upload Form */}
                {!isLandlord ? (
                  <form
                    onSubmit={handleSaveMeterToCycle}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
                  >
                    <div className="flex items-center gap-2 font-bold text-[#0F2942]">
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
