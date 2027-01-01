import React from "react";

type BadgeTone = "paid" | "pending" | "overdue" | "info" | "neutral";

const TONE_MAP: Record<string, BadgeTone> = {
  paid: "paid",
  verified: "paid",
  active: "paid",
  resolved: "paid",
  closed: "neutral",
  pending: "pending",
  draft: "neutral",
  in_progress: "pending",
  pending_invite: "pending",
  vacant: "info",
  occupied: "paid",
  open: "info",
  overdue: "overdue",
  disputed: "overdue",
  rejected: "overdue",
  urgent: "overdue",
  high: "overdue",
  medium: "pending",
  low: "neutral",
};

const TONE_CLASSES: Record<BadgeTone, string> = {
  paid: "bg-teal-50 text-teal-700 border-teal-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  overdue: "bg-red-50 text-red-700 border-red-200",
  info: "bg-blue-50 text-blue-700 border-blue-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  const tone = TONE_MAP[status] ?? "neutral";
  const label = status.replaceAll("_", " ");
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}
