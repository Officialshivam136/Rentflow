"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";

type Mode = "loading" | "setup" | "verify" | "reset";

export default function TenantPinPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("loading");
  const [tenantName, setTenantName] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/pin?role=tenant")
      .then((res) => res.json())
      .then((data) => {
        setTenantName(data.userName ?? null);
        setMode(data.hasPin ? "verify" : "setup");
      })
      .catch(() => setMode("setup"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!/^\d{4}$/.test(pin)) {
      setError("Please enter a valid 4-digit PIN.");
      return;
    }

    if ((mode === "setup" || mode === "reset") && pin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "tenant",
          action: mode,
          pin,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Authentication failed.");
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] px-4 py-10">
      <div className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B2432] text-white shadow-xs">
            {mode === "verify" ? <Lock className="h-6 w-6" /> : <KeyRound className="h-6 w-6" />}
          </div>
          <h1 className="text-xl font-bold text-[#1B2432]">
            {mode === "setup"
              ? "Tenant Registration"
              : mode === "reset"
              ? "Reset Tenant PIN"
              : `Welcome Back${tenantName ? `, ${tenantName}` : ""}`}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === "setup"
              ? "Register with your mobile number and set a 4-digit PIN."
              : mode === "reset"
              ? "Verify your registered mobile number to set a new 4-digit PIN."
              : "Enter your 4-digit PIN to access your rental home."}
          </p>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 text-center">
            {error}
          </div>
        ) : null}
        {info ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 text-center">
            {info}
          </div>
        ) : null}

        {mode === "loading" ? (
          <div className="py-6 text-center text-xs text-slate-500">Loading...</div>
        ) : (
          <div className="space-y-4">
            {mode !== "reset" ? (
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("verify");
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                    mode === "verify"
                      ? "bg-[#1B2432] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#1B2432]"
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("setup");
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                    mode === "setup"
                      ? "bg-[#1B2432] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#1B2432]"
                  }`}
                >
                  Register
                </button>
              </div>
            ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "setup" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amit Sharma"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            ) : null}

            {mode === "setup" || mode === "reset" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center text-lg tracking-[0.5em] font-bold"
              />
            </div>

            {mode === "setup" || mode === "reset" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm 4-Digit PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  required
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center text-lg tracking-[0.5em] font-bold"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1B2432] px-5 py-3 text-sm font-semibold text-white hover:bg-[#273346] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? "Please wait..."
                : mode === "setup"
                ? "Register & Continue"
                : mode === "reset"
                ? "Reset PIN & Unlock"
                : "Unlock"}
            </button>

            {mode === "verify" ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setPin("");
                    setConfirmPin("");
                    setError(null);
                    setMode("reset");
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-[#1B2432] cursor-pointer"
                >
                  Forgot PIN?
                </button>
              </div>
            ) : mode === "reset" ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setPin("");
                    setConfirmPin("");
                    setError(null);
                    setMode("verify");
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-[#1B2432] cursor-pointer"
                >
                  Back to Unlock
                </button>
              </div>
            ) : null}
          </form>
          </div>
        )}
      </div>
    </div>
  );
}
