import type { Metadata } from "next";

// The page itself is a client component, which cannot export metadata.
export const metadata: Metadata = { title: "Optimized calendar" };

export default function ResultsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
