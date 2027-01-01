"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Building2,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react";

export function RoleAuthPortal({
  fixedRole,
}: {
  fixedRole: "landlord" | "tenant";
}) {
  const router = useRouter();
  const isLandlord = fixedRole === "landlord";

  const [name, setName] = useState("");
  const [email, setEmail] = useState(
    isLandlord ? "arjun.mehta@rentflow.demo" : "priya.sharma@rentflow.demo"
  );
  const [phone, setPhone] = useState(
    isLandlord ? "+91 98765 43210" : "+91 98111 22334"
  );
  const [otp, setOtp] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [step, setStep] = useState<"request" | "verify">("request");
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.authenticated && d.profile?.role === fixedRole) {
          router.replace("/dashboard");
          return;
        }
        const params = new URLSearchParams(window.location.search);
        const codeParam = params.get("code");
        if (codeParam) {
          setInviteCode(codeParam);
        }
      })
      .catch(() => {});
  }, [fixedRole, router]);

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
          role: fixedRole,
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
          role: fixedRole,
          email: email || undefined,
          phone: phone || undefined,
          name: name || undefined,
          inviteCode: inviteCode || undefined,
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

  async function handleQuickDemo() {
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: fixedRole, otp: "123456" }),
    });
    if (res.ok) {
      router.push("/dashboard");
      router.refresh();
    } else {
      setError("Quick sign-in failed");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="mx-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-xl border border-slate-200"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <img
              src={isLandlord ? "/landlord-icon-512.png" : "/tenant-icon-512.png"}
              alt={`Rentals ${isLandlord ? "Landlord" : "Tenant"} 3D Logo`}
              className="h-11 w-11 rounded-2xl object-cover shadow-sm"
            />
            <div>
              <h1 className="text-lg font-bold text-[#0F2942]">
                Rentals {isLandlord ? "Landlord" : "Tenant"}
              </h1>
              <p className="text-xs text-slate-500">
                {isLandlord
                  ? "Property, Billing & Verification App"
                  : "Rent Statements, Split & Repairs App"}
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
              isLandlord
                ? "bg-blue-50 text-blue-700"
                : "bg-teal-50 text-teal-700"
            }`}
          >
            {isLandlord ? (
              <Building2 className="h-3.5 w-3.5" />
            ) : (
              <UserCheck className="h-3.5 w-3.5" />
            )}
            {fixedRole}
          </span>
        </div>

        {step === "request" ? (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name (for new registration)
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
                  placeholder={isLandlord ? "Arjun Mehta" : "Priya Sharma"}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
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
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
                />
              </div>
            </div>

            {!isLandlord ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Landlord Invite Code (optional, e.g. RNT-4A2B)
                </label>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
                  placeholder="RNT-XXXX"
                />
              </div>
            ) : null}

            {error ? (
              <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white cursor-pointer ${
                isLandlord
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-teal-600 hover:bg-teal-700"
              }`}
            >
              {loading ? "Sending OTP..." : "Send Verification OTP"}
            </motion.button>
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
                OTP Code: <strong className="font-mono text-sm">{devOtpPreview}</strong>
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
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm font-mono tracking-widest"
                  placeholder="6-digit OTP"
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
                onClick={() => setStep("request")}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Back
              </button>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                {loading ? "Verifying..." : "Verify & Sign In"}
              </motion.button>
            </div>
          </form>
        )}

        <div className="mt-5 border-t border-slate-200 pt-4 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
            Protected {fixedRole} session
          </span>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={handleQuickDemo}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Quick Demo ({isLandlord ? "Arjun" : "Priya"})
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
