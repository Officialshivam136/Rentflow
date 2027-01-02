"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Banknote,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FilePlus2,
  Megaphone,
  MessageCircle,
  Receipt,
  UserPlus,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR } from "@/lib/money";

function getInitials(name?: string): string {
  if (!name) return "TN";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function DashboardPage() {
  const { data, loading, error, refresh } = useDashboardData();
  const [tenantFilter, setTenantFilter] = useState("all");
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [renewLeaseId, setRenewLeaseId] = useState<string | null>(null);
  const [renewEndDate, setRenewEndDate] = useState("2028-01-01");
  const [increasePct, setIncreasePct] = useState(5);
  const [hideFigures, setHideFigures] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] text-sm text-slate-600">
        Loading Rentals...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] p-4">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error ?? "Unable to load dashboard."}
        </div>
      </div>
    );
  }

  const {
    profile,
    summary,
    billingCycles,
    charges,
    leases,
    units,
    payments,
    profiles,
  } = data;

  const isLandlord = profile.role === "landlord";
  const currentPeriod = billingCycles[0]?.period ?? "2027-01";
  const currentMonthCycles = billingCycles.filter((c) => c.period === currentPeriod);
  const currentMonthCycleIds = new Set(currentMonthCycles.map((c) => c.id));

  const totalExpectedPaise = currentMonthCycles.reduce((sum, c) => sum + c.total, 0);
  const collectedPaise = payments
    .filter((p) => currentMonthCycleIds.has(p.cycleId) && p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);
  const overduePaise = currentMonthCycles
    .filter((c) => c.status === "overdue")
    .reduce((sum, c) => sum + c.total, 0);
  const pendingPaise = Math.max(0, totalExpectedPaise - collectedPaise);

  const collectionPct =
    totalExpectedPaise > 0
      ? Math.min(100, Math.round((collectedPaise / totalExpectedPaise) * 100))
      : 0;

  if (isLandlord) {
    const tenantProfiles = profiles.filter((p) => p.role === "tenant");
    const pendingRentCount = currentMonthCycles.filter((c) => c.status !== "paid").length;
    const recentPayments = [...payments].slice(0, 5);

    const quickActions = [
      { label: "New Tenant", href: "/properties", icon: UserPlus },
      { label: "Payments", href: "/payments", icon: Wallet },
      { label: "Broadcast", href: "/operations", icon: Megaphone },
      { label: "New Property", href: "/properties", icon: Building2 },
      { label: "Add Bill", href: "/billing", icon: Receipt },
      { label: "Create Invoice", href: "/billing", icon: FilePlus2 },
    ];

    return (
      <AppShell
        profile={profile}
        unreadNotifications={summary.unreadNotificationsCount}
        hideTopBar
      >
        <div className="space-y-5 pb-6">
          {/* Top Greeting Header */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2432] text-sm font-bold text-white shadow-xs">
                  {getInitials(profile.name)}
                </div>
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
              </div>
              <div>
                <p className="text-base font-semibold text-[#1B2432]">
                  Good Morning {profile.name}
                </p>
              </div>
            </div>
            <Link
              href="/operations"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2432] text-white shadow-xs hover:bg-[#273346]"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {summary.unreadNotificationsCount > 0 ? (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500" />
              ) : null}
            </Link>
          </div>

          {/* Dark Navy Total Revenue Card + 2-Column Stats */}
          <div className="rounded-3xl bg-white p-3 shadow-xs border border-slate-100 space-y-3">
            <div className="rounded-2xl bg-[#1B2432] p-5 text-white relative overflow-hidden">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Total Revenue</span>
                <span className="text-emerald-400 font-semibold">
                  {collectionPct}% collected
                </span>
              </div>
              <div className="mt-3 text-3xl font-bold tracking-tight">
                {hideFigures ? "••••••••" : formatINR(collectedPaise)}
              </div>
              <button
                type="button"
                onClick={() => setHideFigures((prev) => !prev)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B2432] shadow-xs cursor-pointer hover:bg-slate-100"
              >
                {hideFigures ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Show figures
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide figures
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-100 bg-[#F9FAFB] p-3.5">
                <p className="text-xs text-slate-500">Occupants</p>
                <p className="mt-1 text-lg font-bold text-[#1B2432]">{leases.length}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-[#F9FAFB] p-3.5">
                <p className="text-xs text-slate-500">Pending Rent</p>
                <p className="mt-1 text-lg font-bold text-red-600">
                  {pendingRentCount} {pendingRentCount === 1 ? "Unit" : "Units"}
                </p>
              </div>
            </div>
          </div>

          {/* New Occupants Strip */}
          <Link
            href="/properties"
            className="flex items-center justify-between rounded-2xl bg-white px-4 py-3.5 shadow-xs border border-slate-100 hover:bg-slate-50 transition"
          >
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-[#1B2432]">New Occupants</span>
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            </div>
            <div className="flex items-center -space-x-2">
              {tenantProfiles.length > 0 ? (
                tenantProfiles.slice(0, 5).map((t) => (
                  <div
                    key={t.id}
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#1B2432] text-[10px] font-bold text-white"
                    title={t.name}
                  >
                    {getInitials(t.name)}
                  </div>
                ))
              ) : (
                <span className="text-xs text-slate-400">Add tenants</span>
              )}
            </div>
          </Link>

          {/* Quick Actions 3x2 Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1B2432]">Quick Actions</h2>
              <Link href="/properties" className="text-xs font-semibold text-amber-600">
                Edit
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="flex flex-col items-center justify-center gap-2.5 rounded-2xl bg-white p-4 shadow-xs border border-slate-100 hover:bg-slate-50 transition"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B2432] text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-medium text-[#1B2432] text-center">
                      {action.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Recent Activity */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#1B2432]">Recent Activity</h2>
            <div className="rounded-2xl bg-white border border-slate-100 shadow-xs divide-y divide-slate-100">
              {recentPayments.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  No recent rent payments yet.
                </div>
              ) : (
                recentPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between px-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1B2432]">
                        Rent Payment Received
                      </p>
                      <p className="text-xs text-slate-500">
                        {payment.method.toUpperCase()} · {payment.paidAt.slice(0, 10)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-600">
                      +{formatINR(payment.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  async function handleQuickVerify(paymentId: string) {
    const res = await fetch(`/api/payments/${paymentId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "verified" }),
    });
    if (res.ok) {
      setActionMsg("Payment verified & synced to Tenant App!");
      await refresh();
    }
  }

  async function handleMarkCashPaid(cycleId: string, amountPaise: number, tenantName: string) {
    const note = window.prompt(
      `Mark ${formatINR(amountPaise)} as Cash Paid for ${tenantName}? Optional note:`,
      "Paid in cash"
    );
    if (note === null) return;

    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cycleId,
        amount: amountPaise,
        method: "cash",
        note: note || "Paid in cash",
      }),
    });
    if (res.ok) {
      setActionMsg(`Marked ${tenantName} as Paid (Cash) — synced to Tenant App!`);
      await refresh();
    }
  }

  async function handleQuickReminder(tenantId: string, tenantName: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_reminder",
        tenantId,
        message: `Hi ${tenantName}, friendly reminder that your rent for ${currentPeriod} is pending.`,
      }),
    });
    if (res.ok) {
      setActionMsg(`In-app reminder sent to ${tenantName}.`);
      await refresh();
    }
  }

  function getWhatsAppUrl(phone: string, tenantName: string, amountPaise: number, dueDate: string) {
    const digits = phone.replace(/[^\d]/g, "");
    const text = encodeURIComponent(
      `Hi ${tenantName}, friendly reminder from Rentals: your rent of ${formatINR(
        amountPaise
      )} for ${currentPeriod} is due on ${dueDate}. Please pay and upload proof in the Rentals app.`
    );
    return `https://wa.me/${digits}?text=${text}`;
  }

  const latestCycle = billingCycles[0];
  const latestCharges = latestCycle
    ? charges.filter((c) => c.cycleId === latestCycle.id && c.status === "active")
    : [];

  return (
    <AppShell
      profile={profile}
      unreadNotifications={summary.unreadNotificationsCount}
    >
      <div className="space-y-6">
        {/* My 3D Home & Quick Actions (Landlord) */}
        {isLandlord ? (
          <FadeIn delay={0.02}>
            <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/landlord-logo.webp"
                  alt="My 3D Home"
                  className="h-16 w-16 rounded-2xl object-cover shadow-sm border border-slate-200/70 shrink-0"
                />
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {currentPeriod} · {data.properties[0]?.name ?? "My 3D Home"}
                  </div>
                  <h2 className="text-lg font-bold text-[#004349]">
                    {data.properties[0]?.name ?? "My Rental Home"}
                  </h2>
                  <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                    {leases.length} Active Tenant(s)
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 shrink-0">
                <Link
                  href="/properties"
                  className="rounded-full bg-[#004349] px-3.5 py-2 text-center text-xs font-semibold text-white hover:bg-[#0D5C63]"
                >
                  + Add Tenant
                </Link>
                <Link
                  href="/billing"
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Send Invoice
                </Link>
                <Link
                  href="/payments"
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Log Payment
                </Link>
                <Link
                  href="/operations"
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Broadcast
                </Link>
              </div>
            </div>
          </FadeIn>
        ) : (
          /* My Rental Home & Quick Actions (Tenant — AceRent Theme) */
          <FadeIn delay={0.02}>
            <div className="rounded-3xl bg-white border border-[#E6E8DE] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/tenant-icon-512.png"
                  alt="My Rental Home"
                  className="h-16 w-16 rounded-2xl object-cover shadow-sm border border-[#E6E8DE] shrink-0"
                />
                <div>
                  <div className="text-xs font-medium text-[#6B7062]">
                    {currentPeriod} · {data.properties[0]?.name ?? "My Rental Home"}
                  </div>
                  <h2 className="text-lg font-bold text-[#1F2418]">
                    {units[0]?.label ?? "My Unit"}
                  </h2>
                  <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#D8EFE0] border border-[#C6E5D1] px-2.5 py-0.5 text-[11px] font-semibold text-[#14532D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                    {leases[0] ? `Lease ends ${leases[0].endDate}` : "Active Tenant"}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 shrink-0">
                <Link
                  href="/payments"
                  className="rounded-full bg-[#65793E] px-3.5 py-2 text-center text-xs font-semibold text-white hover:bg-[#556832]"
                >
                  Pay Now
                </Link>
                <Link
                  href="/billing"
                  className="rounded-full border border-[#E6E8DE] bg-[#F7F7F2] px-3.5 py-2 text-center text-xs font-semibold text-[#1F2418] hover:bg-[#E8ECD9]"
                >
                  Upload Meter
                </Link>
                <Link
                  href="/payments"
                  className="rounded-full border border-[#E6E8DE] bg-[#F7F7F2] px-3.5 py-2 text-center text-xs font-semibold text-[#1F2418] hover:bg-[#E8ECD9]"
                >
                  HRA Receipt
                </Link>
                <Link
                  href="/operations"
                  className="rounded-full border border-[#E6E8DE] bg-[#F7F7F2] px-3.5 py-2 text-center text-xs font-semibold text-[#1F2418] hover:bg-[#E8ECD9]"
                >
                  Raise Repair
                </Link>
              </div>
            </div>
          </FadeIn>
        )}

        {/* AceRent-inspired 2x2 Pastel KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <FadeIn delay={0.03}>
            <div className="rounded-3xl bg-[#EFEFE6] border border-[#E3E4D7] p-4">
              <div className="text-xs font-medium text-[#6B7062]">Due</div>
              <div className="mt-1.5 text-2xl font-bold text-[#1F2418] tabular-nums">
                {formatINR(totalExpectedPaise)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7062]">
                {leases.length} tenant(s)
              </div>
            </div>
          </FadeIn>
          <FadeIn delay={0.06}>
            <div className="rounded-3xl bg-[#D8EFE0] border border-[#C6E5D1] p-4">
              <div className="text-xs font-medium text-[#14532D]">Collected</div>
              <div className="mt-1.5 text-2xl font-bold text-[#14532D] tabular-nums">
                {formatINR(collectedPaise)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#15803D]">
                {collectionPct}% of it
              </div>
            </div>
          </FadeIn>
          <FadeIn delay={0.09}>
            <div className="rounded-3xl bg-[#E8ECD9] border border-[#DCE2C8] p-4">
              <div className="text-xs font-medium text-[#4D5A31]">To collect</div>
              <div className="mt-1.5 text-2xl font-bold text-[#1F2418] tabular-nums">
                {formatINR(pendingPaise)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7062]">
                Pending
              </div>
            </div>
          </FadeIn>
          <FadeIn delay={0.12}>
            <div className="rounded-3xl bg-[#FADCDC] border border-[#F5C6C6] p-4">
              <div className="text-xs font-medium text-[#991B1B]">Late</div>
              <div className="mt-1.5 text-2xl font-bold text-[#991B1B] tabular-nums">
                {formatINR(overduePaise)}
              </div>
              <div className="mt-0.5 text-[11px] text-[#991B1B]">
                Overdue
              </div>
            </div>
          </FadeIn>
        </div>

        {/* AceRent: Leases Ending Soon + 12-Month Income Bar Chart (Landlord) */}
        {isLandlord ? (
          <FadeIn delay={0.16}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="rounded-3xl border-[#E6E8DE] bg-white shadow-xs">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base text-[#1F2418]">
                    Leases &amp; Renewals
                  </CardTitle>
                  <CardDescription>
                    Renew lease or apply a rent increase (3%, 5%, 8%, 10%)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {leases.length === 0 ? (
                    <p className="text-xs text-[#6B7062]">No active leases yet.</p>
                  ) : (
                    leases.slice(0, 3).map((l) => {
                      const t = profiles.find((p) => p.id === l.tenantId);
                      const u = units.find((x) => x.id === l.unitId);
                      return (
                        <div
                          key={l.id}
                          className="flex items-center justify-between rounded-2xl bg-[#F7F7F2] border border-[#E6E8DE] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#1F2418]">
                              {t?.name ?? "Tenant"} · {u?.label ?? "Unit"}
                            </div>
                            <div className="text-[#6B7062]">
                              Ends {l.endDate} · {formatINR(l.rentAmount)}/mo
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setRenewLeaseId(l.id);
                              setRenewEndDate(l.endDate);
                            }}
                            className="rounded-full bg-[#65793E] px-3 py-1 text-xs font-semibold text-white hover:bg-[#556832] cursor-pointer"
                          >
                            Renew
                          </button>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-[#E6E8DE] bg-white shadow-xs">
                <CardHeader className="pb-2 flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base text-[#1F2418]">
                      Last 12 Months
                    </CardTitle>
                    <CardDescription>
                      {formatINR(collectedPaise)} collected
                    </CardDescription>
                  </div>
                  <span className="text-[11px] font-semibold text-[#65793E]">
                    ● Income
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
                    {[35, 50, 42, 68, 60, 75, 55, 82, 70, 90, 64, Math.max(20, collectionPct)].map(
                      (h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t-full bg-[#65793E]/85 transition-all"
                          style={{ height: `${h}%` }}
                        />
                      )
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </FadeIn>
        ) : null}

        {/* Renew Lease & Rent Increase Modal */}
        {renewLeaseId ? (() => {
          const targetLease = leases.find((l) => l.id === renewLeaseId);
          if (!targetLease) return null;
          const newRentPaise = Math.round(
            targetLease.rentAmount * (1 + increasePct / 100)
          );
          const monthlyDiff = newRentPaise - targetLease.rentAmount;
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
              <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-[#E6E8DE] space-y-4">
                <h3 className="text-lg font-bold text-[#1F2418]">
                  Renew Lease &amp; Rent Increase
                </h3>
                <div>
                  <label className="text-xs font-semibold text-[#6B7062]">
                    New End Date
                  </label>
                  <input
                    type="date"
                    value={renewEndDate}
                    onChange={(e) => setRenewEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6E8DE] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#6B7062]">
                    Rent Increase (%)
                  </label>
                  <div className="mt-1 flex gap-2">
                    {[0, 3, 5, 8, 10].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setIncreasePct(pct)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                          increasePct === pct
                            ? "bg-[#65793E] text-white"
                            : "bg-[#F7F7F2] text-[#1F2418] border border-[#E6E8DE]"
                        }`}
                      >
                        {pct === 0 ? "Same" : `+${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F7F7F2] border border-[#E6E8DE] p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#6B7062]">Rent now</span>
                    <span className="font-semibold">
                      {formatINR(targetLease.rentAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7062]">New rent</span>
                    <span className="font-bold text-[#1F2418]">
                      {formatINR(newRentPaise)} (+{formatINR(monthlyDiff)}/mo)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B7062]">Over a year</span>
                    <span className="font-semibold text-[#15803D]">
                      +{formatINR(monthlyDiff * 12)}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRenewLeaseId(null)}
                    className="flex-1 rounded-full border border-[#E6E8DE] py-2 text-xs font-semibold text-[#1F2418] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch(`/api/leases/${targetLease.id}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          endDate: renewEndDate,
                          rentAmount: newRentPaise,
                        }),
                      });
                      if (res.ok) {
                        setRenewLeaseId(null);
                        setActionMsg("Lease renewed & new rent saved!");
                        await refresh();
                      }
                    }}
                    className="flex-1 rounded-full bg-[#65793E] py-2 text-xs font-semibold text-white hover:bg-[#556832] cursor-pointer"
                  >
                    Save &amp; Renew
                  </button>
                </div>
              </div>
            </div>
          );
        })() : null}

        {/* LANDLORD: Unit-wise Payment Status List */}
        {isLandlord ? (
          <FadeIn delay={0.14}>
            <Card className="rounded-3xl border-slate-200/80 shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">
                    Unit-Wise Payment Status ({leases.length})
                  </CardTitle>
                  <CardDescription>
                    Online &amp; cash payments sync immediately with the Tenant App
                  </CardDescription>
                </div>
                <AnimatedTabs
                  layoutId="tenant-filter-pill"
                  value={tenantFilter}
                  onChange={setTenantFilter}
                  items={[
                    { id: "all", label: "All", badge: leases.length },
                    {
                      id: "paid",
                      label: "Paid",
                      badge: currentMonthCycles.filter((c) => c.status === "paid").length,
                    },
                    {
                      id: "pending",
                      label: "Pending",
                      badge: currentMonthCycles.filter((c) => c.status === "pending").length,
                    },
                    {
                      id: "overdue",
                      label: "Overdue",
                      badge: currentMonthCycles.filter((c) => c.status === "overdue").length,
                    },
                  ]}
                />
              </CardHeader>
              <CardContent>
                {actionMsg ? (
                  <div className="mb-4 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800">
                    {actionMsg}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {leases
                    .map((lease) => {
                      const unit = units.find((u) => u.id === lease.unitId);
                      const tenant = profiles.find((p) => p.id === lease.tenantId);
                      const cycle =
                        billingCycles.find(
                          (c) => c.leaseId === lease.id && c.period === currentPeriod
                        ) ?? billingCycles.find((c) => c.leaseId === lease.id);
                      const pendingPayment = cycle
                        ? payments.find(
                            (p) => p.cycleId === cycle.id && p.status === "pending"
                          )
                        : undefined;
                      const verifiedPaid = cycle
                        ? payments
                            .filter(
                              (p) => p.cycleId === cycle.id && p.status === "verified"
                            )
                            .reduce((s, p) => s + p.amount, 0)
                        : 0;
                      const notPaidYet = cycle
                        ? Math.max(0, cycle.total - verifiedPaid)
                        : 0;
                      return {
                        lease,
                        unit,
                        tenant,
                        cycle,
                        pendingPayment,
                        verifiedPaid,
                        notPaidYet,
                      };
                    })
                    .filter((row) => {
                      if (tenantFilter === "all") return true;
                      return row.cycle?.status === tenantFilter;
                    })
                    .map(
                      ({
                        lease,
                        unit,
                        tenant,
                        cycle,
                        pendingPayment,
                        verifiedPaid,
                        notPaidYet,
                      }) => (
                        <InteractiveCard
                          key={lease.id}
                          className="rounded-2xl p-4 flex flex-col justify-between gap-3.5 border-slate-200/90"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                                  notPaidYet === 0
                                    ? "bg-teal-100 text-teal-800"
                                    : cycle?.status === "overdue"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-blue-100 text-[#0F2942]"
                                }`}
                              >
                                {getInitials(tenant?.name)}
                              </div>
                              <div>
                                <div className="text-base font-bold text-[#0F2942]">
                                  {tenant?.name ?? "Unassigned"}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {unit?.label ?? "Unit"}
                                  {unit?.floor ? ` · ${unit.floor}` : ""}
                                </div>
                              </div>
                            </div>
                            {cycle ? <StatusBadge status={cycle.status} /> : null}
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-xs">
                            <div>
                              <div className="text-slate-500">Expected</div>
                              <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                                {formatINR(cycle?.total ?? lease.rentAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Collected</div>
                              <div className="mt-0.5 font-bold text-teal-600 tabular-nums">
                                {formatINR(verifiedPaid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Pending</div>
                              <div
                                className={`mt-0.5 font-bold tabular-nums ${
                                  notPaidYet > 0 ? "text-amber-600" : "text-slate-400"
                                }`}
                              >
                                {formatINR(notPaidYet)}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              {notPaidYet === 0 ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                              ) : (
                                <Clock className="h-3.5 w-3.5 text-amber-500" />
                              )}
                              {cycle ? `Due ${cycle.dueDate}` : ""}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {pendingPayment ? (
                                <motion.button
                                  whileTap={{ scale: 0.94 }}
                                  type="button"
                                  onClick={() => handleQuickVerify(pendingPayment.id)}
                                  className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                                >
                                  Verify {formatINR(pendingPayment.amount)}
                                </motion.button>
                              ) : null}

                              {notPaidYet > 0 && cycle ? (
                                <>
                                  <motion.button
                                    whileTap={{ scale: 0.94 }}
                                    type="button"
                                    onClick={() =>
                                      handleMarkCashPaid(
                                        cycle.id,
                                        notPaidYet,
                                        tenant?.name ?? "Tenant"
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-xl bg-[#0F2942] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Banknote className="h-3.5 w-3.5" /> Cash Paid
                                  </motion.button>
                                  {tenant ? (
                                    <>
                                      <motion.button
                                        whileTap={{ scale: 0.94 }}
                                        type="button"
                                        onClick={() =>
                                          handleQuickReminder(tenant.id, tenant.name)
                                        }
                                        className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                      >
                                        Remind
                                      </motion.button>
                                      {tenant.phone ? (
                                        <a
                                          href={getWhatsAppUrl(
                                            tenant.phone,
                                            tenant.name,
                                            notPaidYet,
                                            cycle.dueDate
                                          )}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 rounded-xl border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                                          title="Send WhatsApp Reminder"
                                        >
                                          <MessageCircle className="h-3.5 w-3.5" /> WA
                                        </a>
                                      ) : null}
                                    </>
                                  ) : null}
                                </>
                              ) : null}
                            </div>
                          </div>
                        </InteractiveCard>
                      )
                    )}
                </div>
              </CardContent>
            </Card>
          </FadeIn>
        ) : (
          <FadeIn delay={0.14}>
            <div className="space-y-4">
              <Card className="rounded-3xl">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      Your Invoice ({latestCycle?.period})
                    </CardTitle>
                    <CardDescription>
                      Due {latestCycle?.dueDate} ·{" "}
                      {latestCycle?.status === "paid" ? "Paid ✓" : "Payment Pending"}
                    </CardDescription>
                  </div>
                  {pendingPaise > 0 ? (
                    <Link
                      href="/payments"
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs"
                    >
                      Pay Now <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <Link
                      href="/payments"
                      className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 shadow-xs"
                    >
                      Download HRA Receipt
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-slate-100">
                    {latestCharges.map((chg) => (
                      <div key={chg.id} className="py-3 flex justify-between gap-3 text-sm">
                        <div>
                          <div className="text-slate-800 font-medium">{chg.description}</div>
                          {chg.note ? (
                            <div className="text-xs text-slate-500">{chg.note}</div>
                          ) : null}
                        </div>
                        <span className="font-semibold tabular-nums shrink-0">
                          {formatINR(chg.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {data.announcements.length > 0 ? (
                <Card className="rounded-3xl border-amber-200 bg-amber-50/40">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm text-amber-900">
                      Latest Notice: {data.announcements[0].title}
                    </CardTitle>
                    <Link
                      href="/operations"
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      All Notices
                    </Link>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-slate-700">
                      {data.announcements[0].message}
                    </p>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </FadeIn>
        )}
      </div>
    </AppShell>
  );
}
