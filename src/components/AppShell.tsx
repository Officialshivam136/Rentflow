"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bell,
  CreditCard,
  FileText,
  Home,
  LogOut,
  Megaphone,
  Phone,
  Receipt,
  User,
  Wrench,
} from "lucide-react";
import { Profile } from "@/lib/types";

interface AppShellProps {
  profile: Profile;
  unreadNotifications?: number;
  hideTopBar?: boolean;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  unreadNotifications = 0,
  hideTopBar = true,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isLandlord = profile.role === "landlord";

  const navItems = isLandlord
    ? [
        { href: "/dashboard", label: "Home", icon: Home },
        { href: "/billing", label: "Bills", icon: Receipt },
        { href: "/payments", label: "Payments", icon: CreditCard },
        { href: "/call", label: "Call", icon: Phone },
        { href: "/profile", label: "Profile", icon: User },
      ]
    : [
        { href: "/dashboard", label: "Home", icon: Home },
        { href: "/billing", label: "Bills", icon: FileText },
        { href: "/payments", label: "Pay", icon: CreditCard },
        { href: "/operations", label: "Issues", icon: Wrench },
        { href: "/call", label: "Call", icon: Phone },
      ];

  useEffect(() => {
    const verifySession = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          window.location.replace(isLandlord ? "/landlord" : "/tenant");
        }
      } catch {
        // ignore network errors
      }
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        verifySession();
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [isLandlord]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(isLandlord ? "/landlord" : "/tenant");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] pb-24 md:pb-0">
      {/* Minimal Top Bar */}
      {!hideTopBar && (
      <header className="sticky top-0 z-30 bg-[#F7F8FA]/90 backdrop-blur-md text-[#1B2432]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <img
              src={isLandlord ? "/landlord-logo.webp" : "/tenant-icon-512.png"}
              alt={`RentFlow ${isLandlord ? "Landlord" : "Tenants"} Logo`}
              className="h-9 w-9 rounded-xl object-cover shadow-xs"
            />
            <div className="flex flex-col leading-tight">
              <span className="text-[15px] font-bold tracking-tight text-[#1F2418]">
                RentFlow
              </span>
              <span className="text-[11px] font-medium text-[#6B7062]">
                {isLandlord ? "Landlord & tenants" : "My rental home"}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    active ? "text-white" : "text-[#6B7062] hover:bg-[#E8ECD9]/60"
                  }`}
                >
                  {active ? (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#65793E]"
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Top-Right Edge: Minimal Icon Buttons */}
          <div className="flex items-center gap-1.5">
            <Link
              href="/operations#notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#1F2418] hover:bg-[#E8ECD9]/60"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 ? (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[#F7F7F2]" />
              ) : null}
            </Link>
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#6B7062] hover:bg-[#E8ECD9]/60 cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </motion.button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

      {/* Floating Mobile Bottom Navigation Bar (Framer Motion) */}
      <div className="fixed bottom-3 left-3 right-3 z-30 pb-[env(safe-area-inset-bottom)] md:hidden pointer-events-none">
        <nav
          className="pointer-events-auto mx-auto max-w-md rounded-3xl border border-slate-200/80 bg-white/90 backdrop-blur-xl px-1.5 py-1.5 shadow-[0_12px_36px_rgba(15,41,66,0.16)]"
          aria-label="Mobile Navigation"
        >
          <div className="grid grid-flow-col auto-cols-fr gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className="block">
                  <motion.div
                    whileTap={{ scale: 0.88 }}
                    animate={{ y: active ? -2 : 0 }}
                    transition={{ type: "spring", stiffness: 460, damping: 26 }}
                    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition-colors ${
                      active ? "text-white" : "text-slate-500"
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="floating-footer-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 30 }}
                        className="absolute inset-0 rounded-2xl bg-[#1B2432] shadow-md"
                      />
                    ) : null}
                    <Icon className="relative z-10 h-5 w-5" />
                    <span className="relative z-10 truncate max-w-[72px]">
                      {item.label}
                    </span>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
