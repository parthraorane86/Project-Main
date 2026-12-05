"use client";

import { useEffect, useState } from "react";
import { Booking, fetchBookings, updateBookingStatus } from "@/lib/api";

export default function ProviderDashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [online, setOnline] = useState(true);

  const load = () => {
    fetchBookings().then((d) => setBookings(d.bookings)).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  async function handleAction(id: number, status: "accepted" | "declined") {
    await updateBookingStatus(id, status);
    load();
  }

  return (
    <main className="bg-slate-50 min-h-[calc(100vh-64px)] py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-head text-xl font-bold text-navy">Provider Dashboard (/provider)</h1>
            <p className="text-xs text-slate-500">Live bookings saved from the Customer Portal in SQLite.</p>
          </div>
          <button
            onClick={() => setOnline(!online)}
            className={`px-4 py-2 rounded-full text-xs font-semibold text-white ${online ? "bg-tealbrand" : "bg-slate-500"}`}
          >
            {online ? "● Online & Accepting" : "Offline"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-head text-lg font-bold text-navy">Incoming Bookings ({bookings.length})</h2>
          {bookings.length === 0 ? (
            <p className="text-sm text-slate-500">No bookings yet. Book a provider on the Customer page to see it appear live here.</p>
          ) : (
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
                    {b.status === "pending" ? (
                      <>
                        <button onClick={() => handleAction(b.id, "accepted")} className="px-3 py-1.5 rounded-lg bg-navy text-white font-semibold">
                          Accept
                        </button>
                        <button onClick={() => handleAction(b.id, "declined")} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold">
                          Decline
                        </button>
                      </>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-tealbrand-pill text-tealbrand-ink font-semibold uppercase">{b.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
