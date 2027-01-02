"use client";

import React from "react";
import { Phone, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function CallTenantsPage() {
  const { data, loading, error } = useDashboardData();

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading contacts...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, profiles, summary } = data;
  const isLandlord = profile.role === "landlord";
  const contacts = isLandlord
    ? profiles.filter((p) => p.role === "tenant")
    : profiles.filter((p) => p.role === "landlord");

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-5 pb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2432]">
            {isLandlord ? "Call Tenants" : "Call Landlord"}
          </h1>
          <p className="text-xs text-slate-600">
            {isLandlord
              ? "Tap any tenant below to call their registered mobile number directly."
              : "Tap below to call your landlord directly."}
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200 shadow-xs divide-y divide-slate-100">
          {contacts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {isLandlord
                ? "No tenants added yet. Add tenants from Properties to see their numbers here."
                : "Landlord contact not linked yet."}
            </div>
          ) : (
            contacts.map((person) => (
              <div
                key={person.id}
                className="flex items-center justify-between px-4 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2432] text-white text-xs font-bold">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1B2432]">{person.name}</p>
                    <p className="text-xs text-slate-500 font-mono">
                      {person.phone || "No phone number"}
                    </p>
                  </div>
                </div>
                {person.phone ? (
                  <a
                    href={`tel:${person.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </a>
                ) : null}
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
