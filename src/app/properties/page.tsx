"use client";

import React, { useState } from "react";
import { Building2, Check, Copy, Link2, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { StatusBadge } from "@/components/StatusBadge";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR } from "@/lib/money";

export default function PropertiesPage() {
  const { data, loading, error, refresh } = useDashboardData();

  const [propName, setPropName] = useState("");
  const [propAddress, setPropAddress] = useState("");
  const [propType, setPropType] = useState<
    "apartment" | "house" | "pg" | "room" | "commercial"
  >("apartment");
  const [unitLabel, setUnitLabel] = useState("");
  const [submittingProp, setSubmittingProp] = useState(false);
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
    setFeedback(`Added ${json.property.name} (${json.unit.label}).`);
    await refresh();
  }

  function getInviteUrl(unitId: string) {
    if (typeof window === "undefined") return `/tenant?unit=${unitId}`;
    return `${window.location.origin}/tenant?unit=${unitId}`;
  }

  async function handleCopyInvite(unitId: string) {
    const url = getInviteUrl(unitId);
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
              {isLandlord ? "Properties & Invitation Links" : "My Rental Unit"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? "Add your properties and share a direct invitation link with tenants."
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
                description="Add your first property and unit to get an invitation link."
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
                        const inviteUrl = getInviteUrl(unit.id);
                        const isCopied = copiedUnitId === unit.id;

                        return (
                          <div
                            key={unit.id}
                            className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-bold text-slate-900">
                                  {unit.label}
                                </div>
                                {lease ? (
                                  <div className="text-xs text-slate-600 mt-0.5">
                                    Rent:{" "}
                                    <span className="font-semibold">
                                      {formatINR(lease.rentAmount)}
                                    </span>
                                    /mo · Due day {lease.dueDay}
                                  </div>
                                ) : (
                                  <div className="text-xs text-slate-500 mt-0.5">
                                    Ready for tenant invite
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
                                <button
                                  type="button"
                                  onClick={() => handleCopyInvite(unit.id)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 shrink-0 cursor-pointer"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" /> Copy Invite Link
                                    </>
                                  )}
                                </button>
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

          {/* Landlord: Add Property Form Only */}
          {isLandlord ? (
            <form
              onSubmit={handleCreateProperty}
              className="rounded-3xl bg-white border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <div className="flex items-center gap-2 font-bold text-[#0F2942]">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-600 text-white">
                  <Plus className="h-4 w-4" />
                </span>
                <span>Add Property</span>
              </div>
              <p className="text-xs text-slate-500">
                Create a property and unit to generate its tenant invitation link.
              </p>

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
                  onChange={(e) =>
                    setPropType(e.target.value as typeof propType)
                  }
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
                  placeholder="Unit (e.g. Flat 101)"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submittingProp}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                {submittingProp ? "Adding..." : "Add Property & Generate Link"}
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
