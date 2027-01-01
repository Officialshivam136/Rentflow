import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rentals Landlord — Property & Billing App",
  manifest: "/manifest-landlord.webmanifest",
  icons: {
    icon: "/landlord-logo.webp",
    apple: "/landlord-logo.webp",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Rentals Landlord",
  },
};

export default function LandlordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
