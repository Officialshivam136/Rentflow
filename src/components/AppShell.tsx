"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bell,
  Building2,
  CreditCard,
  FileText,
  Home,
  LogOut,
  Megaphone,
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
        { href: "/operations", label: "Announce", icon: Megaphone },
      ]
    : [
        { href: "/dashboard", label: "Home", icon: Home },
        { href: "/properties", label: "Lease & Split", icon: Building2 },
        { href: "/billing", label: "Statement", icon: FileText },
        { href: "/payments", label: "Payments", icon: CreditCard },
        { href: "/operations", label: "Maintenance", icon: Wrench },
      ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(isLandlord ? "/landlord" : "/tenant");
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
                src={isLandlord ? "/landlord-icon-512.png" : "/tenant-icon-512.png"}
                alt={`RentFlow ${isLandlord ? "Landlord" : "Tenant"} 3D Logo`}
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
                  className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active ? "text-white" : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-blue-600"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{item.label}</span>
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
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

      {/* Mobile Bottom Navigation (with iPhone safe-area bottom inset & Framer Motion) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden shadow-[0_-4px_20px_rgba(15,41,66,0.06)]"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-flow-col auto-cols-fr px-1 py-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="block"
              >
                <motion.div
                  whileTap={{ scale: 0.9 }}
                  animate={{ y: active ? -1 : 0 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                    active ? "text-blue-600" : "text-slate-500"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-blue-50/90 border border-blue-100"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-5 w-5" />
                  <span className="relative z-10 truncate max-w-[72px]">{item.label}</span>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
