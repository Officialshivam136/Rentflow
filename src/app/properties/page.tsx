"use client";

import React, { useState } from "react";
import { Building2, Check, Copy, Link2, Upload, UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, toPaise } from "@/lib/money";

export default function PropertiesPage() {
  const { data, loading, error, refresh } = useDashboardData();

  // Incorporate New Tenant + KYC (auto-creates property/unit if needed)
  const [propertyName, setPropertyName] = useState("");
  const [propertyAddress, setPropertyAddress] = useState("");
  const [floor, setFloor] = useState("1st Floor");
  const [unitLabel, setUnitLabel] = useState("Flat 101");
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

  async function handleAddTenantAndKyc(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    // Create property + unit first
    const propRes = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: propertyName.trim(),
        address: propertyAddress.trim() || propertyName.trim(),
        propertyType: "apartment",
        floor: floor.trim() || "1st Floor",
        unitLabel: unitLabel.trim() || "Flat 101",
      }),
    });
    const propJson = await propRes.json();
    if (!propRes.ok) {
      setFeedback(propJson.error ?? "Failed to create unit");
      return;
    }

    const leaseRes = await fetch("/api/leases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitId: propJson.unit.id,
        tenantName: tenantName.trim(),
        tenantPhone: tenantPhone.trim(),
        kycDocUrl: kycDocUrl || undefined,
        rentAmount: toPaise(Number(rentRupees) || 0),
        deposit: toPaise(Number(depositRupees) || 0),
        dueDay: 5,
        startDate,
        endDate,
        noticeDays: 30,
      }),
    });
    const leaseJson = await leaseRes.json();
    if (leaseRes.ok) {
      setPropertyName("");
      setPropertyAddress("");
      setTenantName("");
      setTenantPhone("");
      setKycDocUrl("");
      setFeedback(
        `Tenant ${tenantName} added with KYC! Invite Code: ${leaseJson.inviteCode}`
      );
      await refresh();
    } else {
      setFeedback(leaseJson.error ?? "Failed to assign tenant");
    }
  }

  function getInviteUrl(unitId: string, inviteCode?: string) {
    const codePart = inviteCode ? `&code=${inviteCode}` : "";
    if (typeof window === "undefined") return `/tenant?unit=${unitId}${codePart}`;
    return `${window.location.origin}/tenant?unit=${unitId}${codePart}`;
  }

  async function handlePickContact() {
    try {
      const nav = navigator as Navigator & {
        contacts?: {
          select: (
            props: string[],
            opts?: { multiple?: boolean }
          ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
        };
      };
      if (!nav.contacts?.select) {
        setFeedback("Contact picker is supported on mobile Chrome/Android. Enter name & number manually.");
        return;
      }
      const contacts = await nav.contacts.select(["name", "tel"], { multiple: false });
      const picked = contacts?.[0];
      if (picked) {
        if (picked.name?.[0]) setTenantName(picked.name[0]);
        if (picked.tel?.[0]) setTenantPhone(picked.tel[0].replace(/\s+/g, ""));
        setFeedback("Contact selected! Complete KYC & click Add Tenant to generate invite.");
      }
    } catch {
      setFeedback("Could not open contacts. Please enter name & mobile manually.");
    }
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
            <h1 className="text-2xl font-bold text-[#1B2432] tracking-tight">
              {isLandlord ? "Tenants & KYC Onboarding" : "My Rental Unit"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? "Add a new tenant with KYC verification and share their invite code."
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
          {/* Properties & Tenants List */}
          <div className={`${isLandlord ? "lg:col-span-2" : "lg:col-span-3"} space-y-4`}>
            {properties.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title={isLandlord ? "No tenants onboarded yet" : "No unit assigned yet"}
                description={
                  isLandlord
                    ? "Use the New Tenant & KYC form to add your first tenant and generate their invite code."
                    : "Ask your landlord for an invite code to link your unit."
                }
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
                        <h2 className="text-lg font-bold text-[#1B2432]">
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
                                    Vacant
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

          {/* Landlord Form: Incorporate New Tenant & KYC Only */}
          {isLandlord ? (
            <form
              onSubmit={handleAddTenantAndKyc}
              className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <div className="flex items-center gap-2 font-bold text-[#1B2432]">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-teal-600 text-white">
                  <UserPlus className="h-4 w-4" />
                </span>
                <span>Add New Tenant &amp; KYC</span>
              </div>

              <input
                required
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder="Building / Property Name"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
                placeholder="Property Address"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div id="add-tenant" className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Tenant Details</span>
                <button
                  type="button"
                  onClick={handlePickContact}
                  className="rounded-full bg-[#1B2432] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#273346] cursor-pointer"
                >
                  Pick from Contacts
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="Floor (e.g. 1st Floor)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="Flat / Room (e.g. 101)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div id="add-tenant" className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Tenant Details</span>
                <button
                  type="button"
                  onClick={handlePickContact}
                  className="rounded-full bg-[#1B2432] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#273346] cursor-pointer"
                >
                  Pick from Contacts
                </button>
              </div>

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
                  placeholder="Mobile (+91...)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div id="add-tenant" className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Tenant Details</span>
                <button
                  type="button"
                  onClick={handlePickContact}
                  className="rounded-full bg-[#1B2432] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#273346] cursor-pointer"
                >
                  Pick from Contacts
                </button>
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

              <div id="add-tenant" className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Tenant Details</span>
                <button
                  type="button"
                  onClick={handlePickContact}
                  className="rounded-full bg-[#1B2432] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#273346] cursor-pointer"
                >
                  Pick from Contacts
                </button>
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
                Add Tenant &amp; Generate Invite Code
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
