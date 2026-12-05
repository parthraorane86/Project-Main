import json
import os
import re
from typing import Any, Dict

import httpx

OFF_TOPIC_PATTERNS = [
    r"\bsolve\b.*[xXyY0-9=+\-^]",
    r"\b(quadratic|integral|derivative|poem|essay|joke|cricket score|weather|capital of)\b",
]

EMERGENCY_KEYWORDS = [
    "spark", "sparks", "burning smell", "fire", "short circuit", "shock",
    "gas leak", "lpg smell", "chest pain", "severe bleeding", "unconscious", "breathing trouble"
]

SYSTEM_PROMPT = """You are Kriplo, an AI-Powered Local Service Marketplace Assistant in India.
Classify the user's request and return ONLY valid JSON (no markdown fences) with this exact schema:
{
  "is_service_query": true,
  "branch": "repair" | "care_personal" | "off_topic",
  "category": "repair" | "care" | "education" | "pet" | "household" | "grooming" | "none",
  "severity": "Minor" | "Moderate" | "Major" | "Emergency" | "Standard",
  "safety_alert": false,
  "required_tier": 1 | 2 | 3,
  "title": "Short helpful headline",
  "summary": "1-2 sentence explanation",
  "steps": ["Actionable step 1", "Actionable step 2", "Actionable step 3"],
  "fair_price_min": 400,
  "fair_price_max": 800,
  "price_unit": "job" | "visit" | "session" | "walk"
}
Rules:
1. If the user asks a non-service question (math homework, jokes, trivia), set is_service_query=false and branch="off_topic".
2. For electrical sparks, gas leaks, flooding, or acute medical symptoms (chest pain, severe bleeding), set severity="Emergency", safety_alert=true, and provide immediate safety instructions (never DIY).
3. For minor safe home repairs (dripping tap, loose handle, bulb not working), set severity="Minor" and provide safe DIY steps.
4. For home nurses, elderly caretakers, babysitters, or physiotherapists, set branch="care_personal", category="care", required_tier=3.
5. Keep prices realistic in INR (₹) for Indian cities.
"""


def _local_gatekeeper(query: str) -> Dict[str, Any] | None:
    q = query.strip().lower()
    for pat in OFF_TOPIC_PATTERNS:
        if re.search(pat, q):
            return {
                "is_service_query": False,
                "branch": "off_topic",
                "category": "none",
                "severity": "Standard",
                "safety_alert": False,
                "required_tier": 0,
                "title": "Off-Topic Query Blocked Locally",
                "summary": "Kriplo focuses strictly on local home repairs, care, tutoring, and pet services. Rejected by the local gatekeeper at ₹0 LLM cost.",
                "steps": [
                    "Describe a home repair issue (e.g., 'Water is leaking from my bathroom tap').",
                    "Or request a local pro (e.g., 'Need a verified home nurse for daily wound dressing').",
                ],
                "fair_price_min": 0,
                "fair_price_max": 0,
                "price_unit": "none",
                "source": "local_gatekeeper",
            }

    if any(kw in q for kw in EMERGENCY_KEYWORDS):
        return {
            "is_service_query": True,
            "branch": "repair" if any(w in q for w in ["spark", "fire", "gas", "shock", "short"]) else "care_personal",
            "category": "repair" if any(w in q for w in ["spark", "fire", "gas", "shock", "short"]) else "care",
            "severity": "Emergency",
            "safety_alert": True,
            "required_tier": 3,
            "title": "Immediate Safety Alert — Do Not Attempt DIY",
            "summary": "Kriplo detected a high-risk hazard or acute medical emergency. Follow immediate safety steps and contact emergency services.",
            "steps": [
                "Move everyone to safety immediately; turn off main MCB or gas valve only if safe.",
                "Do not touch exposed wires, sparks, or attempt risky DIY repairs.",
                "Call Emergency Helpline 112 (or Ambulance 108 / Fire 101) immediately.",
            ],
            "fair_price_min": 0,
            "fair_price_max": 0,
            "price_unit": "emergency",
            "source": "safety_guardrail",
        }
    return None


def _heuristic_fallback(query: str, note: str) -> Dict[str, Any]:
    q = query.lower()
    if any(w in q for w in ["nurse", "elderly", "caretaker", "physio", "babysitter", "dressing"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "care",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 3,
            "title": "Tier 3 Verified Home Care Match",
            "summary": f"Filtered strictly to police & medical-verified Tier 3 care providers. ({note})",
            "steps": [
                "Verified Tier 3 credentials required (ID + Police + Nursing/Medical cert).",
                "Supports single visit or recurring daily schedule.",
                "Review matched providers below to book.",
            ],
            "fair_price_min": 450,
            "fair_price_max": 600,
            "price_unit": "visit",
            "source": "fallback",
        }
    if any(w in q for w in ["tutor", "math", "cbse", "coaching", "yoga", "class 10"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "education",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Verified Local Tutor & Coaching Match",
            "summary": f"Matched Tier 2 qualification-verified tutors near you. ({note})",
            "steps": [
                "Tier 2 qualification proof checked.",
                "Supports per-session or monthly recurring slots.",
            ],
            "fair_price_min": 400,
            "fair_price_max": 550,
            "price_unit": "session",
            "source": "fallback",
        }
    if any(w in q for w in ["dog", "pet", "cat", "vet", "walker"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "pet",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Verified Pet Care Match",
            "summary": f"Matched nearby pet walkers and groomers. ({note})",
            "steps": ["Per-walk or multi-day schedules available.", "Check verified ratings below."],
            "fair_price_min": 250,
            "fair_price_max": 400,
            "price_unit": "walk",
            "source": "fallback",
        }
    if any(w in q for w in ["tap", "bulb", "loose", "dripping"]):
        return {
            "is_service_query": True,
            "branch": "repair",
            "category": "repair",
            "severity": "Minor",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Safe DIY Troubleshooting First",
            "summary": f"Minor repair detected—try these safe steps before paying for a technician. ({note})",
            "steps": [
                "Shut off the under-sink angle valve or power switch first.",
                "Check for a loose handle screw or worn rubber washer.",
                "If the issue persists, book a ranked Tier 2 pro below.",
            ],
            "fair_price_min": 600,
            "fair_price_max": 800,
            "price_unit": "job",
            "source": "fallback",
        }
    return {
        "is_service_query": True,
        "branch": "repair",
        "category": "repair",
        "severity": "Moderate",
        "safety_alert": False,
        "required_tier": 2,
        "title": "Ranked Nearby Technicians + Fair Price Check",
        "summary": f"Matched verified local technicians with fair market price benchmarks. ({note})",
        "steps": [
            "Compare any provider quote against the AI Fair Price Band.",
            "Quotes significantly above the band will trigger an overcharge warning.",
            "Select a verified provider below to book on-demand.",
        ],
        "fair_price_min": 550,
        "fair_price_max": 850,
        "price_unit": "job",
        "source": "fallback",
    }


async def analyze_service_query(query: str, city: str = "Nashik") -> Dict[str, Any]:
    gated = _local_gatekeeper(query)
    if gated:
        return gated

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    if not api_key or api_key == "your_google_ai_studio_api_key_here":
        return _heuristic_fallback(query, "Set GEMINI_API_KEY in backend/.env for live LLM mode")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": [{"parts": [{"text": f"City: {city}. User request: {query}"}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                return _heuristic_fallback(query, f"Gemini API returned HTTP {resp.status_code}; using fallback")
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(raw_text)
            parsed["source"] = f"gemini:{model}"
            return parsed
    except Exception as exc:
        return _heuristic_fallback(query, f"Live LLM fallback ({type(exc).__name__})")
