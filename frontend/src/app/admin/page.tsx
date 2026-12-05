"use client";

import { useEffect, useState } from "react";
import { Provider, fetchProviders, verifyProvider } from "@/lib/api";

export default function AdminDashboardPage() {
  const [providers, setProviders] = useState<Provider[]>([]);

  const load = () => {
    fetchProviders("all", 0, true).then((d) => setProviders(d.providers)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  async function handleVerify(id: number, status: "approved" | "rejected") {
    await verifyProvider(id, status);
    load();
  }

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-64px)] py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-tealbrand-ink">Admin Operations</div>
          <h1 className="font-head text-2xl font-bold text-navy mt-1">Tier 1–3 Provider Verification Queue</h1>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          {providers.map((p) => (
            <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-navy">
                  {p.name} <span className="text-xs text-tealbrand-ink">({p.tier_label})</span>
                </div>
                <div className="text-xs text-slate-500">{p.role} · {p.city}</div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-semibold uppercase">{p.verified_status}</span>
                {p.verified_status !== "approved" && (
                  <button onClick={() => handleVerify(p.id, "approved")} className="px-3 py-1.5 rounded-lg bg-navy text-white font-semibold">
                    Approve
                  </button>
                )}
                {p.verified_status !== "rejected" && (
                  <button onClick={() => handleVerify(p.id, "rejected")} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold">
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
