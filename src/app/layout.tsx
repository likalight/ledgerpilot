import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LedgerPilot — AI-native finance back office",
  description:
    "Upload your finance documents, approve what matters, and ask LedgerPilot what needs attention.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
