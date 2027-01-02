"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { KeyRound, Phone, ShieldCheck, User } from "lucide-react";

export default function LandlordPinPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"loading" | "setup" | "verify" | "reset">("loading");
  const [landlordName, setLandlordName] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/auth/pin").then((r) => r.json()),
    ])
      .then(([me, pinStatus]) => {
        if (me.authenticated && me.profile?.role === "landlord") {
          router.replace("/dashboard");
          return;
        }
        setLandlordName(pinStatus.landlordName ?? null);
        setMode(pinStatus.hasPin ? "verify" : "setup");
      })
      .catch(() => setMode("setup"));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if ((mode === "setup" || mode === "reset") && pin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          pin,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  if (mode === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] text-sm text-[#6B7062]">
        Loading RentFlow Landlord...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mx-auto w-full max-w-sm rounded-3xl bg-white p-6 shadow-lg border border-[#E6E8DE]"
      >
        <div className="flex items-center gap-3 mb-5">
          <img
            src="/landlord-logo.webp"
            alt="RentFlow Landlord"
            className="h-12 w-12 rounded-2xl object-cover shadow-xs"
          />
          <div>
            <h1 className="text-lg font-bold text-[#1F2418]">RentFlow Landlord</h1>
            <p className="text-xs text-[#6B7062]">
              {mode === "setup"
                ? "Set up your 4-digit Quick PIN"
                : mode === "reset"
                ? "Verify mobile & recreate PIN"
                : `Welcome back${landlordName ? `, ${landlordName}` : ""}`}
            </p>
          </div>
        </div>

        {mode !== "reset" ? (
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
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

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "setup" ? (
            <>
              <div className="relative">
                <User className="h-4 w-4 text-[#6B7062] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full rounded-xl border border-[#E6E8DE] pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <div className="relative">
                <Phone className="h-4 w-4 text-[#6B7062] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile Number (for PIN recovery)"
                  className="w-full rounded-xl border border-[#E6E8DE] pl-9 pr-3 py-2 text-sm"
                />
              </div>
            </>
          ) : null}

          {mode === "reset" ? (
            <div className="relative">
              <Phone className="h-4 w-4 text-[#6B7062] absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter registered mobile number"
                className="w-full rounded-xl border border-[#E6E8DE] pl-9 pr-3 py-2 text-sm"
              />
            </div>
          ) : null}

          <div className="relative">
            <KeyRound className="h-4 w-4 text-[#6B7062] absolute left-3 top-3" />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              pattern="\d{4}"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={mode === "verify" ? "Enter 4-digit PIN" : "Create 4-digit PIN"}
              className="w-full rounded-xl border border-[#E6E8DE] pl-9 pr-3 py-2 text-sm font-mono tracking-[0.4em] placeholder:font-sans placeholder:text-sm placeholder:tracking-normal"
            />
          </div>

          {mode === "setup" || mode === "reset" ? (
            <div className="relative">
              <KeyRound className="h-4 w-4 text-[#6B7062] absolute left-3 top-3" />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                required
                value={confirmPin}
                onChange={(e) =>
                  setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="Confirm 4-digit PIN"
                className="w-full rounded-xl border border-[#E6E8DE] pl-9 pr-3 py-2 text-sm font-mono tracking-[0.4em] placeholder:font-sans placeholder:text-sm placeholder:tracking-normal"
              />
            </div>
          ) : null}

          {error ? (
            <p className="rounded-xl bg-[#FADCDC] px-3 py-2 text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          ) : null}

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#1B2432] py-2.5 text-sm font-semibold text-white hover:bg-[#556832] cursor-pointer"
          >
            {loading
              ? "Please wait..."
              : mode === "setup"
              ? "Set PIN & Enter"
              : mode === "reset"
              ? "Reset PIN & Enter"
              : "Unlock"}
          </motion.button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-[#6B7062]">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
            4-Digit PIN Lock
          </span>
          {mode === "verify" ? (
            <button
              type="button"
              onClick={() => {
                setMode("reset");
                setPin("");
                setConfirmPin("");
                setError(null);
              }}
              className="font-semibold text-[#1B2432] hover:underline cursor-pointer"
            >
              Forgot PIN?
            </button>
          ) : mode === "reset" ? (
            <button
              type="button"
              onClick={() => {
                setMode("verify");
                setPin("");
                setError(null);
              }}
              className="font-semibold text-[#1B2432] hover:underline cursor-pointer"
            >
              Back to Unlock
            </button>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
