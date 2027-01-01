import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rentals Landlord — Property & Billing App",
  manifest: "/manifest-landlord.webmanifest",
  icons: {
    icon: "/landlord-icon-192.png",
    apple: "/landlord-apple-icon.png",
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
