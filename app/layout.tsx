import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { BASE } from "@/lib/theme";
import "./globals.css";

const title = "Lab";
const description = "Electronics projects as 3D models, with every part listed.";

export const metadata: Metadata = {
  metadataBase: new URL("https://lab.shxzd.dev"),
  title: { default: title, template: "%s, Lab" },
  description,
  openGraph: { type: "website", siteName: "Lab", title, description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: BASE,
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
