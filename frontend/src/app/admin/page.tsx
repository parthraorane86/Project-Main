"use client";

import { useEffect, useState } from "react";
import { FileText, ExternalLink, X } from "lucide-react";
import {
  API_URL, Provider, Review, fetchAdminStats, fetchProviders,
  fetchReviews, moderateReview, verifyProvider
} from "@/lib/api";

export default function AdminDashboardPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [flagged, setFlagged] = useState<Review[]>([]);
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "approved">("all");
  const [docModalProv, setDocModalProv] = useState<Provider | null>(null);
  const [activeDocIdx, setActiveDocIdx] = useState(0);

  const [stats, setStats] = useState({
    total_providers: 0,
    pending_verifications: 0,
    total_bookings: 0,
    flagged_reviews: 0,
    ai_queries: 0,
  });

  const load = () => {
    fetchProviders("all", 0, true).then((d) => setProviders(d.providers)).catch(() => {});
    fetchReviews("flagged").then((d) => setFlagged(d.reviews)).catch(() => {});
    fetchAdminStats().then(setStats).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  async function handleVerify(id: number, status: "approved" | "rejected") {
    await verifyProvider(id, status);
    if (docModalProv?.id === id) setDocModalProv(null);
    load();
  }

  async function handleModerate(id: number, status: "published" | "removed") {
    await moderateReview(id, status);
    load();
  }

  const visibleProviders = providers.filter((p) =>
    filterStatus === "all" ? true : p.verified_status === filterStatus
  );

  const activeDoc = docModalProv?.documents?.[activeDocIdx];
  const docPreviewUrl = docModalProv
    ? `${API_URL}/api/documents/${docModalProv.id}/${activeDocIdx}`
    : "";
  const isPdf = activeDoc?.file_url?.toLowerCase().endsWith(".pdf");

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-64px)] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-tealbrand-ink">Admin Operations</div>
          <h1 className="font-head text-2xl font-bold text-navy mt-1">Document Verification &amp; AI Moderation</h1>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Approved Pros</div>
            <div className="font-head text-2xl font-bold text-navy mt-1">{stats.total_providers}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Pending Tier</div>
            <div className="font-head text-2xl font-bold text-amber-600 mt-1">{stats.pending_verifications}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Bookings</div>
            <div className="font-head text-2xl font-bold text-navy mt-1">{stats.total_bookings}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Spam Flags</div>
            <div className="font-head text-2xl font-bold text-red-600 mt-1">{stats.flagged_reviews}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">AI Queries</div>
            <div className="font-head text-2xl font-bold text-tealbrand-ink mt-1">{stats.ai_queries}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-head text-base font-bold text-navy">Tier 1–3 Provider Verification ({visibleProviders.length})</h2>
              <div className="flex gap-1 text-xs">
                {(["all", "pending", "approved"] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setFilterStatus(st)}
                    className={`px-2.5 py-1 rounded-lg font-semibold capitalize ${
                      filterStatus === st ? "bg-navy text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
              {visibleProviders.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-navy">
                      {p.name} <span className="text-tealbrand-ink">({p.tier_label})</span>
                    </div>
                    <div className="text-slate-500">{p.role} · {p.city} · ₹{p.price_min}–₹{p.price_max}/{p.price_unit}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => {
                        setDocModalProv(p);
                        setActiveDocIdx(0);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-tealbrand-soft border border-teal-200 text-tealbrand-ink font-semibold inline-flex items-center gap-1 hover:bg-tealbrand-pill"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View Docs ({p.documents?.length || 0})
                    </button>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-semibold uppercase text-[10px]">{p.verified_status}</span>
                    {p.verified_status !== "approved" && (
                      <button onClick={() => handleVerify(p.id, "approved")} className="px-2.5 py-1 rounded-lg bg-navy text-white font-semibold">Approve</button>
                    )}
                    {p.verified_status !== "rejected" && (
                      <button onClick={() => handleVerify(p.id, "rejected")} className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold">Reject</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 h-fit">
            <h2 className="font-head text-base font-bold text-navy">AI Fake Review Moderation ({flagged.length})</h2>
            {flagged.length === 0 ? (
              <p className="text-xs text-slate-500">No flagged spam reviews right now.</p>
            ) : (
              flagged.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl bg-red-50/70 border border-red-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-navy">{r.provider_name}</span>
                    <span className="font-mono font-bold text-red-700">Spam: {Math.round(r.spam_score * 100)}%</span>
                  </div>
                  <p className="text-slate-700">&ldquo;{r.comment}&rdquo;</p>
                  <div className="flex gap-2">
                    <button onClick={() => handleModerate(r.id, "removed")} className="px-3 py-1 rounded-lg bg-red-600 text-white font-semibold">Remove Spam</button>
                    <button onClick={() => handleModerate(r.id, "published")} className="px-3 py-1 rounded-lg border border-slate-200 bg-white font-semibold">Approve</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* DOCUMENT VIEWER MODAL */}
      {docModalProv && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-tealbrand-ink">Uploaded Verification Documents</div>
                <h3 className="font-head text-lg font-bold text-navy">{docModalProv.name} · {docModalProv.tier_label}</h3>
                <p className="text-xs text-slate-500">{docModalProv.role} · {docModalProv.city}</p>
              </div>
              <button onClick={() => setDocModalProv(null)} className="p-1 text-slate-500 hover:text-navy" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Tabs */}
            <div className="flex flex-wrap gap-2">
              {docModalProv.documents.map((d, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveDocIdx(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    activeDocIdx === idx
                      ? "bg-navy text-white border-navy"
                      : "bg-slate-50 text-navy border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {idx + 1}. {d.doc_type}
                </button>
              ))}
            </div>

            {/* Document Preview Canvas (Image / SVG / PDF) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col items-center justify-center min-h-[280px]">
              {isPdf ? (
                <iframe src={docPreviewUrl} title="PDF Preview" className="w-full h-[360px] rounded-lg border border-slate-200 bg-white" />
              ) : (
                <img
                  src={docPreviewUrl}
                  alt={activeDoc?.title || "Verification Document"}
                  className="max-h-[360px] w-auto rounded-lg shadow-sm border border-slate-200"
                />
              )}
              <a
                href={docPreviewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-tealbrand-ink hover:underline"
              >
                Open Full Document in New Tab <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <span className="text-xs text-slate-500">Current status: <strong className="uppercase text-navy">{docModalProv.verified_status}</strong></span>
              <div className="flex gap-2">
                <button onClick={() => handleVerify(docModalProv.id, "rejected")} className="px-4 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50">
                  Reject Provider
                </button>
                <button onClick={() => handleVerify(docModalProv.id, "approved")} className="px-5 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-navy-hover">
                  Approve Tier {docModalProv.tier}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
