"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, MapPin, Sparkles, Wrench, HeartPulse, GraduationCap, PawPrint, Home, Car } from "lucide-react";
import { AIAnalysis, Provider, askKriploAI, createBooking, fetchProviders } from "@/lib/api";

const CATEGORIES = [
  { id: "repair", name: "Home Repair & Appliances", sub: "Plumber, Electrician, AC Tech", tier: "Tier 2", Icon: Wrench },
  { id: "care", name: "Care & Health at Home", sub: "Home Nurse, Caretaker, Physio", tier: "Tier 3", Icon: HeartPulse },
  { id: "education", name: "Education & Coaching", sub: "CBSE/JEE Tutors, Coding, Yoga", tier: "Tier 2", Icon: GraduationCap },
  { id: "pet", name: "Pet Care", sub: "Pet Walker, Groomer, Vet", tier: "Tier 2/3", Icon: PawPrint },
  { id: "household", name: "Household & Maintenance", sub: "Cook, Deep Cleaning, Pest", tier: "Tier 1/2", Icon: Home },
  { id: "grooming", name: "Grooming, Auto & Events", sub: "Salon, Driver, Car Wash", tier: "Tier 2", Icon: Car },
];

export default function CustomerHomePage() {
  const [query, setQuery] = useState("My AC is running but not cooling");
  const [city, setCity] = useState("Nashik");
  const [loadingAI, setLoadingAI] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [activeCat, setActiveCat] = useState("all");
  const [minTier, setMinTier] = useState(0);

  // Booking Modal State
  const [selectedProv, setSelectedProv] = useState<Provider | null>(null);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [bookingModel, setBookingModel] = useState("On-Demand");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetchProviders(activeCat, minTier)
      .then((d) => setProviders(d.providers))
      .catch(() => {});
  }, [activeCat, minTier]);

  async function runAI(qText: string) {
    setLoadingAI(true);
    try {
      const data = await askKriploAI(qText, city);
      setAnalysis(data.analysis);
      if (data.matched_providers.length > 0) {
        setProviders(data.matched_providers);
      }
    } catch {
      setToast("Could not reach FastAPI backend. Check NEXT_PUBLIC_API_URL.");
    } finally {
      setLoadingAI(false);
    }
  }

  async function handleBookSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProv || !custName.trim() || !custPhone.trim()) return;
    try {
      await createBooking({
        customer_name: custName,
        customer_phone: custPhone,
        provider_id: selectedProv.id,
        service_note: query || selectedProv.role,
        booking_model: bookingModel,
      });
      setToast(`Booking requested with ${selectedProv.name}! Check /provider to accept it.`);
      setSelectedProv(null);
      setCustName("");
      setCustPhone("");
    } catch {
      setToast("Booking failed. Ensure backend is running.");
    }
  }

  return (
    <main>
      {/* Hero */}
      <section className="bg-white pt-14 pb-16 sm:pt-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-tealbrand-soft border border-teal-200 text-xs font-semibold text-tealbrand-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-tealbrand" />
            Dual-Branch AI Service Assistant · Tier 1–3 Verified Pros
          </span>

          <h1 className="font-head text-3xl sm:text-5xl font-extrabold tracking-tight text-navy leading-tight">
            Describe what you need.<br className="hidden sm:inline" /> Kriplo guides the right next step.
          </h1>

          <p className="text-sm sm:text-base text-slate-500 max-w-xl mx-auto">
            From a leaking tap to a verified home nurse or tutor—ask in plain language. Get safe DIY steps for minor fixes or ranked local pros with AI fair-price checks.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAI(query);
            }}
            className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="flex items-center gap-2.5 flex-1 px-3 py-2">
              <Sparkles className="w-4 h-4 text-tealbrand shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-navy focus:outline-none"
                placeholder='e.g. "Water is leaking from my tap" or "Need a home nurse"'
              />
            </div>
            <div className="flex items-center gap-1.5 sm:border-l border-slate-200 px-3 py-1.5 text-xs">
              <MapPin className="w-3.5 h-3.5 text-tealbrand" />
              <select value={city} onChange={(e) => setCity(e.target.value)} className="bg-transparent font-medium text-navy focus:outline-none">
                <option>Nashik</option>
                <option>Pune</option>
                <option>Mumbai</option>
                <option>Bengaluru</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={loadingAI}
              className="bg-navy hover:bg-navy-hover text-white px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
            >
              <span>{loadingAI ? "Analyzing..." : "Ask Kriplo"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Try:</span>
            {[
              "Water is leaking from my bathroom tap",
              "My AC is running but not cooling",
              "Need a verified home nurse for daily wound dressing",
              "Electrical sparks from switchboard",
              "Solve 2x^2 + 5x + 3",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  runAI(sample);
                }}
                className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 hover:border-tealbrand text-navy transition"
              >
                {sample.length > 28 ? sample.slice(0, 28) + "…" : sample}
              </button>
            ))}
          </div>

          {/* Live AI Result */}
          {analysis && (
            <div className="max-w-4xl mx-auto text-left rounded-2xl border border-slate-200 bg-slate-50 p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-8 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-navy uppercase">{analysis.branch}</span>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${analysis.safety_alert ? "bg-red-100 text-red-700" : "bg-tealbrand-pill text-tealbrand-ink"}`}>
                    {analysis.severity}
                  </span>
                  {analysis.source && <span className="text-slate-400 font-mono text-[11px]">{analysis.source}</span>}
                </div>
                <h2 className="font-head font-bold text-base text-navy">{analysis.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600">{analysis.summary}</p>
                <ul className="space-y-1 text-xs sm:text-sm text-slate-700">
                  {analysis.steps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-tealbrand shrink-0 mt-0.5" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-tealbrand-ink">
                  {analysis.safety_alert ? "Emergency Protocol" : "AI Fair Market Band"}
                </div>
                <div className="font-head text-2xl font-extrabold text-navy">
                  {analysis.safety_alert
                    ? "Call 112 / 108"
                    : analysis.fair_price_max > 0
                    ? `₹${analysis.fair_price_min} – ₹${analysis.fair_price_max}`
                    : "₹0"}
                </div>
                <div className="text-xs text-slate-500">
                  {analysis.safety_alert ? "DIY strictly blocked" : `Estimated per ${analysis.price_unit}`}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Categories & Ranked Providers */}
      <section className="bg-slate-50 py-14 border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {CATEGORIES.map(({ id, name, sub, tier, Icon }) => {
              const active = activeCat === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveCat(active ? "all" : id)}
                  className={`text-left rounded-2xl p-5 border transition space-y-2.5 ${
                    active ? "bg-tealbrand-soft border-tealbrand ring-1 ring-tealbrand" : "bg-white border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-tealbrand-soft flex items-center justify-center">
                      <Icon className="w-5 h-5 text-tealbrand-ink" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 border border-slate-200 text-navy">{tier}</span>
                  </div>
                  <div className="font-semibold text-sm text-navy">{name}</div>
                  <div className="text-xs text-slate-500">{sub}</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-head text-xl font-bold text-navy">AI-Ranked Verified Professionals</h2>
              <select
                value={minTier}
                onChange={(e) => setMinTier(Number(e.target.value))}
                className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-navy"
              >
                <option value={0}>All Tiers</option>
                <option value={2}>Tier 2+ (Skill)</option>
                <option value={3}>Tier 3 Only (Care)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {providers.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-base text-navy">{p.name}</h3>
                          <span className="px-2 py-0.5 rounded-full bg-tealbrand-pill text-tealbrand-ink text-[11px] font-semibold">
                            {p.tier_label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{p.role} · {p.distance_km} km away</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-navy">★ {p.rating}</div>
                        <div className="text-[11px] text-slate-500">{p.completion_rate}% done</div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">
                      <span className="font-semibold text-tealbrand-ink">AI Match:</span> {p.ai_summary}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-slate-500">Fair Price Band</div>
                      <div className="font-head font-bold text-sm text-navy">₹{p.price_min} – ₹{p.price_max} / {p.price_unit}</div>
                    </div>
                    <button
                      onClick={() => setSelectedProv(p)}
                      className="bg-navy hover:bg-navy-hover text-white px-4 py-2 rounded-xl text-xs font-semibold transition"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Booking Modal */}
      {selectedProv && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleBookSubmit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase text-tealbrand-ink">Kriplo Booking</div>
              <h3 className="font-head text-lg font-bold text-navy">{selectedProv.name}</h3>
              <p className="text-xs text-slate-500">{selectedProv.role} · ₹{selectedProv.price_min}–₹{selectedProv.price_max}/{selectedProv.price_unit}</p>
            </div>
            <input
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2 text-xs">
              {["On-Demand", "Hourly", "Recurring"].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setBookingModel(m)}
                  className={`py-2 rounded-xl border ${bookingModel === m ? "border-tealbrand bg-tealbrand-soft font-semibold text-tealbrand-ink" : "border-slate-200"}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedProv(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-navy text-white text-xs font-semibold">
                Confirm Booking
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-navy text-white text-xs px-4 py-3 rounded-xl shadow-lg flex items-center gap-3">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-teal-300 font-bold">✕</button>
        </div>
      )}
    </main>
  );
}
