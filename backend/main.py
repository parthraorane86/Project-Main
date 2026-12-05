import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from ai_agent import analyze_service_query
from database import get_conn, init_db

load_dotenv()
init_db()

app = FastAPI(title="Kriplo Prototype API", version="0.1.0")

origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins != ["*"] else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AssistRequest(BaseModel):
    query: str
    city: str = "Nashik"


class BookingCreate(BaseModel):
    customer_name: str
    customer_phone: str
    provider_id: int
    service_note: str
    booking_model: str = "On-Demand"


class BookingStatusUpdate(BaseModel):
    status: str  # accepted | declined | completed


class VerifyUpdate(BaseModel):
    verified_status: str  # approved | rejected


def _rank_score(p: dict) -> float:
    return round(
        (p["rating"] * 12)
        + (p["completion_rate"] * 0.25)
        + (p["tier"] * 6)
        - (p["distance_km"] * 2.5),
        2,
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "kriplo-prototype-api"}


@app.get("/api/providers")
def list_providers(
    category: Optional[str] = None,
    min_tier: int = 0,
    include_pending: bool = False,
):
    conn = get_conn()
    cur = conn.cursor()
    sql = "SELECT * FROM providers WHERE tier >= ?"
    params: list = [min_tier]
    if not include_pending:
        sql += " AND verified_status = 'approved'"
    if category and category != "all":
        sql += " AND category = ?"
        params.append(category)
    rows = [dict(r) for r in cur.execute(sql, params).fetchall()]
    conn.close()

    for r in rows:
        r["composite_score"] = _rank_score(r)
    rows.sort(key=lambda x: x["composite_score"], reverse=True)
    return {"providers": rows}


@app.post("/api/ai/assist")
async def ai_assist(req: AssistRequest):
    analysis = await analyze_service_query(req.query, req.city)
    matched = []
    if analysis.get("is_service_query") and not analysis.get("safety_alert"):
        cat = analysis.get("category", "repair")
        req_tier = int(analysis.get("required_tier", 1))
        conn = get_conn()
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM providers WHERE verified_status='approved' AND category=? AND tier>=?",
                (cat, req_tier),
            ).fetchall()
        ]
        conn.close()
        for r in rows:
            r["composite_score"] = _rank_score(r)
        rows.sort(key=lambda x: x["composite_score"], reverse=True)
        matched = rows[:4]

    return {"analysis": analysis, "matched_providers": matched}


@app.get("/api/bookings")
def list_bookings():
    conn = get_conn()
    rows = [
        dict(r)
        for r in conn.execute("SELECT * FROM bookings ORDER BY id DESC").fetchall()
    ]
    conn.close()
    return {"bookings": rows}


@app.post("/api/bookings")
def create_booking(payload: BookingCreate):
    conn = get_conn()
    cur = conn.cursor()
    prov = cur.execute("SELECT * FROM providers WHERE id=?", (payload.provider_id,)).fetchone()
    if not prov:
        conn.close()
        raise HTTPException(status_code=404, detail="Provider not found")

    est = f"₹{prov['price_min']} – ₹{prov['price_max']} / {prov['price_unit']}"
    cur.execute(
        """
        INSERT INTO bookings (customer_name, customer_phone, provider_id, provider_name, service_note, booking_model, estimated_price)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload.customer_name,
            payload.customer_phone,
            prov["id"],
            prov["name"],
            payload.service_note,
            payload.booking_model,
            est,
        ),
    )
    booking_id = cur.lastrowid
    conn.commit()
    row = dict(cur.execute("SELECT * FROM bookings WHERE id=?", (booking_id,)).fetchone())
    conn.close()
    return {"booking": row}


@app.patch("/api/bookings/{booking_id}")
def update_booking(booking_id: int, payload: BookingStatusUpdate):
    if payload.status not in {"accepted", "declined", "completed"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("UPDATE bookings SET status=? WHERE id=?", (payload.status, booking_id))
    if cur.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=404, detail="Booking not found")
    conn.commit()
    row = dict(cur.execute("SELECT * FROM bookings WHERE id=?", (booking_id,)).fetchone())
    conn.close()
    return {"booking": row}


@app.patch("/api/admin/providers/{provider_id}/verify")
def verify_provider(provider_id: int, payload: VerifyUpdate):
    if payload.verified_status not in {"approved", "rejected"}:
        raise HTTPException(status_code=400, detail="Invalid verification status")
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "UPDATE providers SET verified_status=? WHERE id=?",
        (payload.verified_status, provider_id),
    )
    if cur.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=404, detail="Provider not found")
    conn.commit()
    row = dict(cur.execute("SELECT * FROM providers WHERE id=?", (provider_id,)).fetchone())
    conn.close()
    return {"provider": row}
