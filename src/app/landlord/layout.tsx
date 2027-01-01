import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RentFlow Landlord — Property & Billing App",
  manifest: "/manifest-landlord.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RF Landlord",
  },
};

export default function LandlordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
