import json
import os
import re
from pathlib import Path
from typing import Any, Dict
from urllib.parse import quote_plus

import httpx

ROOT_API_KEY_FILE = Path(__file__).resolve().parent.parent / "api" / "gemini_key.txt"

OFF_TOPIC_PATTERNS = [
    r"\bsolve\b.*[xXyY0-9=+\-^]",
    r"\b(quadratic|integral|derivative|poem|essay|joke|cricket score|weather|capital of)\b",
]

EMERGENCY_KEYWORDS = [
    "spark", "sparks", "burning smell", "fire", "short circuit", "shock",
    "gas leak", "lpg smell", "chest pain", "severe bleeding", "unconscious", "breathing trouble"
]

FAIR_PRICE_BANDS = {
    "pipe_leak": (550, 850, "job", "Pipe Leakage Repair"),
    "ac_repair": (550, 900, "job", "AC Inspection & Servicing"),
    "electrician": (350, 650, "job", "Electrical Wiring / Switchboard"),
    "home_nurse": (450, 650, "visit", "Home Nurse Visit (Post-Op Care)"),
    "home_tutor": (400, 600, "session", "Home Tutor (CBSE/State)"),
    "pet_walk": (250, 400, "walk", "Dog Walk / Basic Grooming"),
    "deep_clean": (1100, 1800, "job", "Home Deep Cleaning"),
}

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
  "youtube_query": "optional short YouTube search query if Minor DIY else empty string",
  "fair_price_min": 400,
  "fair_price_max": 800,
  "price_unit": "job" | "visit" | "session" | "walk"
}
Rules:
1. If non-service (math homework, jokes, trivia), set is_service_query=false and branch="off_topic".
2. For electrical sparks, gas leaks, flooding, or acute medical symptoms, set severity="Emergency", safety_alert=true, and give immediate safety steps (never DIY).
3. For safe minor home repairs (dripping tap, loose handle, bulb not working), set severity="Minor", provide safe DIY steps, and set youtube_query.
4. For home nurses, elderly caretakers, babysitters, or physiotherapists, set branch="care_personal", category="care", required_tier=3.
5. Keep prices realistic in INR (₹) for Indian cities.
"""


def get_gemini_api_key() -> str:
    env_key = os.getenv("GEMINI_API_KEY", "").strip()
    if env_key and env_key != "your_google_ai_studio_api_key_here":
        return env_key
    if ROOT_API_KEY_FILE.exists():
        file_key = ROOT_API_KEY_FILE.read_text(encoding="utf-8").strip()
        if file_key:
            return file_key
    return ""


def check_quote_fairness(service_key: str, quoted_price: int) -> Dict[str, Any]:
    low, high, unit, label = FAIR_PRICE_BANDS.get(service_key, (500, 900, "job", "Local Service"))
    if quoted_price <= high:
        verdict = "Fair Market Price"
        level = "fair"
        message = f"₹{quoted_price} is within the typical local range (₹{low} – ₹{high} / {unit}) for {label}."
    elif quoted_price <= int(high * 1.25):
        verdict = "Slightly Above Average"
        level = "caution"
        message = f"₹{quoted_price} is slightly above the typical local band (₹{low} – ₹{high} / {unit}). Ask for a parts breakdown."
    else:
        verdict = "Significantly Above Market Band"
        level = "overcharged"
        message = f"This quotation (₹{quoted_price}) is significantly higher than the typical local range (₹{low} – ₹{high} / {unit}) for {label}."

    return {
        "service_label": label,
        "quoted_price": quoted_price,
        "fair_min": low,
        "fair_max": high,
        "unit": unit,
        "verdict": verdict,
        "level": level,
        "message": message,
    }


def analyze_review_text(comment: str, rating: int) -> Dict[str, Any]:
    text = comment.lower()
    punctuality = "Negative" if any(w in text for w in ["late", "delay", "slow", "waiting"]) else "Positive"
    quality = "Negative" if any(w in text for w in ["bad", "worst", "broken", "rude", "poor"]) else "Positive"
    caps_ratio = sum(1 for c in comment if c.isupper()) / max(len(comment), 1)
    spam_hits = sum(1 for w in ["free", "discount", "call now", "best best", "100%", "!!!"] if w in text)
    spam_score = min(0.96, round(0.05 + (0.35 if caps_ratio > 0.5 and len(comment) > 12 else 0) + (spam_hits * 0.28), 2))
    status = "flagged" if spam_score >= 0.5 else "published"
    return {
        "punctuality_sentiment": punctuality,
        "quality_sentiment": quality,
        "spam_score": spam_score,
        "status": status,
    }


def _local_gatekeeper(query: str) -> Dict[str, Any] | None:
    q = query.strip().lower()
    if q in {"hi", "hello", "hey", "hii", "namaste", "yo", "good morning", "good evening"}:
        return {
            "is_service_query": False,
            "branch": "greeting",
            "category": "none",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 0,
            "title": "Hi! I'm Kriplo AI.",
            "summary": "Tell me what you need—whether it's fixing a leaking tap, servicing an AC, booking a Tier 3 home nurse, or finding a tutor.",
            "steps": [
                "Try: 'Water is leaking from my bathroom tap'",
                "Try: 'Need a verified home nurse for daily wound dressing'",
                "Try: 'Looking for a morning dog walker in Nashik'",
            ],
            "youtube_url": "",
            "fair_price_min": 0,
            "fair_price_max": 0,
            "price_unit": "none",
            "source": "greeting",
        }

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
                "youtube_url": "",
                "fair_price_min": 0,
                "fair_price_max": 0,
                "price_unit": "none",
                "source": "local_gatekeeper",
            }

    if any(kw in q for kw in EMERGENCY_KEYWORDS):
        is_tech = any(w in q for w in ["spark", "fire", "gas", "shock", "short"])
        return {
            "is_service_query": True,
            "branch": "repair" if is_tech else "care_personal",
            "category": "repair" if is_tech else "care",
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
            "youtube_url": "",
            "fair_price_min": 0,
            "fair_price_max": 0,
            "price_unit": "emergency",
            "source": "safety_guardrail",
        }
    return None


def _heuristic_fallback(query: str, note: str) -> Dict[str, Any]:
    q = query.lower()
    if any(w in q for w in ["nurse", "elderly", "caretaker", "physio", "babysitter", "dressing", "blood", "lab"]):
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
                "Compare matched providers and prices below.",
            ],
            "youtube_url": "",
            "fair_price_min": 450,
            "fair_price_max": 650,
            "price_unit": "visit",
            "source": f"fallback ({note})",
        }
    if any(w in q for w in ["tutor", "math", "cbse", "coaching", "yoga", "class 10", "coding", "guitar", "jee", "neet"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "education",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Verified Local Tutor & Coaching Match",
            "summary": f"Matched Tier 2 qualification-verified tutors near you. ({note})",
            "steps": ["Tier 2 qualification proof verified.", "Supports per-session or monthly recurring slots."],
            "youtube_url": "",
            "fair_price_min": 400,
            "fair_price_max": 600,
            "price_unit": "session",
            "source": f"fallback ({note})",
        }
    if any(w in q for w in ["dog", "pet", "cat", "vet", "walker", "groom"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "pet",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Verified Pet Care Match",
            "summary": f"Matched nearby pet walkers, groomers, and home-visit vets. ({note})",
            "steps": ["Per-walk or multi-day schedules available.", "Compare prices and ratings below."],
            "youtube_url": "",
            "fair_price_min": 250,
            "fair_price_max": 450,
            "price_unit": "walk",
            "source": f"fallback ({note})",
        }
    if any(w in q for w in ["clean", "cook", "pest", "garden", "maid"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "household",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 1,
            "title": "Verified Household & Maintenance Match",
            "summary": f"Matched ID & address-verified household pros nearby. ({note})",
            "steps": ["Compare fixed-job vs monthly rates below.", "Book on-demand or recurring slots."],
            "youtube_url": "",
            "fair_price_min": 800,
            "fair_price_max": 1500,
            "price_unit": "job",
            "source": f"fallback ({note})",
        }
    if any(w in q for w in ["driver", "car wash", "salon", "makeup"]):
        return {
            "is_service_query": True,
            "branch": "care_personal",
            "category": "grooming",
            "severity": "Standard",
            "safety_alert": False,
            "required_tier": 2,
            "title": "Verified Grooming & Auto Match",
            "summary": f"Matched license/portfolio-verified providers near you. ({note})",
            "steps": ["Check fair price range and ratings below."],
            "youtube_url": "",
            "fair_price_min": 350,
            "fair_price_max": 700,
            "price_unit": "trip",
            "source": f"fallback ({note})",
        }
    if any(w in q for w in ["tap", "bulb", "loose", "dripping", "clog"]):
        yt = f"https://www.youtube.com/results?search_query={quote_plus('how to fix ' + query + ' DIY')}"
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
                "If the issue persists, compare ranked Tier 2 pros below.",
            ],
            "youtube_url": yt,
            "fair_price_min": 550,
            "fair_price_max": 800,
            "price_unit": "job",
            "source": f"fallback ({note})",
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
            "Compare multiple providers' prices side by side below.",
            "Use the Quote Fairness Checker if anyone quotes higher.",
            "Select a verified provider to book on-demand.",
        ],
        "youtube_url": "",
        "fair_price_min": 550,
        "fair_price_max": 850,
        "price_unit": "job",
        "source": f"fallback ({note})",
    }


async def analyze_service_query(query: str, city: str = "Nashik") -> Dict[str, Any]:
    gated = _local_gatekeeper(query)
    if gated:
        return gated

    api_key = get_gemini_api_key()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    if not api_key:
        return _heuristic_fallback(query, "No key in api/gemini_key.txt or .env")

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
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                err_msg = f"Gemini HTTP {resp.status_code}"
                try:
                    err_detail = resp.json().get("error", {}).get("message", "")
                    if err_detail:
                        err_msg = f"Gemini HTTP {resp.status_code}: {err_detail[:70]}"
                except Exception:
                    pass
                return _heuristic_fallback(query, err_msg)
            data = resp.json()
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(raw_text)
            yt_q = parsed.pop("youtube_query", "")
            parsed["youtube_url"] = (
                f"https://www.youtube.com/results?search_query={quote_plus(yt_q)}" if yt_q else ""
            )
            parsed["source"] = f"gemini:{model}"
            return parsed
    except Exception as exc:
        return _heuristic_fallback(query, f"Network/Parse: {type(exc).__name__}")
