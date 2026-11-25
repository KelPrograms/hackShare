import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { NavBar, NavShell } from "@/components/NavBar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Team Finder",
  description: "Find hackathon teammates: profiles, teams, matching and real-time chat.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* The nav reads the session, so it streams in; the brand-only shell shows until then. */}
        <Suspense fallback={<NavShell />}>
          <NavBar />
        </Suspense>
        <main className="flex flex-1 flex-col px-4">{children}</main>
      </body>
    </html>
  );
}
