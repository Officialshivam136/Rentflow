"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, LogOut, Save, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function ProfilePage() {
  const router = useRouter();
  const { data, loading, error, refresh } = useDashboardData();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pan, setPan] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [paymentQrUrl, setPaymentQrUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmNewPin, setConfirmNewPin] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading profile...</div>;
  }
  if (error || !data) {
    return <div className="p-8 text-center text-sm text-red-600">{error ?? "Error"}</div>;
  }

  const { profile, summary } = data;
  const effectiveAvatar = avatarUrl || profile.avatarUrl;
  const effectiveQr = paymentQrUrl || profile.paymentQrUrl;

  async function handleUploadImage(
    e: React.ChangeEvent<HTMLInputElement>,
    type: "avatar" | "qr"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (type === "avatar") setUploadingAvatar(true);
    else setUploadingQr(true);
    setErrMsg(null);

    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    const json = await res.json().catch(() => ({}));

    if (type === "avatar") setUploadingAvatar(false);
    else setUploadingQr(false);

    if (!res.ok) {
      setErrMsg(json.error ?? "Upload failed");
      return;
    }

    if (type === "avatar") {
      setAvatarUrl(json.url);
      setFeedback("Profile photo uploaded. Click Save Profile to apply.");
    } else {
      setPaymentQrUrl(json.url);
      setFeedback("Bank QR uploaded. Click Save Profile to apply.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrMsg(null);
    setFeedback(null);

    const res = await fetch("/api/landlord/payment-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name || profile.name,
        phone: phone || profile.phone,
        pan: pan !== "" ? pan : profile.pan || "",
        avatarUrl: effectiveAvatar || "",
        bankAccountName: bankAccountName || profile.bankAccountName || "",
        upiId: upiId || profile.upiId || "",
        paymentQrUrl: effectiveQr || "",
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);

    if (!res.ok) {
      setErrMsg(json.error ?? "Failed to save profile");
      return;
    }

    setFeedback("Profile & landlord settings saved!");
    await refresh();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/landlord");
    router.refresh();
  }

  return (
    <AppShell profile={profile} unreadNotifications={summary.unreadNotificationsCount}>
      <div className="space-y-6 pb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#1B2432]">Landlord Profile</h1>
            <p className="text-xs text-slate-600">
              Manage your photo, contact details, PAN for HRA receipts, and Bank/UPI QR.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>

        {feedback ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback}
          </div>
        ) : null}
        {errMsg ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errMsg}
          </div>
        ) : null}

        <form onSubmit={handleSave} className="space-y-5">
          {/* Avatar Card */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs flex items-center gap-4">
            <div className="relative h-16 w-16 rounded-full bg-[#1B2432] text-white flex items-center justify-center text-lg font-bold overflow-hidden shrink-0">
              {effectiveAvatar ? (
                <img
                  src={effectiveAvatar}
                  alt={profile.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="space-y-1.5 flex-1">
              <p className="text-sm font-bold text-[#1B2432]">{profile.name}</p>
              <label className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2432] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer hover:bg-[#273346]">
                <Camera className="h-3.5 w-3.5" />
                {uploadingAvatar ? "Uploading..." : "Upload Photo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleUploadImage(e, "avatar")}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Personal & HRA Details */}
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#1B2432] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Personal &amp; HRA Receipt Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name || profile.name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Mobile
                </label>
                <input
                  type="tel"
                  value={phone || profile.phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  PAN Number (for Tenant HRA Receipts)
                </label>
                <input
                  type="text"
                  value={pan !== "" ? pan : profile.pan || ""}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono uppercase"
                />
              </div>
            </div>
          </div>

          {/* Bank / UPI QR (Landlord only) */}
          {profile.role === "landlord" ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-[#1B2432]">Bank Account &amp; UPI QR</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bank / Account Holder Name
                </label>
                <input
                  type="text"
                  value={bankAccountName || profile.bankAccountName || ""}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder={profile.name}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UPI ID
                </label>
                <input
                  type="text"
                  value={upiId || profile.upiId || ""}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="name@okicici"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Upload Bank / UPI QR Code
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleUploadImage(e, "qr")}
                  disabled={uploadingQr}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#1B2432] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
              </div>
            </div>
            {effectiveQr ? (
              <img
                src={effectiveQr}
                alt="Bank QR"
                className="h-28 w-28 rounded-xl border border-slate-200 object-contain p-1"
              />
            ) : null}
          </div>
          ) : null}

          <button
            type="submit"
            disabled={saving || uploadingAvatar || uploadingQr}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#1B2432] px-6 py-3 text-sm font-semibold text-white hover:bg-[#273346] disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {/* Security (4-Digit PIN) */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErrMsg(null);
            setFeedback(null);
            if (!/^\d{4}$/.test(newPin)) {
              setErrMsg("Please enter a valid 4-digit PIN.");
              return;
            }
            if (newPin !== confirmNewPin) {
              setErrMsg("New PIN and Confirm PIN do not match.");
              return;
            }
            setSavingPin(true);
            const res = await fetch("/api/auth/pin", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "reset",
                role: profile.role,
                phone: phone || profile.phone,
                pin: newPin,
              }),
            });
            const json = await res.json();
            setSavingPin(false);
            if (!res.ok) {
              setErrMsg(json.error ?? "Failed to update PIN.");
              return;
            }
            setNewPin("");
            setConfirmNewPin("");
            setFeedback("4-Digit PIN updated successfully.");
          }}
          className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <h2 className="text-sm font-bold text-[#1B2432] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Security (4-Digit PIN)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New 4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="Enter new 4-digit PIN"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tracking-[0.4em] placeholder:font-sans placeholder:text-sm placeholder:tracking-normal"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm 4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={confirmNewPin}
                onChange={(e) =>
                  setConfirmNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="Confirm new 4-digit PIN"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono tracking-[0.4em] placeholder:font-sans placeholder:text-sm placeholder:tracking-normal"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingPin}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1B2432] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#273346] disabled:opacity-50 cursor-pointer"
          >
            {savingPin ? "Updating..." : "Update 4-Digit PIN"}
          </button>
        </form>

        {/* Delete Profile (Landlord only) */}
        {profile.role === "landlord" ? (
          <div className="rounded-3xl bg-white border border-red-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-red-700">Delete Landlord Profile</h2>
              <p className="text-xs text-slate-600">
                Permanently remove your landlord profile and log out.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm("Are you sure you want to delete your landlord profile?")) {
                  return;
                }
                const res = await fetch("/api/auth/me", { method: "DELETE" });
                if (res.ok) {
                  router.push("/landlord");
                  router.refresh();
                } else {
                  setErrMsg("Failed to delete profile.");
                }
              }}
              className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
            >
              Delete Profile
            </button>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
