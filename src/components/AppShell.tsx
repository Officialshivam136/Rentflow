"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CreditCard,
  FileText,
  Home,
  LogOut,
  Receipt,
  Wrench,
} from "lucide-react";
import { Profile } from "@/lib/types";

interface AppShellProps {
  profile: Profile;
  unreadNotifications?: number;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  unreadNotifications = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isLandlord = profile.role === "landlord";

  const navItems = isLandlord
    ? [
        { href: "/dashboard", label: "Home", icon: Home },
        { href: "/properties", label: "Properties", icon: Building2 },
        { href: "/billing", label: "Bills", icon: Receipt },
        { href: "/payments", label: "Payments", icon: CreditCard },
        { href: "/operations", label: "Ops & Docs", icon: Wrench },
      ]
    : [
        { href: "/dashboard", label: "Home", icon: Home },
        { href: "/properties", label: "Lease & Split", icon: Building2 },
        { href: "/billing", label: "Statement", icon: FileText },
        { href: "/payments", label: "Payments", icon: CreditCard },
        { href: "/operations", label: "Ops & Docs", icon: Wrench },
      ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20 md:pb-0">
      {/* Top Navy Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0F2942] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2 font-bold tracking-tight text-lg">
              <img
                src="/logo-3d.png"
                alt="RentFlow 3D Logo"
                className="h-8 w-8 rounded-lg object-cover"
              />
              <span>RentFlow</span>
            </Link>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium capitalize text-teal-200">
              {profile.role}
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/operations#notifications"
              className="relative rounded-lg p-2 text-slate-200 hover:bg-white/10"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 ? (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
                  {unreadNotifications}
                </span>
              ) : null}
            </Link>
            <div className="hidden sm:block text-right leading-tight">
              <div className="text-xs font-semibold text-white">{profile.name}</div>
              <div className="text-[11px] text-slate-300">{profile.phone}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 cursor-pointer"
              title="Switch role or sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Switch / Exit</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

      {/* Mobile Bottom Navigation (with iPhone safe-area bottom inset) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-flow-col auto-cols-fr">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium ${
                  active ? "text-blue-600" : "text-slate-600"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[72px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
