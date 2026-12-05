import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "kriplo.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS providers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            role TEXT NOT NULL,
            city TEXT NOT NULL,
            rating REAL NOT NULL,
            completion_rate INTEGER NOT NULL,
            distance_km REAL NOT NULL,
            experience_years INTEGER NOT NULL,
            tier INTEGER NOT NULL,
            tier_label TEXT NOT NULL,
            price_min INTEGER NOT NULL,
            price_max INTEGER NOT NULL,
            price_unit TEXT NOT NULL,
            verified_status TEXT NOT NULL DEFAULT 'approved',
            online INTEGER NOT NULL DEFAULT 1,
            ai_summary TEXT NOT NULL
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            customer_phone TEXT NOT NULL,
            provider_id INTEGER NOT NULL,
            provider_name TEXT NOT NULL,
            service_note TEXT NOT NULL,
            booking_model TEXT NOT NULL,
            estimated_price TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (provider_id) REFERENCES providers(id)
        )
        """
    )

    cur.execute("SELECT COUNT(*) FROM providers")
    if cur.fetchone()[0] == 0:
        seed_providers = [
            (
                "Raj Plumbing Services", "repair", "Plumber · Pipe Leakage Specialist",
                "Nashik", 4.8, 96, 1.4, 7, 2, "Tier 2 (ID + Trade)",
                600, 800, "job", "approved", 1,
                "Strong pipe-leakage track record, nearby, and within fair local price range."
            ),
            (
                "CoolAir AC & Appliance Tech", "repair", "AC Repair, Gas Refill & Servicing",
                "Nashik", 4.7, 94, 1.9, 5, 2, "Tier 2 (ID + Trade)",
                550, 850, "job", "approved", 1,
                "Fast cooling diagnostics; transparent pricing within fair market band."
            ),
            (
                "Meera Deshmukh (RN)", "care", "Registered Home Nurse · Post-Op Care",
                "Nashik", 4.9, 99, 2.1, 6, 3, "Tier 3 (Police + Nursing)",
                450, 600, "visit", "approved", 1,
                "Tier 3 verified nurse experienced in post-op dressing with morning availability."
            ),
            (
                "Dr. Kavita Rao (PT)", "care", "Home Physiotherapist · Elderly Mobility",
                "Pune", 4.9, 98, 2.8, 8, 3, "Tier 3 (Police + Medical)",
                600, 800, "session", "pending", 1,
                "Clinical physiotherapist specializing in post-surgery knee rehab."
            ),
            (
                "Ananya Kulkarni", "education", "Class 10 CBSE Math & Science Tutor",
                "Nashik", 4.9, 98, 2.6, 4, 2, "Tier 2 (ID + Degree)",
                400, 550, "session", "approved", 1,
                "Matches CBSE Class 10 syllabus requirements with recurring evening slots."
            ),
            (
                "Paws & Walks Care", "pet", "Daily Dog Walker & Home Groomer",
                "Pune", 4.8, 97, 1.8, 3, 2, "Tier 2 (ID + Pet Cert)",
                250, 400, "walk", "approved", 1,
                "Experienced with Labradors and large breeds; GPS walk logs included."
            ),
            (
                "SwachhHome Crew", "household", "Deep Cleaning & Kitchen Sanitization",
                "Mumbai", 4.6, 95, 3.0, 5, 1, "Tier 1 (ID + Address)",
                900, 1400, "job", "approved", 1,
                "Verified team for apartment deep cleaning and sofa shampooing."
            ),
            (
                "Vikram Pawar", "repair", "Licensed Electrician · Wiring & MCB",
                "Nashik", 4.7, 95, 1.6, 6, 2, "Tier 2 (ID + ITI Cert)",
                350, 650, "job", "pending", 1,
                "ITI-certified electrician for switchboards, inverters, and emergency faults."
            ),
        ]
        cur.executemany(
            """
            INSERT INTO providers (
                name, category, role, city, rating, completion_rate, distance_km,
                experience_years, tier, tier_label, price_min, price_max, price_unit,
                verified_status, online, ai_summary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            seed_providers,
        )

    conn.commit()
    conn.close()
