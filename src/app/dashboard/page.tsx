"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, getPrimarySharePercent, splitAmountByShare } from "@/lib/money";

export default function DashboardPage() {
  const { data, loading, error, refresh } = useDashboardData();
  const [tenantFilter, setTenantFilter] = useState("all");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading RentFlow...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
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

  // Calculate clear monthly totals: Total Billed this month vs Collected vs Not Yet Received
  const currentMonthCycles = billingCycles.filter((c) => c.period === currentPeriod);
  const currentMonthCycleIds = new Set(currentMonthCycles.map((c) => c.id));

  const billedThisMonthPaise = currentMonthCycles.reduce((sum, c) => sum + c.total, 0);
  const collectedThisMonthPaise = payments
    .filter((p) => currentMonthCycleIds.has(p.cycleId) && p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);
  const notYetReceivedPaise = Math.max(0, billedThisMonthPaise - collectedThisMonthPaise);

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
        <FadeIn>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-[#0F2942] tracking-tight">
                {isLandlord ? `This Month (${currentPeriod})` : "My Rent This Month"}
              </h1>
              <p className="text-sm text-slate-600">
                {isLandlord
                  ? `${leases.length} tenants · See how much is billed and how much is still pending`
                  : `Welcome, ${profile.name} — here is what you owe and what is paid`}
              </p>
            </div>
          </div>
        </FadeIn>

        {/* Simple 3-Number Monthly Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FadeIn delay={0.04}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Billed This Month
              </div>
              <div className="mt-2 text-3xl font-bold text-[#0F2942] tabular-nums">
                {formatINR(billedThisMonthPaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {hasCoTenants && latestCycle && !isLandlord
                  ? `Your ${primaryPct}% share: ${formatINR(splitAmountByShare(latestCycle.total, primaryPct))}`
                  : `Expected for ${currentPeriod}`}
              </div>
            </InteractiveCard>
          </FadeIn>

          <FadeIn delay={0.08}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isLandlord ? "Received So Far" : "Paid This Month"}
              </div>
              <div className="mt-2 text-3xl font-bold text-teal-600 tabular-nums">
                {formatINR(collectedThisMonthPaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Verified payments
              </div>
            </InteractiveCard>
          </FadeIn>

          <FadeIn delay={0.12}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isLandlord ? "Not Yet Received" : "Remaining to Pay"}
              </div>
              <div
                className={`mt-2 text-3xl font-bold tabular-nums ${
                  notYetReceivedPaise > 0 ? "text-amber-600" : "text-teal-600"
                }`}
              >
                {formatINR(notYetReceivedPaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {notYetReceivedPaise === 0 ? "All settled!" : "Still pending"}
              </div>
            </InteractiveCard>
          </FadeIn>
        </div>

        {/* LANDLORD: Simple Multi-Tenant List */}
        {isLandlord ? (
          <FadeIn delay={0.16}>
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>Tenants ({leases.length})</CardTitle>
                  <CardDescription>
                    See who has paid and who has not paid yet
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
                      label: "Not Paid",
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
                  <div className="mb-3 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                    {actionMsg}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                          className="p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-base font-bold text-[#0F2942]">
                                {tenant?.name ?? "Unassigned"}
                              </div>
                              <div className="text-xs text-slate-500">
                                {unit?.label ?? "Unit"} · {tenant?.phone ?? ""}
                              </div>
                            </div>
                            {cycle ? <StatusBadge status={cycle.status} /> : null}
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-200/70 p-2.5 text-xs">
                            <div>
                              <div className="text-slate-500">Billed</div>
                              <div className="font-bold text-slate-900 tabular-nums">
                                {formatINR(cycle?.total ?? lease.rentAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Received</div>
                              <div className="font-bold text-teal-600 tabular-nums">
                                {formatINR(verifiedPaid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Pending</div>
                              <div
                                className={`font-bold tabular-nums ${
                                  notPaidYet > 0 ? "text-amber-600" : "text-slate-400"
                                }`}
                              >
                                {formatINR(notPaidYet)}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500">
                              {cycle ? `Due ${cycle.dueDate}` : ""}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {pendingPayment ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickVerify(pendingPayment.id)}
                                  className="rounded-lg bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                                >
                                  Verify {formatINR(pendingPayment.amount)}
                                </button>
                              ) : notPaidYet > 0 && tenant ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickReminder(tenant.id, tenant.name)
                                  }
                                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                >
                                  Remind
                                </button>
                              ) : null}
                              <Link
                                href="/billing"
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
          /* TENANT: Simple Current Bill Breakdown */
          <FadeIn delay={0.16}>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Your Bill Breakdown ({latestCycle?.period})</CardTitle>
                  <CardDescription>Due {latestCycle?.dueDate}</CardDescription>
                </div>
                <Link
                  href="/payments"
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Record Payment <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-slate-100">
                  {latestCharges.map((chg) => (
                    <div key={chg.id} className="py-2.5 flex justify-between text-sm">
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
