"use client";

import React, { useState } from "react";
import { Building2, Link2, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import {
  formatINR,
  getPrimarySharePercent,
  splitAmountByShare,
  toPaise,
} from "@/lib/money";

export default function PropertiesPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [propName, setPropName] = useState("");
  const [propAddress, setPropAddress] = useState("");
  const [propType, setPropType] = useState<"apartment" | "house" | "pg" | "room" | "commercial">("apartment");
  const [unitLabel, setUnitLabel] = useState("");
  const [submittingProp, setSubmittingProp] = useState(false);

  const [inviteUnitId, setInviteUnitId] = useState("");
  const [inviteContact, setInviteContact] = useState("");
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const [leaseUnitId, setLeaseUnitId] = useState("");
  const [rentRupees, setRentRupees] = useState("15000");
  const [depositRupees, setDepositRupees] = useState("30000");
  const [dueDay, setDueDay] = useState("5");
  const [startDate, setStartDate] = useState("2027-01-01");
  const [endDate, setEndDate] = useState("2027-12-31");
  const [noticeDays, setNoticeDays] = useState("30");
  const [coName, setCoName] = useState("");
  const [coPhone, setCoPhone] = useState("");
  const [coShare, setCoShare] = useState("50");
  const [coSplitElec, setCoSplitElec] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading properties...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, properties, units, leases, summary } = data;
  const isLandlord = profile.role === "landlord";

  async function handleCreateProperty(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingProp(true);
    setFeedback(null);
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: propName,
        address: propAddress,
        propertyType: propType,
        unitLabel: unitLabel || "Unit 1",
      }),
    });
    const json = await res.json();
    setSubmittingProp(false);
    if (!res.ok) {
      setFeedback(json.error ?? "Failed to create property");
      return;
    }
    setPropName("");
    setPropAddress("");
    setUnitLabel("");
    setFeedback(`Created ${json.property.name} with ${json.unit.label}`);
    await refresh();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const targetUnit = units.find((u) => u.id === inviteUnitId) ?? units[0];
    if (!targetUnit) return;
    const res = await fetch(`/api/properties/${targetUnit.propertyId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unitId: targetUnit.id, contact: inviteContact }),
    });
    const json = await res.json();
    if (res.ok) {
      setInviteLink(json.inviteLink);
      setFeedback(`Invite generated for ${inviteContact}`);
    } else {
      setFeedback(json.error ?? "Invite failed");
    }
  }

  async function handleCreateLease(e: React.FormEvent) {
    e.preventDefault();
    const targetUnitId = leaseUnitId || units.find((u) => u.status === "vacant")?.id || units[0]?.id;
    if (!targetUnitId) return;

    const res = await fetch("/api/leases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitId: targetUnitId,
        rentAmount: toPaise(Number(rentRupees) || 0),
        deposit: toPaise(Number(depositRupees) || 0),
        dueDay: Number(dueDay) || 5,
        startDate,
        endDate,
        noticeDays: Number(noticeDays) || 30,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setFeedback("Lease created and unit marked occupied.");
      await refresh();
    } else {
      setFeedback(json.error ?? "Failed to create lease");
    }
  }

  async function handleMergeCoTenant(e: React.FormEvent, leaseId: string) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch(`/api/leases/${leaseId}/co-tenants`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: coName,
        phone: coPhone || undefined,
        sharePercent: Number(coShare) || 50,
        splitElectricity: coSplitElec,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setCoName("");
      setCoPhone("");
      setFeedback(`Merged ${json.coTenant.name} (${json.coTenant.sharePercent}% share) onto lease.`);
      await refresh();
    } else {
      setFeedback(json.error ?? "Failed to merge roommate");
    }
  }

  async function handleRemoveCoTenant(leaseId: string, coTenantId: string) {
    if (!window.confirm("Remove this roommate split from the lease?")) return;
    const res = await fetch(
      `/api/leases/${leaseId}/co-tenants?coTenantId=${encodeURIComponent(coTenantId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setFeedback("Removed roommate split.");
      await refresh();
    }
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">Properties, Units &amp; Leases</h1>
          <p className="text-sm text-slate-600">
            {isLandlord
              ? "Set up a property, invite a tenant, and configure monthly rent terms in under 5 minutes."
              : "Your active rental unit and lease agreement details."}
          </p>
        </div>

        {feedback ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
            {feedback}
          </div>
        ) : null}

        {/* Existing Properties & Units */}
        {properties.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No properties yet"
            description="Create your first property and unit below to start managing rent cycles."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {properties.map((prop) => {
              const propUnits = units.filter((u) => u.propertyId === prop.id);
              return (
                <div key={prop.id} className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#0F2942]">{prop.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">{prop.address}</p>
                    </div>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-700">
                      {prop.propertyType}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {propUnits.map((unit) => {
                      const lease = leases.find((l) => l.unitId === unit.id);
                      return (
                        <div
                          key={unit.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{unit.label}</div>
                            {lease ? (
                              <div className="text-xs text-slate-600 mt-0.5">
                                Rent: <span className="font-semibold">{formatINR(lease.rentAmount)}</span>/mo ·
                                Due day {lease.dueDay} · Deposit {formatINR(lease.deposit)}
                              </div>
                            ) : (
                              <div className="text-xs text-slate-500 mt-0.5">No active lease</div>
                            )}
                          </div>
                          <StatusBadge status={unit.status} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Roommate Merge & Split Share (Available for Tenant & Landlord) */}
        {leases.length > 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center gap-2 font-bold text-[#0F2942] mb-1">
              <Users className="h-5 w-5 text-teal-600" />
              <span>Roommate Merge &amp; Split Share (Rent + Electricity)</span>
            </div>
            <p className="text-xs text-slate-600 mb-4">
              Split one room/unit between roommates (e.g. 50% / 50%: ₹3,000 + ₹3,000 = ₹6,000 total) and optionally split electricity bills too.
            </p>

            {leases.map((lease) => {
              const primaryPct = getPrimarySharePercent(lease.coTenants);
              const primaryRent = splitAmountByShare(lease.rentAmount, primaryPct);
              return (
                <div key={lease.id} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between text-sm">
                      <div>
                        <span className="font-semibold text-slate-900">Primary Tenant</span>
                        <span className="ml-2 text-xs text-slate-500">({primaryPct}% share)</span>
                      </div>
                      <span className="font-bold text-[#0F2942] tabular-nums">
                        {formatINR(primaryRent)} / mo
                      </span>
                    </div>

                    {(lease.coTenants ?? []).map((ct) => (
                      <div
                        key={ct.id}
                        className="rounded-xl bg-teal-50 border border-teal-200 p-3 flex items-center justify-between text-sm"
                      >
                        <div>
                          <div className="font-semibold text-teal-900">
                            {ct.name}{" "}
                            <span className="text-xs font-normal text-teal-700">
                              ({ct.sharePercent}% share · {ct.splitElectricity ? "Rent + Electricity" : "Rent only"})
                            </span>
                          </div>
                          {ct.phone ? (
                            <div className="text-xs text-teal-700">{ct.phone}</div>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-teal-900 tabular-nums">
                            {formatINR(splitAmountByShare(lease.rentAmount, ct.sharePercent))} / mo
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCoTenant(lease.id, ct.id)}
                            className="rounded-lg p-1 text-red-600 hover:bg-red-100 cursor-pointer"
                            title="Remove roommate"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="pt-1 text-xs font-semibold text-slate-600 flex justify-between px-1">
                      <span>Combined Unit Rent</span>
                      <span className="tabular-nums">{formatINR(lease.rentAmount)} / mo</span>
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => handleMergeCoTenant(e, lease.id)}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <div className="text-sm font-bold text-[#0F2942]">
                      Merge a Roommate / Co-Tenant
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        required
                        value={coName}
                        onChange={(e) => setCoName(e.target.value)}
                        placeholder="Roommate name"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <input
                        value={coPhone}
                        onChange={(e) => setCoPhone(e.target.value)}
                        placeholder="Phone (optional)"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 items-center">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600">
                          Split Share (%)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={coShare}
                          onChange={(e) => setCoShare(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={coSplitElec}
                          onChange={(e) => setCoSplitElec(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                        Split electricity too
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-teal-600 py-2 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      Merge &amp; Split Bill
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Landlord Setup Forms */}
        {isLandlord ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Add Property */}
            <form
              onSubmit={handleCreateProperty}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                <Plus className="h-4 w-4 text-blue-600" />
                <span>1. Add Property &amp; Unit</span>
              </div>
              <input
                required
                value={propName}
                onChange={(e) => setPropName(e.target.value)}
                placeholder="Property name (e.g. Maple Heights)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={propAddress}
                onChange={(e) => setPropAddress(e.target.value)}
                placeholder="Full address"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={propType}
                  onChange={(e) => setPropType(e.target.value as typeof propType)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="apartment">Apartment</option>
                  <option value="house">House</option>
                  <option value="pg">PG</option>
                  <option value="room">Room</option>
                  <option value="commercial">Commercial</option>
                </select>
                <input
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="Unit label (Flat 101)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingProp}
                className="w-full rounded-xl bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {submittingProp ? "Saving..." : "Create Property"}
              </button>
            </form>

            {/* 2. Invite Tenant */}
            <form
              onSubmit={handleInvite}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                <UserPlus className="h-4 w-4 text-blue-600" />
                <span>2. Invite Tenant</span>
              </div>
              <select
                value={inviteUnitId || units[0]?.id || ""}
                onChange={(e) => setInviteUnitId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.status})
                  </option>
                ))}
              </select>
              <input
                required
                value={inviteContact}
                onChange={(e) => setInviteContact(e.target.value)}
                placeholder="Tenant phone or email"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#0F2942] py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Generate Invite Link
              </button>
              {inviteLink ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs break-all flex items-start gap-2">
                  <Link2 className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{inviteLink}</span>
                </div>
              ) : null}
            </form>

            {/* 3. Create Lease */}
            <form
              onSubmit={handleCreateLease}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="font-bold text-[#0F2942]">3. Configure Lease</div>
              <select
                value={leaseUnitId || units.find((u) => u.status === "vacant")?.id || units[0]?.id || ""}
                onChange={(e) => setLeaseUnitId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.status})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Monthly Rent (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={rentRupees}
                    onChange={(e) => setRentRupees(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Deposit (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={depositRupees}
                    onChange={(e) => setDepositRupees(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Due Day (1–28)</label>
                  <input
                    type="number"
                    min="1"
                    max="28"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">Notice Days</label>
                  <input
                    type="number"
                    min="0"
                    value={noticeDays}
                    onChange={(e) => setNoticeDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2 py-2 text-xs"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-teal-600 py-2 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                Create Active Lease
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
