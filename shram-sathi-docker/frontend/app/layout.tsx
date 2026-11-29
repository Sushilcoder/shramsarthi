import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShramSathi | Your Work. Your Wages. Your Voice.",
  description: "A simple voice-first work and wage record for workers.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
