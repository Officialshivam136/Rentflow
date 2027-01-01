"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, KeyRound, ShieldCheck, UserCheck } from "lucide-react";

export default function WelcomePage() {
  const router = useRouter();
  const [role, setRole] = useState<"landlord" | "tenant">("landlord");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [otp, setOtp] = useState("123456");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(selectedRole: "landlord" | "tenant", useDemoQuick = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: selectedRole,
          phone: useDemoQuick ? undefined : phone,
          otp: useDemoQuick ? "123456" : otp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to sign in");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Hero Header */}
      <header className="bg-[#0F2942] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 font-extrabold text-sm">
              RF
            </span>
            <span className="text-xl font-bold tracking-tight">RentFlow</span>
          </div>
          <span className="rounded-full bg-teal-500/20 border border-teal-400/30 px-3 py-1 text-xs font-semibold text-teal-200">
            Local Mock Mode Ready
          </span>
        </div>

        <div className="mx-auto max-w-5xl px-4 pb-12 pt-4 grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Monthly rent, electricity &amp; proof — in one clear ledger.
            </h1>
            <p className="mt-3 text-slate-300 text-base leading-relaxed">
              No more chasing WhatsApp messages or guessing meter calculations.
              Both landlord and tenant see the exact same breakdown, receipts, and repair history.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Transparent meter math: (current − previous) × rate + fixed</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>External UPI / bank transfer recording with receipt proof</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Role-protected document vault &amp; maintenance tracker</span>
              </li>
            </ul>
          </div>

          {/* Auth Card */}
          <div className="rounded-2xl bg-white p-6 text-slate-900 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#0F2942]">Sign in to RentFlow</h2>
              <ShieldCheck className="h-5 w-5 text-teal-600" />
            </div>

            {/* Role Selection */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setRole("landlord");
                  setPhone("+91 98765 43210");
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition cursor-pointer ${
                  role === "landlord"
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Building2 className="h-4 w-4" />
                Landlord
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole("tenant");
                  setPhone("+91 98111 22334");
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition cursor-pointer ${
                  role === "tenant"
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <UserCheck className="h-4 w-4" />
                Tenant
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(role, false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  placeholder="+91 98765 43210"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  OTP Code (Demo: <span className="font-mono text-blue-700">123456</span>)
                </label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm font-mono focus:border-blue-600 focus:outline-none"
                    placeholder="123456"
                  />
                </div>
              </div>

              {error ? (
                <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Signing in..." : `Continue as ${role === "landlord" ? "Landlord" : "Tenant"}`}
              </button>
            </form>

            <div className="mt-4 border-t border-slate-200 pt-4">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Instant Demo Accounts (Seeded Data):
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleLogin("landlord", true)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Demo Landlord (Arjun)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleLogin("tenant", true)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Demo Tenant (Priya)
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}
