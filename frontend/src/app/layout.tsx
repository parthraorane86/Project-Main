import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-jakarta" });

export const metadata: Metadata = {
  title: "Kriplo — AI-Powered Local Service Marketplace",
  description: "Describe what you need. Kriplo guides safe DIY fixes or matches verified Tier 1–3 local pros.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="font-sans antialiased bg-white text-slate-900">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-navy text-white flex items-center justify-center font-head font-extrabold text-sm">
                K
              </span>
              <span className="font-head font-extrabold text-lg tracking-tight text-navy">
                Kriplo<span className="text-tealbrand">.</span>
              </span>
            </Link>

            <nav className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs sm:text-sm">
              <Link href="/" className="px-3 py-1.5 rounded-lg font-medium text-navy hover:bg-white transition">
                Customer
              </Link>
              <Link href="/provider" className="px-3 py-1.5 rounded-lg font-medium text-slate-600 hover:text-navy hover:bg-white transition">
                Provider
              </Link>
              <Link href="/admin" className="px-3 py-1.5 rounded-lg font-medium text-slate-600 hover:text-navy hover:bg-white transition">
                Admin
              </Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
