"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Building2,
  Calculator,
  CheckCircle2,
  CreditCard,
  FileText,
  PlusCircle,
  Receipt,
  Users,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FadeIn, InteractiveCard } from "@/components/ui/motion";
import { AnimatedTabs } from "@/components/ui/tabs";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR, getPrimarySharePercent, splitAmountByShare } from "@/lib/money";

export default function DashboardPage() {
  const { data, loading, error, refresh } = useDashboardData();
  const [activeTab, setActiveTab] = useState("breakdown");
  const [tenantFilter, setTenantFilter] = useState("all");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading RentFlow dashboard...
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
    requests,
    auditLogs,
    leases,
    units,
    properties,
    documents,
    payments,
    profiles,
  } = data;

  async function handleQuickVerify(paymentId: string) {
    const res = await fetch(`/api/payments/${paymentId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "verified" }),
    });
    if (res.ok) {
      setActionMsg("Payment verified!");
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
        message: `Hi ${tenantName}, friendly reminder that your monthly rent cycle is pending.`,
      }),
    });
    if (res.ok) {
      setActionMsg(`Reminder sent to ${tenantName}.`);
      await refresh();
    }
  }

  const isLandlord = profile.role === "landlord";
  const latestCycle = billingCycles[0];
  const latestCharges = latestCycle
    ? charges.filter((c) => c.cycleId === latestCycle.id && c.status === "active")
    : [];
  const activeLease = leases[0];
  const hasCoTenants = Boolean(activeLease?.coTenants && activeLease.coTenants.length > 0);
  const primaryPct = getPrimarySharePercent(activeLease?.coTenants);

  // 5-step monthly cycle progress
  const cycleHasExtraBills = latestCharges.some((c) => c.category !== "rent");
  const cycleHasPayment = latestCycle
    ? payments.some((p) => p.cycleId === latestCycle.id)
    : false;
  const cycleSettled = latestCycle?.status === "paid";

  const flowSteps = [
    { label: "Cycle Opened", done: Boolean(latestCycle) },
    { label: "Meter & Bills Added", done: cycleHasExtraBills },
    { label: "Statement Reviewed", done: Boolean(latestCycle) },
    { label: "Payment & Proof", done: cycleHasPayment },
    { label: "Verified & Settled", done: cycleSettled },
  ];

  // All functionalities visible in one interactive Feature Hub
  const featureActions = [
    {
      href: "/billing",
      title: isLandlord ? "Meter & Bills" : "Monthly Statement",
      desc: isLandlord ? "Calculate electricity + photo" : "View itemized breakdown",
      icon: isLandlord ? Calculator : Receipt,
      tone: "bg-blue-600 text-white",
    },
    {
      href: "/payments",
      title: isLandlord ? "Verify Payments" : "Record Payment",
      desc: "UPI, bank transfer & proof",
      icon: CreditCard,
      tone: "bg-teal-600 text-white",
    },
    {
      href: "/properties",
      title: isLandlord ? "Properties & Leases" : "Roommate Split",
      desc: hasCoTenants ? `${primaryPct}% split active` : "Merge & split rent/elec",
      icon: hasCoTenants ? Users : Building2,
      tone: "bg-[#0F2942] text-white",
    },
    {
      href: "/operations#requests",
      title: "Repair Requests",
      desc: `${summary.openRequestsCount} open ticket(s)`,
      icon: Wrench,
      tone: "bg-amber-500 text-slate-950",
    },
    {
      href: "/operations#documents",
      title: "Document Vault",
      desc: `${documents.length} shared/private file(s)`,
      icon: FileText,
      tone: "bg-slate-800 text-white",
    },
    {
      href: "/operations#notifications",
      title: "Alerts & Audit",
      desc: `${summary.unreadNotificationsCount} unread alert(s)`,
      icon: Bell,
      tone: "bg-slate-100 text-slate-900 border border-slate-200",
    },
  ];

  return (
    <AppShell
      profile={profile}
      unreadNotifications={summary.unreadNotificationsCount}
    >
      <div className="space-y-6">
        {/* Welcome Header */}
        <FadeIn>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#0F2942] tracking-tight">
                {isLandlord ? "Portfolio Control Center" : "My Rental Hub"}
              </h1>
              <p className="text-sm text-slate-600">
                {isLandlord
                  ? `Managing ${properties.length} property · ${units.length} units · ${leases.length} active lease`
                  : `Welcome back, ${profile.name} — all rent, meter & repair tools in one place`}
              </p>
            </div>
            {latestCycle ? (
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-3.5 py-2 text-xs shadow-xs">
                <span className="text-slate-500">Due:</span>
                <span className="font-bold text-slate-900">{latestCycle.dueDate}</span>
                <StatusBadge status={latestCycle.status} />
              </div>
            ) : null}
          </div>
        </FadeIn>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FadeIn delay={0.04}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pending Due This Month
              </div>
              <div className="mt-2 text-3xl font-bold text-amber-600 tabular-nums">
                {formatINR(summary.totalDuePaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {hasCoTenants && latestCycle
                  ? `Your ${primaryPct}% share: ${formatINR(splitAmountByShare(latestCycle.total, primaryPct))}`
                  : latestCycle
                  ? `Cycle ${latestCycle.period}`
                  : "No active cycle"}
              </div>
            </InteractiveCard>
          </FadeIn>

          <FadeIn delay={0.08}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Verified Paid (History)
              </div>
              <div className="mt-2 text-3xl font-bold text-teal-600 tabular-nums">
                {formatINR(summary.totalPaidPaise)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Timestamped &amp; receipt-backed
              </div>
            </InteractiveCard>
          </FadeIn>

          <FadeIn delay={0.12}>
            <InteractiveCard className="p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Overdue / Open Repairs
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <span
                  className={`text-3xl font-bold tabular-nums ${
                    summary.overduePaise > 0 ? "text-red-600" : "text-slate-900"
                  }`}
                >
                  {formatINR(summary.overduePaise)}
                </span>
                <span className="text-xs font-semibold text-slate-600">
                  · {summary.openRequestsCount} open repair(s)
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {units.length} total unit(s) tracked
              </div>
            </InteractiveCard>
          </FadeIn>
        </div>

        {/* Interactive Monthly Flow Progress */}
        <FadeIn delay={0.14}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Monthly RentFlow Cycle</CardTitle>
              <CardDescription>
                Live status of {latestCycle ? latestCycle.period : "current cycle"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {flowSteps.map((s, idx) => (
                  <div
                    key={s.label}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      s.done
                        ? "border-teal-200 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        s.done ? "text-teal-600" : "text-slate-300"
                      }`}
                    />
                    <span className="truncate">
                      {idx + 1}. {s.label}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </FadeIn>

        {/* All Tenants Status Board (Landlord Multi-Tenant View) */}
        {isLandlord ? (
          <FadeIn delay={0.16}>
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>All Tenants — Pending &amp; Paid Status</CardTitle>
                  <CardDescription>
                    Track every tenant in one view: see what is paid, pending, overdue, or awaiting verification
                  </CardDescription>
                </div>
                <AnimatedTabs
                  layoutId="tenant-filter-pill"
                  value={tenantFilter}
                  onChange={setTenantFilter}
                  items={[
                    { id: "all", label: "All", badge: leases.length },
                    {
                      id: "pending",
                      label: "Pending",
                      badge: billingCycles.filter((c) => c.status === "pending").length,
                    },
                    {
                      id: "overdue",
                      label: "Overdue",
                      badge: billingCycles.filter((c) => c.status === "overdue").length,
                    },
                    {
                      id: "paid",
                      label: "Paid",
                      badge: billingCycles.filter(
                        (c) => c.status === "paid" && c.period === "2027-01"
                      ).length,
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
                      const cycle = billingCycles.find((c) => c.leaseId === lease.id);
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
                      const pendingAmount = cycle
                        ? Math.max(0, cycle.total - verifiedPaid)
                        : 0;
                      return {
                        lease,
                        unit,
                        tenant,
                        cycle,
                        pendingPayment,
                        verifiedPaid,
                        pendingAmount,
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
                        pendingAmount,
                      }) => (
                        <InteractiveCard key={lease.id} className="p-4 flex flex-col justify-between gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-[#0F2942]">
                                {tenant?.name ?? "Unassigned Tenant"}
                              </div>
                              <div className="text-xs text-slate-500">
                                {unit?.label ?? "Unit"} · {tenant?.phone ?? "No phone"}
                              </div>
                            </div>
                            {cycle ? <StatusBadge status={cycle.status} /> : null}
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-200/70 p-2.5 text-xs">
                            <div>
                              <div className="text-slate-500">Total Bill</div>
                              <div className="font-bold text-slate-900 tabular-nums">
                                {formatINR(cycle?.total ?? lease.rentAmount)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Paid</div>
                              <div className="font-bold text-teal-600 tabular-nums">
                                {formatINR(verifiedPaid)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Pending</div>
                              <div
                                className={`font-bold tabular-nums ${
                                  pendingAmount > 0 ? "text-amber-600" : "text-slate-400"
                                }`}
                              >
                                {formatINR(pendingAmount)}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-[11px] text-slate-500">
                              {cycle ? `${cycle.period} · Due ${cycle.dueDate}` : "No cycle"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {pendingPayment ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickVerify(pendingPayment.id)}
                                  className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                                >
                                  Verify {formatINR(pendingPayment.amount)}
                                </button>
                              ) : pendingAmount > 0 && tenant ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickReminder(tenant.id, tenant.name)
                                  }
                                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                >
                                  Remind
                                </button>
                              ) : null}
                              <Link
                                href="/billing"
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Bills
                              </Link>
                              <Link
                                href="/payments"
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Ledger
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
        ) : null}

        {/* All Functionalities Visible: Interactive Action Hub */}
        <FadeIn delay={0.18}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                All Tools &amp; Features
              </h2>
              {isLandlord ? (
                <Link
                  href="/billing"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Quick Add Charge
                </Link>
              ) : null}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {featureActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} className="block">
                    <InteractiveCard className="p-4 h-full flex items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#0F2942] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {item.desc}
                        </div>
                      </div>
                    </InteractiveCard>
                  </Link>
                );
              })}
            </div>
          </div>
        </FadeIn>

        {/* Interactive Tabbed Detail: Statement Breakdown vs Activity vs Repairs */}
        <FadeIn delay={0.22}>
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Live Workspace View</CardTitle>
                <CardDescription>
                  Switch between itemized charges, activity log, and open repairs
                </CardDescription>
              </div>
              <AnimatedTabs
                value={activeTab}
                onChange={setActiveTab}
                items={[
                  { id: "breakdown", label: "Current Bill", badge: latestCharges.length },
                  { id: "activity", label: "Audit Trail", badge: auditLogs.length },
                  { id: "repairs", label: "Repairs", badge: requests.length },
                ]}
              />
            </CardHeader>

            <CardContent>
              {activeTab === "breakdown" ? (
                latestCharges.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {latestCharges.map((chg) => (
                      <div
                        key={chg.id}
                        className="py-3 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                              {chg.category}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {chg.description}
                            </span>
                          </div>
                          {chg.note ? (
                            <div className="text-xs text-slate-500 mt-0.5">{chg.note}</div>
                          ) : null}
                        </div>
                        <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                          {formatINR(chg.amount)}
                        </div>
                      </div>
                    ))}
                    <div className="pt-3 flex items-center justify-between font-bold text-base text-[#0F2942]">
                      <span>Total Due ({latestCycle?.period})</span>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums">
                          {formatINR(latestCycle?.total ?? 0)}
                        </span>
                        <Link
                          href="/billing"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 py-4">No charges recorded yet.</p>
                )
              ) : null}

              {activeTab === "activity" ? (
                <div className="space-y-2.5">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {log.action.replaceAll("_", " ")}
                        </div>
                        <div className="text-xs text-slate-500">
                          by {log.actorName} · {log.entityType}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0">
                        {new Date(log.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === "repairs" ? (
                <div className="space-y-2.5">
                  {requests.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">No repair requests.</p>
                  ) : (
                    requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {req.title}
                          </div>
                          <div className="text-xs text-slate-500">{req.category}</div>
                        </div>
                        <StatusBadge status={req.status} />
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </FadeIn>
      </div>
    </AppShell>
  );
}
