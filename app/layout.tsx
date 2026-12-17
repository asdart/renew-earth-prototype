import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter, as packages/ui uses. (The design-system bundle.css loaded it with a
// Google Fonts @import, which Next doesn't allow mid-file, so it lives here.)
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Renew",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
