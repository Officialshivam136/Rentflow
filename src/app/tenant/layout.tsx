import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RentFlow Tenant — Rent & Utility App",
  manifest: "/manifest-tenant.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RF Tenant",
  },
};

export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
