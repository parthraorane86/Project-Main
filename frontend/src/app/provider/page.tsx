"use client";

import { useEffect, useState } from "react";
import {
  Booking, Provider, fetchBookings, fetchProviders,
  registerProvider, toggleProviderOnline, updateBookingStatus, uploadProviderDoc
} from "@/lib/api";

export default function ProviderDashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [myProvider, setMyProvider] = useState<Provider | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("repair");
  const [role, setRole] = useState("");
  const [city, setCity] = useState("Nashik");
  const [tier, setTier] = useState(2);
  const [priceMin, setPriceMin] = useState(400);
  const [priceMax, setPriceMax] = useState(700);
  const [docFile, setDocFile] = useState<File | null>(null);

  const load = () => {
    fetchBookings().then((d) => setBookings(d.bookings)).catch(() => {});
    fetchProviders("all", 0, true)
      .then((d) => {
        if (d.providers.length > 0) setMyProvider(d.providers[0]);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  async function handleStatus(id: number, status: "accepted" | "declined" | "completed") {
    await updateBookingStatus(id, status);
    setMsg(`Booking #${id} marked ${status}.`);
    load();
  }

  async function handleToggleOnline() {
    if (!myProvider) return;
    await toggleProviderOnline(myProvider.id, !myProvider.online);
    setMsg(`Availability updated to ${!myProvider.online ? "Online" : "Offline"}.`);
    load();
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;
    const res = await registerProvider({
      name,
      category,
      role,
      city,
      tier,
      price_min: priceMin,
      price_max: priceMax,
      price_unit: category === "care" ? "visit" : "job",
    });
    if (docFile && res.provider?.id) {
      await uploadProviderDoc(res.provider.id, docFile, docFile.name);
    }
    setMsg(`Registered "${name}" with verification documents! Go to Admin tab to inspect docs & approve.`);
    setName("");
    setRole("");
    setDocFile(null);
    load();
  }

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-64px)] py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        {msg && (
          <div className="rounded-xl bg-tealbrand-soft border border-teal-200 px-4 py-3 text-xs font-medium text-tealbrand-ink flex justify-between">
            <span>{msg}</span>
            <button onClick={() => setMsg(null)} className="font-bold">✕</button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-head text-xl font-bold text-navy">
              Provider Portal {myProvider ? `· ${myProvider.name}` : ""}
            </h1>
            <p className="text-xs text-slate-500">Manage live bookings, availability, and upload verification documents (Image/PDF).</p>
          </div>
          {myProvider && (
            <button
              onClick={handleToggleOnline}
              className={`px-4 py-2 rounded-full text-xs font-semibold text-white transition ${
                myProvider.online ? "bg-tealbrand" : "bg-slate-500"
              }`}
            >
              {myProvider.online ? "● Online & Accepting" : "Offline (Paused)"}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-head text-lg font-bold text-navy">Incoming Bookings ({bookings.length})</h2>
            <div className="space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm text-navy">
                      {b.provider_name} · <span className="font-normal text-slate-600">{b.customer_name} ({b.customer_phone})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {b.service_note} · {b.booking_model} · <span className="font-semibold text-tealbrand-ink">{b.estimated_price}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 text-xs">
                    {b.status === "pending" && (
                      <>
                        <button onClick={() => handleStatus(b.id, "accepted")} className="px-3 py-1.5 rounded-lg bg-navy text-white font-semibold">Accept</button>
                        <button onClick={() => handleStatus(b.id, "declined")} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold">Decline</button>
                      </>
                    )}
                    {b.status === "accepted" && (
                      <button onClick={() => handleStatus(b.id, "completed")} className="px-3 py-1.5 rounded-lg bg-tealbrand text-white font-semibold">Mark Completed</button>
                    )}
                    {(b.status === "completed" || b.status === "declined") && (
                      <span className="px-2.5 py-1 rounded-full bg-tealbrand-pill text-tealbrand-ink font-semibold uppercase">{b.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleRegister} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 h-fit">
            <h2 className="font-head text-base font-bold text-navy">Register New Provider</h2>
            <p className="text-xs text-slate-500">Upload an ID/Certificate (image or PDF) to inspect in Admin.</p>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Business / Full Name" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <input required value={role} onChange={(e) => setRole(e.target.value)} placeholder="Specialty (e.g. Carpenter)" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs">
                <option value="repair">Home Repair</option>
                <option value="care">Care &amp; Health</option>
                <option value="education">Education</option>
                <option value="pet">Pet Care</option>
                <option value="household">Household</option>
                <option value="grooming">Grooming &amp; Auto</option>
              </select>
              <select value={tier} onChange={(e) => setTier(Number(e.target.value))} className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs">
                <option value={1}>Tier 1 (Basic)</option>
                <option value={2}>Tier 2 (Skill)</option>
                <option value={3}>Tier 3 (Care)</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
              <input type="number" value={priceMin} onChange={(e) => setPriceMin(Number(e.target.value))} placeholder="Min ₹" className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
              <input type="number" value={priceMax} onChange={(e) => setPriceMax(Number(e.target.value))} placeholder="Max ₹" className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs" />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-navy">Upload ID / Certificate (Optional)</label>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="w-full text-[11px] text-slate-600"
              />
            </div>
            <button type="submit" className="w-full bg-navy hover:bg-navy-hover text-white py-2.5 rounded-xl text-xs font-semibold transition">
              Submit for Verification
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
