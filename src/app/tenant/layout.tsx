import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rentals Tenants — Rent & Utility App",
  manifest: "/manifest-tenant.webmanifest",
  icons: {
    icon: "/tenant-icon-192.png",
    apple: "/tenant-apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rentals Tenants",
  },
};

export default function TenantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
