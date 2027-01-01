"use client";

import React, { useState } from "react";
import { Calculator, FileText, Plus, Printer, Zap } from "lucide-react";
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

  const [newPeriod, setNewPeriod] = useState("2027-02");
  const [newDueDate, setNewDueDate] = useState("2027-02-05");
  const [newCycleLeaseId, setNewCycleLeaseId] = useState("");

  const [selectedCycleId, setSelectedCycleId] = useState("");
  const [chargeCategory, setChargeCategory] = useState<
    "rent" | "electricity" | "water" | "maintenance" | "parking" | "gas" | "other"
  >("water");
  const [chargeDesc, setChargeDesc] = useState("");
  const [chargeRupees, setChargeRupees] = useState("");
  const [chargeNote, setChargeNote] = useState("");
  const [chargeProofUrl, setChargeProofUrl] = useState("");
  const [uploadingChargeProof, setUploadingChargeProof] = useState(false);

  // Meter calculator state
  const [prevReading, setPrevReading] = useState("4455");
  const [currReading, setCurrReading] = useState("4615");
  const [rateRupees, setRateRupees] = useState("8");
  const [fixedRupees, setFixedRupees] = useState("200");
  const [meterProofUrl, setMeterProofUrl] = useState("");
  const [uploadingMeterProof, setUploadingMeterProof] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading billing statements...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, leases, units, profiles, billingCycles, charges, meterReadings, summary } = data;
  const isLandlord = profile.role === "landlord";
  const activeCycleId = selectedCycleId || billingCycles[0]?.id || "";
  const activeCycle = billingCycles.find((c) => c.id === activeCycleId);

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

  async function handleOpenCycle(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setErrMsg(null);
    const leaseId = newCycleLeaseId || leases[0]?.id;
    if (!leaseId) return;

    const res = await fetch("/api/billing-cycles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaseId, period: newPeriod, dueDate: newDueDate }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to open billing cycle");
      return;
    }
    setSelectedCycleId(json.cycle.id);
    setFeedback(`Opened billing cycle for ${newPeriod}`);
    await refresh();
  }

  async function handleAddCharge(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCycleId) return;
    setFeedback(null);
    setErrMsg(null);

    const res = await fetch(`/api/billing-cycles/${activeCycleId}/charges`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: chargeCategory,
        description: chargeDesc,
        amount: toPaise(Number(chargeRupees) || 0),
        proofUrl: chargeProofUrl || undefined,
        note: chargeNote || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to add charge");
      return;
    }
    setChargeDesc("");
    setChargeRupees("");
    setChargeNote("");
    setChargeProofUrl("");
    setFeedback("Extra charge added to statement.");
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
      setErrMsg(json.error ?? "Failed to save meter reading");
      return;
    }
    setMeterProofUrl("");
    setFeedback(`Electricity bill (${formatINR(json.calculation.billAmountPaise)}) added to ${activeCycle.period}`);
    await refresh();
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942]">
              {isLandlord ? "Bills & Meter Readings" : "Monthly Statements"}
            </h1>
            <p className="text-sm text-slate-600">
              Every rupee is itemized with transparent meter readings and proof notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" /> Print / PDF
            </button>

            {isLandlord && leases.length > 0 ? (
              <form onSubmit={handleOpenCycle} className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={newPeriod}
                onChange={(e) => setNewPeriod(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Open Cycle
              </button>
              </form>
            ) : null}
          </div>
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

        {billingCycles.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No billing cycles yet"
            description="Open a monthly billing cycle to start tracking rent and utility charges."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Statement List & Breakdown */}
            <div className="lg:col-span-2 space-y-4">
              {billingCycles.map((cycle) => {
                const cycleCharges = charges.filter(
                  (c) => c.cycleId === cycle.id && c.status === "active"
                );
                const cycleMeters = meterReadings.filter((m) => m.cycleId === cycle.id);
                const cycleLease = leases.find((l) => l.id === cycle.leaseId);
                const cycleUnit = cycleLease
                  ? units.find((u) => u.id === cycleLease.unitId)
                  : undefined;
                const cycleTenant = cycleLease
                  ? profiles.find((p) => p.id === cycleLease.tenantId)
                  : undefined;

                return (
                  <div
                    key={cycle.id}
                    className={`rounded-2xl bg-white border p-5 shadow-sm transition ${
                      cycle.id === activeCycleId ? "border-blue-400 ring-1 ring-blue-100" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedCycleId(cycle.id)}
                          className="text-left text-lg font-bold text-[#0F2942] hover:underline cursor-pointer"
                        >
                          {cycleTenant?.name ?? "Statement"} · {cycle.period}
                        </button>
                        <div className="text-xs text-slate-500">
                          {cycleUnit?.label ? `${cycleUnit.label} · ` : ""}Due date: {cycle.dueDate}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={cycle.status} />
                        <span className="text-xl font-bold text-[#0F2942] tabular-nums">
                          {formatINR(cycle.total)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 divide-y divide-slate-100">
                      {cycleCharges.map((chg) => (
                        <div key={chg.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                {chg.category}
                              </span>
                              <span className="text-sm font-medium text-slate-900">
                                {chg.description}
                              </span>
                            </div>
                            {chg.note ? (
                              <div className="text-xs text-slate-500 mt-0.5">{chg.note}</div>
                            ) : null}
                            {chg.proofUrl ? (
                              <a
                                href={chg.proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block text-xs font-semibold text-blue-600 hover:underline mt-0.5"
                              >
                                View attached proof
                              </a>
                            ) : null}
                          </div>
                          <div className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                            {formatINR(chg.amount)}
                          </div>
                        </div>
                      ))}
                    </div>

                    {cycleMeters.length > 0 ? (
                      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                        <div className="font-semibold flex items-center gap-1.5 text-[#0F2942] mb-1">
                          <Zap className="h-3.5 w-3.5 text-amber-600" />
                          Meter Reading Evidence
                        </div>
                        {cycleMeters.map((m) => (
                          <div key={m.id} className="space-y-1">
                            <div>
                              Previous: <strong>{m.previous}</strong> → Current:{" "}
                              <strong>{m.current}</strong> = <strong>{m.units} units</strong> ×{" "}
                              {formatINR(m.rate)} + {formatINR(m.fixedCharge)} fixed ={" "}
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
                    ) : null}

                    {/* Co-Tenant / Roommate Split Breakdown */}
                    {(() => {
                      const lease = leases.find((l) => l.id === cycle.leaseId);
                      if (!lease?.coTenants || lease.coTenants.length === 0) return null;
                      const primaryPct = getPrimarySharePercent(lease.coTenants);
                      const elecTotal = cycleCharges
                        .filter((c) => c.category === "electricity")
                        .reduce((s, c) => s + c.amount, 0);
                      const nonElecTotal = cycle.total - elecTotal;

                      return (
                        <div className="mt-3 rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-900 space-y-1.5">
                          <div className="font-bold">Roommate Split Summary</div>
                          <div className="flex justify-between">
                            <span>Primary Tenant ({primaryPct}%)</span>
                            <span className="font-semibold tabular-nums">
                              {formatINR(
                                splitAmountByShare(nonElecTotal, primaryPct) +
                                  (lease.coTenants.some((ct) => ct.splitElectricity)
                                    ? splitAmountByShare(elecTotal, primaryPct)
                                    : elecTotal)
                              )}
                            </span>
                          </div>
                          {lease.coTenants.map((ct) => {
                            const rentPart = splitAmountByShare(nonElecTotal, ct.sharePercent);
                            const elecPart = ct.splitElectricity
                              ? splitAmountByShare(elecTotal, ct.sharePercent)
                              : 0;
                            return (
                              <div key={ct.id} className="flex justify-between">
                                <span>
                                  {ct.name} ({ct.sharePercent}%{" "}
                                  {ct.splitElectricity ? "Rent + Elec" : "Rent only"})
                                </span>
                                <span className="font-semibold tabular-nums">
                                  {formatINR(rentPart + elecPart)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>

            {/* Right Column: Landlord Calculators & Add Charge */}
            {isLandlord ? (
              <div className="space-y-4">
                {/* Electricity Meter Calculator */}
                <form
                  onSubmit={handleSaveMeterToCycle}
                  className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                    <Calculator className="h-4 w-4 text-blue-600" />
                    <span>Electricity Meter Calculator</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Formula: (current − previous) × rate + fixed charge
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Previous</label>
                      <input
                        type="number"
                        min="0"
                        value={prevReading}
                        onChange={(e) => setPrevReading(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Current</label>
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
                    <label className="text-[11px] font-semibold text-slate-600">
                      Meter Photo / Proof (JPG, PNG, PDF — max 5 MB)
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
                        const res = await fetch("/api/upload", { method: "POST", body: fd });
                        const json = await res.json();
                        setUploadingMeterProof(false);
                        if (!res.ok) {
                          setErrMsg(json.error ?? "Meter photo upload failed");
                        } else {
                          setMeterProofUrl(json.filePath);
                          setFeedback(`Meter photo attached: ${file.name}`);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    />
                    {uploadingMeterProof ? (
                      <p className="text-[11px] text-blue-600 mt-1">Uploading meter photo...</p>
                    ) : meterProofUrl ? (
                      <p className="text-[11px] text-teal-700 mt-1">Attached: {meterProofUrl}</p>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    disabled={!liveMeterPreview || !activeCycle}
                    className="w-full rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    Add Electricity to {activeCycle?.period ?? "Cycle"}
                  </button>
                </form>

                {/* Add Extra Charge */}
                <form
                  onSubmit={handleAddCharge}
                  className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
                >
                  <div className="font-bold text-[#0F2942]">
                    Add Extra Charge ({activeCycle?.period})
                  </div>
                  <select
                    value={chargeCategory}
                    onChange={(e) =>
                      setChargeCategory(e.target.value as typeof chargeCategory)
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="water">Water</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="parking">Parking</option>
                    <option value="gas">Gas</option>
                    <option value="other">Other</option>
                    <option value="rent">Rent</option>
                  </select>
                  <input
                    required
                    value={chargeDesc}
                    onChange={(e) => setChargeDesc(e.target.value)}
                    placeholder="Description (e.g. Borewell water share)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={chargeRupees}
                    onChange={(e) => setChargeRupees(e.target.value)}
                    placeholder="Amount in ₹"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={chargeNote}
                    onChange={(e) => setChargeNote(e.target.value)}
                    placeholder="Optional note or proof reference"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">
                      Bill Proof (optional, JPG/PNG/PDF)
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingChargeProof(true);
                        setErrMsg(null);
                        const fd = new FormData();
                        fd.append("file", file);
                        const res = await fetch("/api/upload", { method: "POST", body: fd });
                        const json = await res.json();
                        setUploadingChargeProof(false);
                        if (!res.ok) {
                          setErrMsg(json.error ?? "Upload failed");
                        } else {
                          setChargeProofUrl(json.filePath);
                          setFeedback(`Attached proof: ${file.name}`);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    />
                    {uploadingChargeProof ? (
                      <p className="text-[11px] text-blue-600 mt-1">Uploading proof...</p>
                    ) : chargeProofUrl ? (
                      <p className="text-[11px] text-teal-700 mt-1">Attached: {chargeProofUrl}</p>
                    ) : null}
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#0F2942] py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Add Charge
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
