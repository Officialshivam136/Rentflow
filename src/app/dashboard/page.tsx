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
  LogOut,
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
      { label: "New Tenant", href: "/properties#add-tenant", icon: UserPlus },
      { label: "Payments", href: "/payments", icon: Wallet },
      { label: "Broadcast", href: "/operations", icon: Megaphone },
      { label: "New Property", href: "/properties", icon: Building2 },
      { label: "Send Reminder", href: "/billing#notify-rent", icon: Bell },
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
            <Link href="/profile" className="flex items-center gap-3">
              <div className="relative">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2432] text-sm font-bold text-white shadow-xs overflow-hidden">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(profile.name)
                  )}
                </div>
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
              </div>
              <div>
                <p className="text-base font-semibold text-[#1B2432]">
                  Good Morning {profile.name}
                </p>
                <p className="text-[11px] text-slate-500">Tap to edit profile</p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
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
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/logout", { method: "POST" });
                  window.location.href = "/landlord";
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 shadow-xs hover:bg-red-100 cursor-pointer"
                aria-label="Logout"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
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

  const myLease = leases[0];
  const myPendingCount = currentMonthCycles.filter((c) => c.status !== "paid").length;
  const myRecentPayments = [...payments].slice(0, 5);
  const landlordProfile = profiles.find((p) => p.role === "landlord");
  const landlordUpi = landlordProfile?.upiId || "landlord@okicici";
  const dueRupees = Math.round(summary.totalDuePaise / 100);
  const directUpiLink = `upi://pay?pa=${encodeURIComponent(landlordUpi)}&pn=${encodeURIComponent(
    landlordProfile?.name || "Landlord"
  )}&am=${dueRupees}&cu=INR&tn=${encodeURIComponent(`RentFlow ${currentPeriod}`)}`;
  const tenantQuickActions = [
    { label: "Pay Now", href: "/payments", icon: Wallet },
    { label: "Statement", href: "/billing", icon: Receipt },
    { label: "HRA Receipt", href: "/payments", icon: FilePlus2 },
    { label: "Notices", href: "/operations", icon: Megaphone },
    { label: "Profile", href: "/profile", icon: Building2 },
    { label: "Split Rent", href: "/payments#splitwise", icon: ArrowRight },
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
          <Link href="/profile" className="flex items-center gap-3">
            <div className="relative">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1B2432] text-sm font-bold text-white shadow-xs overflow-hidden">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(profile.name)
                )}
              </div>
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div>
              <p className="text-base font-semibold text-[#1B2432]">
                Good Morning {profile.name}
              </p>
              <p className="text-[11px] text-slate-500">Tap to edit profile</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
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
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                window.location.href = "/tenant";
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 shadow-xs hover:bg-red-100 cursor-pointer"
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dark Navy Rent Due Card + 2-Column Stats */}
        <div className="rounded-3xl bg-white p-3 shadow-xs border border-slate-100 space-y-3">
          <div className="rounded-2xl bg-[#1B2432] p-5 text-white relative overflow-hidden">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Current Rent Due</span>
              <span className="text-emerald-400 font-semibold">{currentPeriod}</span>
            </div>
            <div className="mt-3 text-3xl font-bold tracking-tight">
              {hideFigures ? "••••••••" : formatINR(summary.totalDuePaise)}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHideFigures((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1B2432] shadow-xs cursor-pointer hover:bg-slate-100"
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
              {summary.totalDuePaise > 0 ? (
                <a
                  href={directUpiLink}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-600"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Pay {formatINR(summary.totalDuePaise)} via UPI
                </a>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-100 bg-[#F9FAFB] p-3.5">
              <p className="text-xs text-slate-500">Monthly Rent</p>
              <p className="mt-1 text-lg font-bold text-[#1B2432]">
                {formatINR(currentMonthCycles[0]?.total ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-[#F9FAFB] p-3.5">
              <p className="text-xs text-slate-500">Due Status</p>
              <p
                className={`mt-1 text-lg font-bold ${
                  myPendingCount > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {myPendingCount > 0 ? `${myPendingCount} Pending` : "All Paid"}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions 3x2 Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1B2432]">Quick Actions</h2>
            <Link href="/payments" className="text-xs font-semibold text-amber-600">
              Pay Rent
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {tenantQuickActions.map((action) => {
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
            {myRecentPayments.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">
                No recent rent payments yet.
              </div>
            ) : (
              myRecentPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between px-4 py-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1B2432]">Rent Payment</p>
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
