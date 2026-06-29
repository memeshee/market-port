import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MarketPort",
  description: "Cross-border launch packs for ecommerce sellers.",
  applicationName: "MarketPort",
  icons: {
    icon: "/icon.svg"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
