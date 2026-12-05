"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight, Check, ExternalLink, MapPin, Search, ShieldAlert,
  Sparkles, Wrench, HeartPulse, GraduationCap, PawPrint, Home, Car, IndianRupee, X, Scale
} from "lucide-react";
import {
  AIAnalysis, Booking, Provider, QuoteResult, Review,
  askKriploAI, checkQuote, createBooking, fetchBookings,
  fetchProviders, fetchReviews, submitReview
} from "@/lib/api";

const CATEGORIES = [
  { id: "repair", name: "Home Repair & Appliances", sub: "Plumber, Electrician, AC Tech", tier: "Tier 2", Icon: Wrench },
  { id: "care", name: "Care & Health at Home", sub: "Home Nurse, Caretaker, Physio", tier: "Tier 3", Icon: HeartPulse },
  { id: "education", name: "Education & Coaching", sub: "CBSE/JEE Tutors, Coding, Yoga", tier: "Tier 2", Icon: GraduationCap },
  { id: "pet", name: "Pet Care", sub: "Pet Walker, Groomer, Vet", tier: "Tier 2/3", Icon: PawPrint },
  { id: "household", name: "Household & Maintenance", sub: "Cook, Deep Cleaning, Pest", tier: "Tier 1/2", Icon: Home },
  { id: "grooming", name: "Grooming, Auto & Events", sub: "Driver, Salon, Car Wash", tier: "Tier 2", Icon: Car },
];

export default function CustomerHomePage() {
  // Starts empty so placeholder disappears immediately on typing/click!
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Nashik");
  const [loadingAI, setLoadingAI] = useState(false);
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);

  const [providers, setProviders] = useState<Provider[]>([]);
  const [activeCat, setActiveCat] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [minTier, setMinTier] = useState(0);
  const [sortBy, setSortBy] = useState("score");
  const [searchText, setSearchText] = useState("");
  const [loadingProvs, setLoadingProvs] = useState(true);

  // Side-by-side Price Comparison
  const [compareIds, setCompareIds] = useState<number[]>([]);

  // Quote Checker
  const [quoteService, setQuoteService] = useState("pipe_leak");
  const [quoteAmount, setQuoteAmount] = useState("1500");
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);

  // Live Bookings & Reviews
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  // Modals
  const [selectedProv, setSelectedProv] = useState<Provider | null>(null);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [bookingModel, setBookingModel] = useState("On-Demand");

  const [reviewProv, setReviewProv] = useState<{ id: number; name: string } | null>(null);
  const [revName, setRevName] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const loadProviders = () => {
    setLoadingProvs(true);
    fetchProviders(activeCat, minTier, false, searchText, cityFilter, sortBy)
      .then((d) => setProviders(d.providers))
      .catch(() => showToast("Cannot reach backend API. Start uvicorn on port 8000."))
      .finally(() => setLoadingProvs(false));
  };

  const loadBookingsAndReviews = () => {
    fetchBookings().then((d) => setBookings(d.bookings)).catch(() => {});
    fetchReviews("published").then((d) => setReviews(d.reviews)).catch(() => {});
  };

  useEffect(() => {
    loadProviders();
  }, [activeCat, minTier, searchText, cityFilter, sortBy]);

  useEffect(() => {
    loadBookingsAndReviews();
  }, []);

  async function runAI(qText: string) {
    if (!qText.trim()) return;
    setLoadingAI(true);
    try {
      const data = await askKriploAI(qText, city);
      setAnalysis(data.analysis);
      if (data.matched_providers.length > 0) {
        setProviders(data.matched_providers);
      }
    } catch {
      showToast("AI request failed. Check that FastAPI backend is running.");
    } finally {
      setLoadingAI(false);
    }
  }

  function toggleCompare(id: number) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : [...prev.slice(1), id]
    );
  }

  const comparedProviders = providers.filter((p) => compareIds.includes(p.id));

  async function handleQuoteCheck(e: React.FormEvent) {
    e.preventDefault();
    const num = parseInt(quoteAmount, 10);
    if (!num || num <= 0) return;
    try {
      const res = await checkQuote(quoteService, num);
      setQuoteResult(res);
    } catch {
      showToast("Quote check failed.");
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
      showToast(`Booking created for ${selectedProv.name}! Open Provider tab to accept it.`);
      setSelectedProv(null);
      setCustName("");
      setCustPhone("");
      loadBookingsAndReviews();
    } catch {
      showToast("Booking failed.");
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewProv || !revName.trim() || !revComment.trim()) return;
    try {
      const res = await submitReview({
        provider_id: reviewProv.id,
        customer_name: revName,
        rating: revRating,
        comment: revComment,
      });
      showToast(
        res.review.status === "flagged"
          ? "Review flagged as potential spam and sent to Admin moderation!"
          : `Review published (Punctuality: ${res.review.punctuality_sentiment}, Quality: ${res.review.quality_sentiment}).`
      );
      setReviewProv(null);
      setRevName("");
      setRevComment("");
      loadBookingsAndReviews();
    } catch {
      showToast("Failed to post review.");
    }
  }

  return (
    <main>
      {/* HERO + AI ASSISTANT */}
      <section className="bg-white pt-12 pb-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-tealbrand-soft border border-teal-200 text-xs font-semibold text-tealbrand-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-tealbrand" />
            Dual-Branch AI Service Assistant · 31 Seeded Local Pros
          </span>

          <h1 className="font-head text-3xl sm:text-5xl font-extrabold tracking-tight text-navy leading-tight">
            Describe what you need.<br className="hidden sm:inline" /> Kriplo guides the right next step.
          </h1>

          <p className="text-sm sm:text-base text-slate-500 max-w-xl mx-auto">
            Ask in plain language for home repairs, verified home nurses, tutors, or pet care—compare local prices and book directly.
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
                className="w-full bg-transparent text-sm text-navy placeholder:text-slate-400 focus:outline-none"
                placeholder='My AC is running but not cooling'
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="text-slate-400 hover:text-navy" aria-label="Clear query">
                  <X className="w-4 h-4" />
                </button>
              )}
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
              <span>{loadingAI ? "Thinking..." : "Ask Kriplo"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="text-slate-500">Quick test:</span>
            {[
              { label: "Tap leaking (DIY)", text: "Water is leaking from my bathroom tap" },
              { label: "AC not cooling", text: "My AC is running but not cooling" },
              { label: "Home nurse (Tier 3)", text: "Need a verified home nurse for daily wound dressing" },
              { label: "Electrical sparks (Alert)", text: "Electrical sparks and burning smell from switchboard" },
              { label: "Solve 2x²+5x+3 (Block)", text: "Solve 2x^2 + 5x + 3" },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setQuery(item.text);
                  runAI(item.text);
                }}
                className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 hover:border-tealbrand text-navy transition"
              >
                {item.label}
              </button>
            ))}
          </div>

          {analysis && (
            <div className={`max-w-4xl mx-auto text-left rounded-2xl border p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center ${analysis.safety_alert ? "border-red-300 bg-red-50/70" : "border-slate-200 bg-slate-50"}`}>
              <div className="md:col-span-8 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-navy uppercase">{analysis.branch}</span>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${analysis.safety_alert ? "bg-red-600 text-white" : "bg-tealbrand-pill text-tealbrand-ink"}`}>
                    {analysis.severity}
                  </span>
                  {analysis.source && <span className="text-slate-500 font-mono text-[11px]">{analysis.source}</span>}
                </div>
                <h2 className="font-head font-bold text-base text-navy flex items-center gap-2">
                  {analysis.safety_alert && <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />}
                  {analysis.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">{analysis.summary}</p>
                <ul className="space-y-1 text-xs sm:text-sm text-slate-700">
                  {analysis.steps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-tealbrand shrink-0 mt-0.5" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
                {analysis.youtube_url && (
                  <a href={analysis.youtube_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealbrand-ink hover:underline pt-1">
                    Watch DIY YouTube Tutorials <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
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
                  {analysis.safety_alert ? "DIY strictly disabled" : `Estimated per ${analysis.price_unit}`}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* QUOTE CHECKER */}
      <section className="bg-slate-50 py-8 border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <form onSubmit={handleQuoteCheck} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-tealbrand-ink flex items-center gap-1">
                <IndianRupee className="w-3.5 h-3.5" /> AI Fair Price &amp; Overcharge Checker
              </div>
              <div className="text-sm font-bold text-navy">Got a quote from a local technician? Check if it is fair.</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={quoteService} onChange={(e) => setQuoteService(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-navy bg-slate-50">
                <option value="pipe_leak">Pipe Leakage Repair</option>
                <option value="ac_repair">AC Servicing / Repair</option>
                <option value="electrician">Electrician Visit</option>
                <option value="home_nurse">Home Nurse Visit</option>
                <option value="home_tutor">Home Tutor Session</option>
                <option value="pet_walk">Dog Walk / Grooming</option>
                <option value="deep_clean">Home Deep Cleaning</option>
              </select>
              <input type="number" value={quoteAmount} onChange={(e) => setQuoteAmount(e.target.value)} placeholder="Quote in ₹" className="w-28 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy" />
              <button type="submit" className="bg-navy hover:bg-navy-hover text-white px-4 py-2 rounded-xl text-xs font-semibold transition">Check Quote</button>
            </div>
          </form>

          {quoteResult && (
            <div className={`mt-3 rounded-xl border p-4 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 ${
              quoteResult.level === "overcharged"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : quoteResult.level === "caution"
                ? "bg-yellow-50 border-yellow-200 text-yellow-900"
                : "bg-tealbrand-soft border-teal-200 text-tealbrand-ink"
            }`}>
              <div><span className="font-bold">{quoteResult.verdict}:</span> {quoteResult.message}</div>
              <span className="font-mono font-semibold text-xs">Band: ₹{quoteResult.fair_min}–₹{quoteResult.fair_max}/{quoteResult.unit}</span>
            </div>
          )}
        </div>
      </section>

      {/* CATEGORIES + PRICE COMPARISON + RANKED PROVIDERS */}
      <section className="bg-white py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {CATEGORIES.map(({ id, name, sub, tier, Icon }) => {
              const active = activeCat === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveCat(active ? "all" : id)}
                  className={`text-left rounded-2xl p-5 border transition space-y-2 ${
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

          {/* LIVE PRICE COMPARISON DRAWER */}
          {comparedProviders.length > 0 && (
            <div className="rounded-2xl border-2 border-tealbrand bg-tealbrand-soft/40 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-head font-bold text-sm text-navy flex items-center gap-2">
                  <Scale className="w-4 h-4 text-tealbrand-ink" />
                  Side-by-Side Price Comparison ({comparedProviders.length}/3 Selected)
                </div>
                <button onClick={() => setCompareIds([])} className="text-xs font-semibold text-tealbrand-ink hover:underline">Clear Comparison</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left bg-white rounded-xl overflow-hidden border border-slate-200">
                  <thead className="bg-navy text-white">
                    <tr>
                      <th className="p-3">Provider</th>
                      <th className="p-3">Price Range</th>
                      <th className="p-3">Rating &amp; Done</th>
                      <th className="p-3">Distance</th>
                      <th className="p-3">Trust Tier</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparedProviders.map((p) => (
                      <tr key={p.id} className="border-t border-slate-200">
                        <td className="p-3 font-semibold text-navy">{p.name}<div className="font-normal text-slate-500">{p.role}</div></td>
                        <td className="p-3 font-bold text-tealbrand-ink">₹{p.price_min} – ₹{p.price_max} / {p.price_unit}</td>
                        <td className="p-3">★ {p.rating} ({p.completion_rate}%)</td>
                        <td className="p-3">{p.distance_km} km ({p.city})</td>
                        <td className="p-3">{p.tier_label}</td>
                        <td className="p-3">
                          <button onClick={() => setSelectedProv(p)} className="px-3 py-1 rounded-lg bg-navy text-white font-semibold">Book</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FILTER & SORT BAR */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-head text-xl font-bold text-navy">
                AI-Ranked Verified Professionals ({providers.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search pro or role..." className="bg-transparent text-xs focus:outline-none w-36" />
                </div>
                <select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-navy">
                  <option value="all">All Cities</option>
                  <option value="Nashik">Nashik</option>
                  <option value="Pune">Pune</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="Bengaluru">Bengaluru</option>
                </select>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-navy">
                  <option value="score">Sort: AI Best Match</option>
                  <option value="price_asc">Sort: Price Low → High</option>
                  <option value="price_desc">Sort: Price High → Low</option>
                  <option value="rating">Sort: Highest Rating</option>
                </select>
                <select value={minTier} onChange={(e) => setMinTier(Number(e.target.value))} className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-navy">
                  <option value={0}>All Tiers</option>
                  <option value={2}>Tier 2+ (Skill)</option>
                  <option value={3}>Tier 3 Only (Care)</option>
                </select>
                {(activeCat !== "all" || minTier > 0 || searchText || cityFilter !== "all") && (
                  <button
                    onClick={() => {
                      setActiveCat("all");
                      setMinTier(0);
                      setSearchText("");
                      setCityFilter("all");
                    }}
                    className="text-xs font-semibold text-tealbrand-ink hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {loadingProvs ? (
              <div className="text-sm text-slate-500 py-6">Loading verified providers...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {providers.map((p) => {
                  const isCompared = compareIds.includes(p.id);
                  return (
                    <div key={p.id} className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${isCompared ? "border-tealbrand ring-1 ring-tealbrand" : "border-slate-200"}`}>
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-base text-navy">{p.name}</h3>
                              <span className="px-2 py-0.5 rounded-full bg-tealbrand-pill text-tealbrand-ink text-[11px] font-semibold">{p.tier_label}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{p.role} · {p.city} ({p.distance_km} km · {p.experience_years} yrs exp)</p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-bold text-navy">★ {p.rating}</div>
                            <div className="text-[11px] text-slate-500">{p.completion_rate}% done</div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-200">
                          <span className="font-semibold text-tealbrand-ink">AI Match:</span> {p.ai_summary}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] text-slate-500">Price Range</div>
                          <div className="font-head font-bold text-sm text-navy">₹{p.price_min} – ₹{p.price_max} / {p.price_unit}</div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => toggleCompare(p.id)}
                            className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition ${
                              isCompared ? "bg-tealbrand text-white border-tealbrand" : "border-slate-200 text-navy hover:bg-slate-50"
                            }`}
                          >
                            {isCompared ? "Comparing ✓" : "Compare"}
                          </button>
                          <button onClick={() => setReviewProv({ id: p.id, name: p.name })} className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-navy hover:bg-slate-50">
                            Review
                          </button>
                          <button onClick={() => setSelectedProv(p)} className="bg-navy hover:bg-navy-hover text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition">
                            Book Now
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RECENT BOOKINGS & REVIEWS */}
      <section className="bg-slate-50 py-12 border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-head font-bold text-base text-navy">Recent Bookings ({bookings.length})</h3>
              <button onClick={loadBookingsAndReviews} className="text-xs font-semibold text-tealbrand-ink hover:underline">Refresh</button>
            </div>
            <div className="space-y-2.5">
              {bookings.slice(0, 6).map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-navy">{b.provider_name} · {b.booking_model}</div>
                    <div className="text-slate-500">{b.customer_name} · {b.estimated_price}</div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold uppercase ${
                    b.status === "accepted" || b.status === "completed"
                      ? "bg-tealbrand-pill text-tealbrand-ink"
                      : b.status === "declined"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-800"
                  }`}>
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-head font-bold text-base text-navy">Verified Reviews &amp; Aspect Sentiment ({reviews.length})</h3>
            <div className="space-y-2.5">
              {reviews.slice(0, 5).map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy">{r.provider_name} · ★ {r.rating}</span>
                    <span className="text-slate-400">by {r.customer_name}</span>
                  </div>
                  <p className="text-slate-600">{r.comment}</p>
                  <div className="flex gap-1.5 text-[11px]">
                    <span className={`px-2 py-0.5 rounded ${r.punctuality_sentiment === "Positive" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                      Punctuality: {r.punctuality_sentiment}
                    </span>
                    <span className={`px-2 py-0.5 rounded ${r.quality_sentiment === "Positive" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                      Quality: {r.quality_sentiment}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BOOKING MODAL */}
      {selectedProv && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleBookSubmit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase text-tealbrand-ink">Kriplo Booking</div>
              <h3 className="font-head text-lg font-bold text-navy">{selectedProv.name}</h3>
              <p className="text-xs text-slate-500">{selectedProv.role} · ₹{selectedProv.price_min}–₹{selectedProv.price_max}/{selectedProv.price_unit}</p>
            </div>
            <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Your Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input required value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone Number" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="grid grid-cols-3 gap-2 text-xs">
              {["On-Demand", "Hourly", "Recurring"].map((m) => (
                <button type="button" key={m} onClick={() => setBookingModel(m)} className={`py-2 rounded-xl border ${bookingModel === m ? "border-tealbrand bg-tealbrand-soft font-semibold text-tealbrand-ink" : "border-slate-200"}`}>
                  {m}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedProv(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-navy text-white text-xs font-semibold">Confirm Booking</button>
            </div>
          </form>
        </div>
      )}

      {/* REVIEW MODAL */}
      {reviewProv && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleReviewSubmit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase text-tealbrand-ink">AI Sentiment &amp; Spam Check</div>
              <h3 className="font-head text-lg font-bold text-navy">Review {reviewProv.name}</h3>
            </div>
            <input required value={revName} onChange={(e) => setRevName(e.target.value)} placeholder="Your Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <select value={revRating} onChange={(e) => setRevRating(Number(e.target.value))} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value={5}>5 Stars</option>
              <option value={4}>4 Stars</option>
              <option value={3}>3 Stars</option>
              <option value={2}>2 Stars</option>
              <option value={1}>1 Star</option>
            </select>
            <textarea required rows={3} value={revComment} onChange={(e) => setRevComment(e.target.value)} placeholder='Try: "Arrived late but fixed perfectly" or "BEST FREE DISCOUNT!!!"' className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewProv(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-navy text-white text-xs font-semibold">Post Review</button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-navy text-white text-xs px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 max-w-sm">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-teal-300 font-bold">✕</button>
        </div>
      )}
    </main>
  );
}
