import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Host_Grotesk, JetBrains_Mono } from "next/font/google";
import { NavBar, NavShell } from "@/components/NavBar";
import "./globals.css";

// The design system's pairing: Host Grotesk for everything, JetBrains Mono for meta (dates, counts, ids).
// next/font downloads them at build time and serves them from our own origin (no request to Google at runtime).
const host = Host_Grotesk({ variable: "--font-host", subsets: ["latin"], display: "swap" });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

export const metadata: Metadata = {
  title: "Team Finder: teammate finder for student hackathons",
  description: "Students list their skills and the hackathons they attend; team owners see who covers their open roles and chat with them live.",
};

export const viewport: Viewport = { themeColor: "#f7f7f5" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning (this element only): browser extensions such as LanguageTool add attributes to <html>.
    <html
      lang="en"
      data-radius="soft"
      className={`${host.variable} ${jetbrains.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        {/* The nav reads the session, so it streams in; the brand-only shell shows until then. */}
        <Suspense fallback={<NavShell />}>
          <NavBar />
        </Suspense>
        <main id="top" className="flex flex-1 flex-col">
          {children}
        </main>
      </body>
    </html>
  );
}
