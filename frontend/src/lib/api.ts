export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Provider {
  id: number;
  name: string;
  category: string;
  role: string;
  city: string;
  rating: number;
  completion_rate: number;
  distance_km: number;
  experience_years: number;
  tier: number;
  tier_label: string;
  price_min: number;
  price_max: number;
  price_unit: string;
  verified_status: string;
  ai_summary: string;
  composite_score?: number;
}

export interface AIAnalysis {
  is_service_query: boolean;
  branch: string;
  category: string;
  severity: string;
  safety_alert: boolean;
  required_tier: number;
  title: string;
  summary: string;
  steps: string[];
  fair_price_min: number;
  fair_price_max: number;
  price_unit: string;
  source?: string;
}

export interface Booking {
  id: number;
  customer_name: string;
  customer_phone: string;
  provider_id: number;
  provider_name: string;
  service_note: string;
  booking_model: string;
  estimated_price: string;
  status: string;
  created_at: string;
}

export async function askKriploAI(query: string, city: string) {
  const res = await fetch(`${API_URL}/api/ai/assist`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, city }),
  });
  if (!res.ok) throw new Error("AI request failed");
  return res.json() as Promise<{ analysis: AIAnalysis; matched_providers: Provider[] }>;
}

export async function fetchProviders(category = "all", minTier = 0, includePending = false) {
  const params = new URLSearchParams({
    category,
    min_tier: String(minTier),
    include_pending: String(includePending),
  });
  const res = await fetch(`${API_URL}/api/providers?${params.toString()}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load providers");
  return res.json() as Promise<{ providers: Provider[] }>;
}

export async function createBooking(payload: {
  customer_name: string;
  customer_phone: string;
  provider_id: number;
  service_note: string;
  booking_model: string;
}) {
  const res = await fetch(`${API_URL}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Booking failed");
  return res.json() as Promise<{ booking: Booking }>;
}

export async function fetchBookings() {
  const res = await fetch(`${API_URL}/api/bookings`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load bookings");
  return res.json() as Promise<{ bookings: Booking[] }>;
}

export async function updateBookingStatus(id: number, status: "accepted" | "declined") {
  const res = await fetch(`${API_URL}/api/bookings/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update booking");
  return res.json();
}

export async function verifyProvider(id: number, verified_status: "approved" | "rejected") {
  const res = await fetch(`${API_URL}/api/admin/providers/${id}/verify`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ verified_status }),
  });
  if (!res.ok) throw new Error("Failed to verify provider");
  return res.json();
}
