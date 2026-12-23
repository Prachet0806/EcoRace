import type { Metadata, Viewport } from "next";
import "./globals.css";
import { display, tel } from "@/lib/fonts";

export const metadata: Metadata = {
  title: { default: "EcoRace Planner: find the shortest race calendar", template: "%s · EcoRace Planner" },
  description: "Pick 20–24 circuits and get a race calendar with the shortest travel route.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${tel.variable}`}>
      <body>{children}</body>
    </html>
  );
}
