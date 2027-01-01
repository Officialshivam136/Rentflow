"use client";

import React, { useState } from "react";
import { Building2, Check, Copy, Link2, Plus, Upload, UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, toPaise } from "@/lib/money";

export default function PropertiesPage() {
  const { data, loading, error, refresh } = useDashboardData();

  // Add Property + Floor + Unit
  const [propName, setPropName] = useState("");
  const [propAddress, setPropAddress] = useState("");
  const [propType, setPropType] = useState<
    "apartment" | "house" | "pg" | "room" | "commercial"
  >("apartment");
  const [floor, setFloor] = useState("1st Floor");
  const [unitLabel, setUnitLabel] = useState("");
  const [submittingProp, setSubmittingProp] = useState(false);

  // Assign Tenant + KYC + Invite Code
  const [assignUnitId, setAssignUnitId] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [kycDocUrl, setKycDocUrl] = useState("");
  const [uploadingKyc, setUploadingKyc] = useState(false);
  const [rentRupees, setRentRupees] = useState("15000");
  const [depositRupees, setDepositRupees] = useState("30000");
  const [startDate, setStartDate] = useState("2027-01-01");
  const [endDate, setEndDate] = useState("2027-12-31");

  const [copiedUnitId, setCopiedUnitId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-600">
        Loading properties...
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="p-8 text-center text-sm text-red-600">
        {error ?? "Error"}
      </div>
    );
  }

  const { profile, properties, units, leases, profiles, summary } = data;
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
        floor,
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
    setFeedback(`Added ${json.property.name} (${json.unit.floor} · ${json.unit.label}).`);
    await refresh();
  }

  async function handleAssignTenant(e: React.FormEvent) {
    e.preventDefault();
    const targetUnitId =
      assignUnitId || units.find((u) => u.status === "vacant")?.id || units[0]?.id;
    if (!targetUnitId) return;

    setFeedback(null);
    const res = await fetch("/api/leases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitId: targetUnitId,
        tenantName,
        tenantPhone,
        kycDocUrl: kycDocUrl || undefined,
        rentAmount: toPaise(Number(rentRupees) || 0),
        deposit: toPaise(Number(depositRupees) || 0),
        dueDay: 5,
        startDate,
        endDate,
        noticeDays: 30,
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setTenantName("");
      setTenantPhone("");
      setKycDocUrl("");
      setFeedback(
        `Tenant onboarded! Invite Code: ${json.inviteCode} — share link from the unit card.`
      );
      await refresh();
    } else {
      setFeedback(json.error ?? "Failed to assign tenant");
    }
  }

  function getInviteUrl(unitId: string, inviteCode?: string) {
    const codePart = inviteCode ? `&code=${inviteCode}` : "";
    if (typeof window === "undefined") return `/tenant?unit=${unitId}${codePart}`;
    return `${window.location.origin}/tenant?unit=${unitId}${codePart}`;
  }

  async function handleCopyInvite(unitId: string, inviteCode?: string) {
    const url = getInviteUrl(unitId, inviteCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUnitId(unitId);
      setFeedback("Invitation link copied! Share it with your tenant.");
      setTimeout(() => setCopiedUnitId(null), 2500);
    } catch {
      setFeedback(`Invite link: ${url}`);
    }
  }

  return (
    <AppShell
      profile={profile}
      unreadNotifications={summary.unreadNotificationsCount}
    >
      <div className="space-y-6">
        <FadeIn>
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942] tracking-tight">
              {isLandlord ? "Properties, Units & Onboarding" : "My Rental Unit"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? "Add properties & floors, onboard tenants with KYC, and share invite codes."
                : "Your assigned property and monthly rent details."}
            </p>
          </div>
        </FadeIn>

        {feedback ? (
          <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-800">
            {feedback}
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Properties & Units List */}
          <div className={`${isLandlord ? "lg:col-span-2" : "lg:col-span-3"} space-y-4`}>
            {properties.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title="No properties yet"
                description="Add your first property, floor, and unit to onboard tenants."
              />
            ) : (
              properties.map((prop) => {
                const propUnits = units.filter((u) => u.propertyId === prop.id);
                return (
                  <InteractiveCard
                    key={prop.id}
                    className="rounded-3xl p-5 border-slate-200/90"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <h2 className="text-lg font-bold text-[#0F2942]">
                          {prop.name}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {prop.address}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-700">
                        {prop.propertyType}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {propUnits.map((unit) => {
                        const lease = leases.find((l) => l.unitId === unit.id);
                        const tenant = lease
                          ? profiles.find((p) => p.id === lease.tenantId)
                          : undefined;
                        const inviteUrl = getInviteUrl(unit.id, lease?.inviteCode);
                        const isCopied = copiedUnitId === unit.id;

                        return (
                          <div
                            key={unit.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-slate-900">
                                  {unit.label}{" "}
                                  {unit.floor ? (
                                    <span className="text-xs font-normal text-slate-500">
                                      ({unit.floor})
                                    </span>
                                  ) : null}
                                </div>
                                {lease ? (
                                  <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                                    <div>
                                      {tenant && isLandlord ? <strong>{tenant.name} · </strong> : null}
                                      Rent:{" "}
                                      <span className="font-semibold">
                                        {formatINR(lease.rentAmount)}
                                      </span>
                                      /mo · Deposit {formatINR(lease.deposit)}
                                      {lease.inviteCode ? (
                                        <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                                          {lease.inviteCode}
                                        </span>
                                      ) : null}
                                    </div>
                                    {!isLandlord ? (
                                      <div className="text-[11px] text-slate-500">
                                        Lease: {lease.startDate} to {lease.endDate} · Landlord:{" "}
                                        {profiles.find((p) => p.id === prop.ownerId)?.name ?? "Owner"} (
                                        {profiles.find((p) => p.id === prop.ownerId)?.phone ?? ""})
                                      </div>
                                    ) : null}
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500 mt-0.5">
                                    Vacant — assign a tenant or copy invite link
                                  </div>
                                )}
                              </div>
                              <StatusBadge status={unit.status} />
                            </div>

                            {isLandlord ? (
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2">
                                <div className="flex items-center gap-2 min-w-0 text-xs text-slate-600">
                                  <Link2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                  <span className="truncate font-mono">
                                    {inviteUrl}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {lease?.kycDocUrl ? (
                                    <a
                                      href={lease.kycDocUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-xs font-semibold text-teal-700 hover:underline"
                                    >
                                      KYC Doc
                                    </a>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyInvite(unit.id, lease?.inviteCode)
                                    }
                                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" /> Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" /> Copy Invite
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </InteractiveCard>
                );
              })
            )}
          </div>

          {/* Landlord Forms: 1. Add Property/Floor/Unit, 2. Onboard Tenant */}
          {isLandlord ? (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateProperty}
                className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                  <span>Add Property &amp; Floor</span>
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
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={propType}
                    onChange={(e) =>
                      setPropType(e.target.value as typeof propType)
                    }
                    className="rounded-xl border border-slate-300 px-2 py-2 text-xs bg-white"
                  >
                    <option value="apartment">Apartment</option>
                    <option value="house">House</option>
                    <option value="pg">PG</option>
                    <option value="room">Room</option>
                  </select>
                  <input
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="Floor"
                    className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                  <input
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="Flat 101"
                    className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingProp}
                  className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  {submittingProp ? "Adding..." : "Add Property & Unit"}
                </button>
              </form>

              <form
                onSubmit={handleAssignTenant}
                className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-teal-600 text-white">
                    <UserPlus className="h-4 w-4" />
                  </span>
                  <span>Assign Tenant &amp; KYC</span>
                </div>
                <select
                  value={
                    assignUnitId ||
                    units.find((u) => u.status === "vacant")?.id ||
                    units[0]?.id ||
                    ""
                  }
                  onChange={(e) => setAssignUnitId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label} ({u.floor ?? "Unit"} · {u.status})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    value={tenantName}
                    onChange={(e) => setTenantName(e.target.value)}
                    placeholder="Tenant Name"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={tenantPhone}
                    onChange={(e) => setTenantPhone(e.target.value)}
                    placeholder="Phone (+91...)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">
                      Base Rent (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={rentRupees}
                      onChange={(e) => setRentRupees(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600">
                      Deposit (₹)
                    </label>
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
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                    <Upload className="h-3.5 w-3.5" /> KYC Upload (Aadhaar / PAN)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingKyc(true);
                      const fd = new FormData();
                      fd.append("file", file);
                      const res = await fetch("/api/upload", {
                        method: "POST",
                        body: fd,
                      });
                      const json = await res.json();
                      setUploadingKyc(false);
                      if (res.ok) {
                        setKycDocUrl(json.filePath);
                        setFeedback(`KYC attached: ${file.name}`);
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
                  />
                  {uploadingKyc ? (
                    <p className="text-[11px] text-blue-600 mt-1">Uploading KYC...</p>
                  ) : kycDocUrl ? (
                    <p className="text-[11px] text-teal-700 mt-1">Attached: {kycDocUrl}</p>
                  ) : null}
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Assign Tenant &amp; Generate Invite Code
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
