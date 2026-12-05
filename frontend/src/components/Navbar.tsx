"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { checkHealth } from "@/lib/api";

export default function Navbar() {
  const pathname = usePathname();
  const [apiState, setApiState] = useState<"checking" | "online" | "offline">("checking");
  const [geminiReady, setGeminiReady] = useState(false);

  useEffect(() => {
    checkHealth()
      .then((d) => {
        setApiState("online");
        setGeminiReady(d.gemini_ready);
      })
      .catch(() => setApiState("offline"));
  }, []);

  const navLink = (href: string, label: string) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`px-3 py-1.5 rounded-lg font-medium transition ${
          active ? "bg-white text-navy shadow-sm font-semibold" : "text-slate-600 hover:text-navy"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-navy text-white flex items-center justify-center font-head font-extrabold text-sm">K</span>
          <span className="font-head font-extrabold text-lg tracking-tight text-navy">
            Kriplo<span className="text-tealbrand">.</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 text-xs sm:text-sm">
          {navLink("/", "Customer")}
          {navLink("/provider", "Provider")}
          {navLink("/admin", "Admin")}
        </nav>

        <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50">
          <span
            className={`w-2 h-2 rounded-full ${
              apiState === "online" ? "bg-emerald-500" : apiState === "offline" ? "bg-red-500" : "bg-amber-400"
            }`}
          />
          <span className="text-slate-600">
            {apiState === "online"
              ? geminiReady
                ? "API + Key Loaded"
                : "API Connected"
              : apiState === "offline"
              ? "Backend Offline"
              : "Connecting..."}
          </span>
        </div>
      </div>

      {apiState === "offline" && (
        <div className="bg-red-50 border-t border-red-200 text-red-800 text-xs text-center py-1.5 px-4">
          FastAPI backend is offline. Start <code className="font-mono">uvicorn main:app --reload --port 8000</code> inside <code className="font-mono">backend/</code>.
        </div>
      )}
    </header>
  );
}
