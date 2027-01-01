"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CreditCard,
  FileText,
  PlusCircle,
  Receipt,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatINR } from "@/lib/money";

export default function DashboardPage() {
  const { data, loading, error } = useDashboardData();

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

  const { profile, summary, billingCycles, charges, requests, auditLogs, leases, units, properties } =
    data;
  const isLandlord = profile.role === "landlord";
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
        {/* Welcome Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942]">
              {isLandlord ? "Portfolio Overview" : "My Rental Home"}
            </h1>
            <p className="text-sm text-slate-600">
              {isLandlord
                ? `Managing ${properties.length} property & ${leases.length} active lease`
                : `Welcome back, ${profile.name} — here is your monthly rent ledger`}
            </p>
          </div>
          {latestCycle ? (
            <div className="flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs">
              <span className="text-slate-500">Next Due Date:</span>
              <span className="font-semibold text-slate-900">{latestCycle.dueDate}</span>
              <StatusBadge status={latestCycle.status} />
            </div>
          ) : null}
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pending Due This Month
            </div>
            <div className="mt-2 text-3xl font-bold text-amber-600 tabular-nums">
              {formatINR(summary.totalDuePaise)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {latestCycle ? `Cycle ${latestCycle.period}` : "No active cycle"}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Verified Paid (History)
            </div>
            <div className="mt-2 text-3xl font-bold text-teal-600 tabular-nums">
              {formatINR(summary.totalPaidPaise)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Timestamped &amp; receipt-backed
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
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
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {isLandlord ? (
            <Link
              href="/billing"
              className="flex items-center gap-2.5 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <PlusCircle className="h-4 w-4 shrink-0" />
              <span>Add Bill / Meter</span>
            </Link>
          ) : (
            <Link
              href="/billing"
              className="flex items-center gap-2.5 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Receipt className="h-4 w-4 shrink-0" />
              <span>View Statement</span>
            </Link>
          )}

          <Link
            href="/payments"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <CreditCard className="h-4 w-4 text-teal-600 shrink-0" />
            <span>{isLandlord ? "Verify Payments" : "Record Payment"}</span>
          </Link>

          <Link
            href="/operations#documents"
            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-blue-600 shrink-0" />
            <span>Document Vault</span>
          </Link>

          {isLandlord ? (
            <Link
              href="/properties"
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Building2 className="h-4 w-4 text-[#0F2942] shrink-0" />
              <span>Properties &amp; Leases</span>
            </Link>
          ) : (
            <Link
              href="/operations#requests"
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Wrench className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Raise Repair</span>
            </Link>
          )}
        </div>

        {/* Two-column detail: Current Statement Breakdown + Activity Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Transparent Current Bill Breakdown */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F2942]">
                  Current Cycle Breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  {latestCycle
                    ? `Period ${latestCycle.period} · Due ${latestCycle.dueDate}`
                    : "No active billing cycle"}
                </p>
              </div>
              <Link
                href="/billing"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                Full details <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {latestCharges.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {latestCharges.map((chg) => (
                  <div key={chg.id} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {chg.description}
                      </div>
                      {chg.note ? (
                        <div className="text-xs text-slate-500">{chg.note}</div>
                      ) : null}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatINR(chg.amount)}
                    </div>
                  </div>
                ))}
                <div className="pt-3 flex items-center justify-between font-bold text-base text-[#0F2942]">
                  <span>Total Due</span>
                  <span className="tabular-nums">
                    {formatINR(latestCycle?.total ?? 0)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No charges recorded yet.</p>
            )}
          </div>

          {/* Recent Activity & Maintenance */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0F2942]">
                Recent Activity &amp; Audit Trail
              </h2>
              <Link
                href="/operations"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {auditLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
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

            {requests.length > 0 ? (
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  Latest Repair Request
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                  <span className="text-sm font-medium text-slate-800">
                    {requests[0].title}
                  </span>
                  <StatusBadge status={requests[0].status} />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
