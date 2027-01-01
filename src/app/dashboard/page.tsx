"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, getPrimarySharePercent, splitAmountByShare } from "@/lib/money";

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] text-sm text-slate-600">
        Loading RentFlow...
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

  const billedThisMonthPaise = currentMonthCycles.reduce((sum, c) => sum + c.total, 0);
  const collectedThisMonthPaise = payments
    .filter((p) => currentMonthCycleIds.has(p.cycleId) && p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);
  const notYetReceivedPaise = Math.max(0, billedThisMonthPaise - collectedThisMonthPaise);
  const collectionPct =
    billedThisMonthPaise > 0
      ? Math.min(100, Math.round((collectedThisMonthPaise / billedThisMonthPaise) * 100))
      : 0;

  async function handleQuickVerify(paymentId: string) {
    const res = await fetch(`/api/payments/${paymentId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "verified" }),
    });
    if (res.ok) {
      setActionMsg("Payment marked as received!");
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
      setActionMsg(`Reminder sent to ${tenantName}.`);
      await refresh();
    }
  }

  // Tenant view helpers
  const latestCycle = billingCycles[0];
  const latestCharges = latestCycle
    ? charges.filter((c) => c.cycleId === latestCycle.id && c.status === "active")
    : [];
  const activeLease = leases[0];
  const hasCoTenants = Boolean(activeLease?.coTenants && activeLease.coTenants.length > 0);
  const primaryPct = getPrimarySharePercent(activeLease?.coTenants);

  return (
    <AppShell
      profile={profile}
      unreadNotifications={summary.unreadNotificationsCount}
    >
      <div className="space-y-6">
        {/* PropTech Hero Monthly Collection Card */}
        <FadeIn>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133556] to-[#0B1F33] p-6 text-white shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal-200 backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isLandlord ? `Monthly Summary · ${currentPeriod}` : `Your Rent · ${currentPeriod}`}
                </span>
                <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                  {formatINR(notYetReceivedPaise)}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {isLandlord
                    ? notYetReceivedPaise === 0
                      ? "All rent for this month has been received!"
                      : `Not yet received out of ${formatINR(billedThisMonthPaise)} billed`
                    : notYetReceivedPaise === 0
                    ? "You're all paid up for this month!"
                    : `Remaining to pay out of ${formatINR(billedThisMonthPaise)}`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 w-full sm:w-auto">
                <div className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <div className="text-[11px] font-medium text-slate-300">
                    {isLandlord ? "Total Billed" : "Total Bill"}
                  </div>
                  <div className="mt-0.5 text-lg font-bold tabular-nums">
                    {formatINR(billedThisMonthPaise)}
                  </div>
                </div>
                <div className="rounded-2xl bg-teal-500/20 border border-teal-400/25 px-4 py-3 backdrop-blur-sm">
                  <div className="text-[11px] font-medium text-teal-200">
                    {isLandlord ? "Received" : "Paid"}
                  </div>
                  <div className="mt-0.5 text-lg font-bold text-teal-300 tabular-nums">
                    {formatINR(collectedThisMonthPaise)}
                  </div>
                </div>
              </div>
            </div>

            {/* Animated Collection Progress Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                <span>Collection Progress</span>
                <span className="font-semibold text-white">{collectionPct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${collectionPct}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full rounded-full bg-gradient-to-r from-teal-400 to-blue-400"
                />
              </div>
              {hasCoTenants && latestCycle && !isLandlord ? (
                <p className="mt-2 text-xs text-teal-200">
                  Roommate Split Active: Your {primaryPct}% share is{" "}
                  <strong>{formatINR(splitAmountByShare(latestCycle.total, primaryPct))}</strong>
                </p>
              ) : null}
            </div>
          </div>
        </FadeIn>

        {/* LANDLORD: Multi-Tenant Cards */}
        {isLandlord ? (
          <FadeIn delay={0.1}>
            <Card className="rounded-3xl border-slate-200/80 shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">Tenants ({leases.length})</CardTitle>
                  <CardDescription>
                    Tap a tenant to check pending rent, verify proof, or send a reminder
                  </CardDescription>
                </div>
                <AnimatedTabs
                  layoutId="tenant-filter-pill"
                  value={tenantFilter}
                  onChange={setTenantFilter}
                  items={[
                    { id: "all", label: "All", badge: leases.length },
                    {
                      id: "not_paid",
                      label: "Pending",
                      badge: currentMonthCycles.filter((c) => c.status !== "paid").length,
                    },
                    {
                      id: "paid",
                      label: "Paid",
                      badge: currentMonthCycles.filter((c) => c.status === "paid").length,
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
                      if (tenantFilter === "paid") return row.notPaidYet === 0;
                      return row.notPaidYet > 0;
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
                                </div>
                              </div>
                            </div>
                            {cycle ? <StatusBadge status={cycle.status} /> : null}
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-xs">
                            <div>
                              <div className="text-slate-500">Billed</div>
                              <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                                {formatINR(cycle?.total ?? lease.rentAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Received</div>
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
                            <div className="flex items-center gap-1.5">
                              {pendingPayment ? (
                                <motion.button
                                  whileTap={{ scale: 0.94 }}
                                  type="button"
                                  onClick={() => handleQuickVerify(pendingPayment.id)}
                                  className="rounded-xl bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer shadow-xs"
                                >
                                  Verify {formatINR(pendingPayment.amount)}
                                </motion.button>
                              ) : notPaidYet > 0 && tenant ? (
                                <motion.button
                                  whileTap={{ scale: 0.94 }}
                                  type="button"
                                  onClick={() =>
                                    handleQuickReminder(tenant.id, tenant.name)
                                  }
                                  className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                >
                                  Remind
                                </motion.button>
                              ) : null}
                              <Link
                                href="/billing"
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Bills
                              </Link>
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
          /* TENANT: Clean Bill Breakdown Card */
          <FadeIn delay={0.1}>
            <Card className="rounded-3xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">
                    Your Bill Breakdown ({latestCycle?.period})
                  </CardTitle>
                  <CardDescription>Due {latestCycle?.dueDate}</CardDescription>
                </div>
                <Link
                  href="/payments"
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs"
                >
                  Record Payment <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-slate-100">
                  {latestCharges.map((chg) => (
                    <div key={chg.id} className="py-3 flex justify-between text-sm">
                      <span className="text-slate-800">{chg.description}</span>
                      <span className="font-semibold tabular-nums">
                        {formatINR(chg.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </FadeIn>
        )}
      </div>
    </AppShell>
  );
}
