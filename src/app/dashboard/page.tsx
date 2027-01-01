"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  MessageCircle,
  Sparkles,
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
        {/* Hero Card */}
        <FadeIn>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2942] via-[#133556] to-[#0B1F33] p-6 text-white shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isLandlord ? `Rent Collection · ${currentPeriod}` : `Your Rent · ${currentPeriod}`}
                </span>
                <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                  {formatINR(pendingPaise)}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  {isLandlord
                    ? pendingPaise === 0
                      ? "All rent for this month has been collected!"
                      : `Pending out of ${formatINR(totalExpectedPaise)} expected this month`
                    : pendingPaise === 0
                    ? "You're all paid up for this month!"
                    : `Remaining out of ${formatINR(totalExpectedPaise)}`}
                </p>
              </div>
            </div>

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
            </div>
          </div>
        </FadeIn>

        {/* 4 Summary Cards: Total Expected, Collected, Pending, Overdue */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <FadeIn delay={0.03}>
            <InteractiveCard className="p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Total Expected
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#0F2942] tabular-nums">
                {formatINR(totalExpectedPaise)}
              </div>
            </InteractiveCard>
          </FadeIn>
          <FadeIn delay={0.06}>
            <InteractiveCard className="p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Collected
              </div>
              <div className="mt-1.5 text-2xl font-bold text-teal-600 tabular-nums">
                {formatINR(collectedPaise)}
              </div>
            </InteractiveCard>
          </FadeIn>
          <FadeIn delay={0.09}>
            <InteractiveCard className="p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Pending
              </div>
              <div className="mt-1.5 text-2xl font-bold text-amber-600 tabular-nums">
                {formatINR(pendingPaise)}
              </div>
            </InteractiveCard>
          </FadeIn>
          <FadeIn delay={0.12}>
            <InteractiveCard className="p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Overdue
              </div>
              <div
                className={`mt-1.5 text-2xl font-bold tabular-nums ${
                  overduePaise > 0 ? "text-red-600" : "text-slate-900"
                }`}
              >
                {formatINR(overduePaise)}
              </div>
            </InteractiveCard>
          </FadeIn>
        </div>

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
