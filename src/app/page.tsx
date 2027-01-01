"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";

export default function WelcomePage() {
  const router = useRouter();
  const [role, setRole] = useState<"landlord" | "tenant">("landlord");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("arjun.mehta@rentflow.demo");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"request" | "verify">("request");
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          email: email || undefined,
          phone: phone || undefined,
          name: name || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send OTP");
        setLoading(false);
        return;
      }
      setDevOtpPreview(data.devOtpPreview ?? null);
      setStatusMsg(data.message ?? "Verification code sent!");
      setStep("verify");
    } catch {
      setError("Network error while sending OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          email: email || undefined,
          phone: phone || undefined,
          name: name || undefined,
          otp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid OTP");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while verifying OTP");
      setLoading(false);
    }
  }

  async function handleDemoLogin(selectedRole: "landlord" | "tenant") {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selectedRole, otp: "123456" }),
      });
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setError("Demo login failed");
        setLoading(false);
      }
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-[#0F2942] text-white">
        <div className="mx-auto max-w-5xl px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-3d.png"
              alt="RentFlow 3D Logo"
              className="h-9 w-9 rounded-xl object-cover shadow-sm"
            />
            <span className="text-xl font-bold tracking-tight">RentFlow</span>
          </div>
          <span className="rounded-full bg-teal-500/20 border border-teal-400/30 px-3 py-1 text-xs font-semibold text-teal-200">
            OTP &amp; Email Verification
          </span>
        </div>

        <div className="mx-auto max-w-5xl px-4 pb-12 pt-4 grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Monthly rent, electricity &amp; proof — in one clear ledger.
            </h1>
            <p className="mt-3 text-slate-300 text-base leading-relaxed">
              No more chasing WhatsApp messages or guessing meter calculations.
              Both landlord and tenant see the exact same breakdown, meter photos,
              receipts, and repair history.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Verified Landlord &amp; Tenant accounts via Email / Phone OTP</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
                <span>Electricity meter math + meter photo proof upload</span>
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
              <h2 className="text-lg font-bold text-[#0F2942]">
                {step === "request" ? "Sign in or Register" : "Verify OTP Code"}
              </h2>
              <ShieldCheck className="h-5 w-5 text-teal-600" />
            </div>

            {/* Role Selection */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setRole("landlord");
                  setEmail("arjun.mehta@rentflow.demo");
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
                  setEmail("priya.sharma@rentflow.demo");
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

            {step === "request" ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name (optional for existing users)
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      placeholder="Your name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address (for OTP / verification)
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                      placeholder="+91 98765 43210"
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
                  {loading ? "Sending OTP..." : "Send Verification OTP"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                {statusMsg ? (
                  <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-xs text-teal-800">
                    {statusMsg}
                  </div>
                ) : null}

                {devOtpPreview ? (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                    Local Mode OTP Preview:{" "}
                    <strong className="font-mono text-sm">{devOtpPreview}</strong>
                  </div>
                ) : null}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enter 6-Digit OTP
                  </label>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm font-mono tracking-widest focus:border-blue-600 focus:outline-none"
                      placeholder="6-digit code"
                    />
                  </div>
                </div>

                {error ? (
                  <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("request");
                      setError(null);
                    }}
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? "Verifying..." : "Verify & Sign In"}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-4 border-t border-slate-200 pt-4 space-y-2.5">
              <p className="text-xs font-medium text-slate-500">
                Dedicated Installable Apps (Landlord vs Tenant):
              </p>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="/landlord"
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-center text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  Open Landlord App
                </a>
                <a
                  href="/tenant"
                  className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-center text-xs font-semibold text-teal-700 hover:bg-teal-100"
                >
                  Open Tenant App
                </a>
              </div>
              <p className="text-xs font-medium text-slate-500 pt-1">
                Instant Demo Accounts (Seeded Data):
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin("landlord")}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Demo Landlord (Arjun)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin("tenant")}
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
