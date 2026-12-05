import json
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "kriplo.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _default_docs_for_tier(tier: int, role: str) -> str:
    docs = [
        {"title": "Government ID (Aadhaar Masked)", "doc_type": "ID Proof", "id_no": "XXXX-XXXX-4821", "file_url": ""},
        {"title": "Live Selfie & Address Proof", "doc_type": "Address / KYC", "id_no": "KYC-VERIFIED", "file_url": ""},
    ]
    if tier >= 2:
        docs.append({"title": f"Skill / Qualification Proof ({role.split('·')[0].strip()})", "doc_type": "Tier 2 Certificate", "id_no": "CERT-MH-2024-881", "file_url": ""})
    if tier >= 3:
        docs.append({"title": "Police Clearance Certificate", "doc_type": "Tier 3 Police Check", "id_no": "PCC-MH-2025-1192", "file_url": ""})
        docs.append({"title": "Clinical / Nursing Registration", "doc_type": "Tier 3 Medical License", "id_no": "MNC-RN-77412", "file_url": ""})
    return json.dumps(docs)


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
            rating REAL NOT NULL DEFAULT 4.8,
            completion_rate INTEGER NOT NULL DEFAULT 95,
            distance_km REAL NOT NULL DEFAULT 2.0,
            experience_years INTEGER NOT NULL DEFAULT 4,
            tier INTEGER NOT NULL DEFAULT 2,
            tier_label TEXT NOT NULL,
            price_min INTEGER NOT NULL,
            price_max INTEGER NOT NULL,
            price_unit TEXT NOT NULL DEFAULT 'job',
            verified_status TEXT NOT NULL DEFAULT 'approved',
            online INTEGER NOT NULL DEFAULT 1,
            ai_summary TEXT NOT NULL,
            documents_json TEXT NOT NULL DEFAULT '[]'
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

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            provider_id INTEGER NOT NULL,
            provider_name TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            rating INTEGER NOT NULL,
            comment TEXT NOT NULL,
            punctuality_sentiment TEXT NOT NULL,
            quality_sentiment TEXT NOT NULL,
            spam_score REAL NOT NULL DEFAULT 0.05,
            status TEXT NOT NULL DEFAULT 'published',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS ai_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            query TEXT NOT NULL,
            branch TEXT NOT NULL,
            severity TEXT NOT NULL,
            source TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
        """
    )

    if cur.execute("SELECT COUNT(*) FROM providers").fetchone()[0] == 0:
        raw_providers = [
            # --- HOME REPAIR & APPLIANCES (9 providers across price tiers) ---
            ("Raj Plumbing Services", "repair", "Plumber · Pipe & Tap Leakage", "Nashik", 4.8, 96, 1.4, 7, 2, "Tier 2 (ID + Trade)", 550, 750, "job", "approved", 1, "Strong pipe-leakage track record, nearby, and within fair local price range."),
            ("Shree Sai Plumbers", "repair", "Plumber · Bathroom Fittings & Motors", "Nashik", 4.6, 93, 2.2, 5, 2, "Tier 2 (ID + Trade)", 450, 650, "job", "approved", 1, "Budget-friendly local plumber with fast same-day response."),
            ("MetroFlow Plumbing Pro", "repair", "Plumber · Concealed Pipe & Tank", "Pune", 4.9, 98, 3.1, 10, 2, "Tier 2 (ID + Trade)", 750, 1100, "job", "approved", 1, "Premium commercial-grade plumbing specialist for major concealed leaks."),
            ("CoolAir AC & Appliance Tech", "repair", "AC Repair, Gas Refill & Servicing", "Nashik", 4.7, 94, 1.9, 5, 2, "Tier 2 (ID + Trade)", 550, 850, "job", "approved", 1, "Fast cooling diagnostics; transparent pricing within fair market band."),
            ("FrostLine AC Care", "repair", "Split & Inverter AC Specialist", "Pune", 4.9, 97, 2.4, 8, 2, "Tier 2 (ID + Trade)", 650, 950, "job", "approved", 1, "Certified inverter AC technician with 90-day service warranty."),
            ("QuickFix Appliance Hub", "repair", "Fridge, Washer & Geyser Repair", "Mumbai", 4.5, 91, 2.9, 6, 2, "Tier 2 (ID + Trade)", 400, 700, "job", "approved", 1, "Multi-brand home appliance technician with genuine spare parts."),
            ("Vikram Pawar Electricals", "repair", "Licensed Electrician · Wiring & MCB", "Nashik", 4.8, 95, 1.6, 6, 2, "Tier 2 (ID + ITI Cert)", 350, 600, "job", "pending", 1, "ITI-certified electrician for switchboards, inverters, and fault repair."),
            ("SparkSafe Electricians", "repair", "Electrician · Inverter & Solar Setup", "Bengaluru", 4.7, 96, 2.1, 7, 2, "Tier 2 (ID + License)", 450, 800, "job", "approved", 1, "Government-licensed wireman specializing in home backup & MCB upgrades."),
            ("Vishwakarma Woodworks", "repair", "Carpenter · Doors, Locks & Modular", "Nashik", 4.6, 94, 2.5, 9, 2, "Tier 2 (ID + Portfolio)", 500, 900, "job", "approved", 1, "Experienced furniture repair and modular hinge alignment specialist."),

            # --- CARE & HEALTH AT HOME (6 Tier 3 providers) ---
            ("Meera Deshmukh (RN)", "care", "Registered Home Nurse · Post-Op Care", "Nashik", 4.9, 99, 2.1, 6, 3, "Tier 3 (Police + Nursing)", 450, 600, "visit", "approved", 1, "Tier 3 verified nurse experienced in post-op wound dressing with morning slots."),
            ("Sunita Kale (RN)", "care", "Home Nurse · IV Drip & Vitals", "Pune", 4.8, 98, 1.8, 8, 3, "Tier 3 (Police + Nursing)", 500, 700, "visit", "approved", 1, "ICU-trained registered nurse available for daily morning & evening visits."),
            ("Asha ElderCare Attendants", "care", "Elderly Caretaker · 12-Hour Shift", "Nashik", 4.7, 96, 2.7, 5, 3, "Tier 3 (Police + Care Cert)", 800, 1100, "day", "approved", 1, "Police-verified senior citizen caretakers trained in mobility & medication."),
            ("Dr. Kavita Rao (PT)", "care", "Home Physiotherapist · Knee Rehab", "Pune", 4.9, 98, 2.8, 8, 3, "Tier 3 (Police + Medical)", 600, 850, "session", "pending", 1, "Clinical physiotherapist specializing in post-surgery knee & spine rehab."),
            ("CareNest Nanny Services", "care", "Verified Babysitter & Infant Nanny", "Mumbai", 4.8, 97, 3.2, 6, 3, "Tier 3 (Police + Child Care)", 700, 1000, "day", "approved", 1, "Background-checked infant and toddler caretakers for recurring schedules."),
            ("HealthFirst Home Labs", "care", "Certified Phlebotomist · Sample Pickup", "Bengaluru", 4.9, 99, 1.5, 4, 3, "Tier 3 (Police + Lab Cert)", 200, 350, "visit", "approved", 1, "Hygienic doorstep blood & diagnostic sample collection with cold-chain kit."),

            # --- EDUCATION & COACHING (5 providers) ---
            ("Ananya Kulkarni", "education", "Class 10 CBSE Math & Science Tutor", "Nashik", 4.9, 98, 2.6, 4, 2, "Tier 2 (ID + Degree)", 400, 550, "session", "approved", 1, "Matches CBSE Class 10 syllabus with structured weekly tests & notes."),
            ("Prof. Siddharth Joshi", "education", "JEE / NEET Physics Home Tutor", "Pune", 4.8, 97, 2.0, 9, 2, "Tier 2 (ID + M.Sc.)", 700, 1000, "session", "approved", 1, "IIT/NEET exam specialist offering 1-on-1 concept & mock problem sessions."),
            ("CodeCraft Home Mentor", "education", "Python, Java & DSA Coding Tutor", "Bengaluru", 4.9, 96, 3.0, 5, 2, "Tier 2 (ID + B.Tech)", 500, 750, "session", "approved", 1, "Hands-on programming tutor for college students and school boards."),
            ("PranaFlow Yoga Studio", "education", "Personal Yoga & Mobility Trainer", "Nashik", 4.7, 95, 1.7, 6, 2, "Tier 2 (ID + Yoga Cert)", 350, 500, "session", "approved", 1, "Certified morning home yoga instructor for seniors and working adults."),
            ("Rhythm & Strings Academy", "education", "Guitar & Classical Vocal Instructor", "Mumbai", 4.8, 94, 2.3, 7, 2, "Tier 2 (ID + Diploma)", 450, 650, "session", "pending", 1, "Home music lessons for beginners and graded exam preparation."),

            # --- PET CARE (4 providers) ---
            ("Paws & Walks Care", "pet", "Daily Dog Walker & Puppy Training", "Nashik", 4.8, 97, 1.8, 3, 2, "Tier 2 (ID + Pet Cert)", 250, 380, "walk", "approved", 1, "Experienced with Labradors & Golden Retrievers; live walk updates."),
            ("FurrySpa Home Groomers", "pet", "Home Pet Groomer · Bath & Nail Trim", "Pune", 4.9, 98, 2.2, 5, 2, "Tier 2 (ID + Grooming)", 750, 1200, "session", "approved", 1, "Stress-free doorstep pet grooming with hypoallergenic shampoos."),
            ("Dr. Rohan Mehta (BVSc)", "pet", "Home-Visit Veterinarian · Vaccines", "Mumbai", 4.9, 99, 3.4, 8, 3, "Tier 3 (Police + Vet Reg)", 800, 1200, "visit", "approved", 1, "Licensed veterinarian for home vaccinations, checkups, and senior pets."),
            ("HappyTails Pet Sitting", "pet", "Multi-Day Pet Sitter & Boarding", "Bengaluru", 4.7, 96, 2.5, 4, 2, "Tier 2 (ID + Address)", 600, 900, "day", "approved", 1, "Cage-free home pet sitting with daily photo updates."),

            # --- HOUSEHOLD & MAINTENANCE (4 providers) ---
            ("SwachhHome Deep Clean", "household", "Full Home & Kitchen Deep Cleaning", "Nashik", 4.7, 95, 2.4, 5, 1, "Tier 1 (ID + Address)", 1200, 1800, "job", "approved", 1, "3-person mechanized cleaning crew for 2BHK/3BHK deep sanitization."),
            ("Annapurna Home Cooks", "household", "Verified Daily Home Cook (Veg/Non-Veg)", "Pune", 4.8, 97, 1.3, 6, 1, "Tier 1 (ID + Address)", 3000, 4500, "month", "approved", 1, "Hygienic North & Maharashtrian home-style cooking, morning/evening."),
            ("ShieldPest Control", "household", "Cockroach, Termite & Gel Treatment", "Mumbai", 4.6, 94, 2.8, 7, 2, "Tier 2 (ID + License)", 800, 1300, "job", "approved", 1, "Odorless herbal gel pest control safe for kids and pets."),
            ("GreenThumb Garden Care", "household", "Balcony & Lawn Gardener", "Nashik", 4.7, 96, 1.9, 4, 1, "Tier 1 (ID + Address)", 400, 650, "visit", "approved", 1, "Plant pruning, repotting, and organic fertilizer maintenance."),

            # --- GROOMING, AUTO & EVENTS (3 providers) ---
            ("DriveSafe Local Drivers", "grooming", "On-Demand Car Driver (Hourly/Trip)", "Nashik", 4.8, 97, 1.5, 6, 2, "Tier 2 (ID + Commercial DL)", 350, 600, "trip", "approved", 1, "Verified commercial-license drivers for city errands & outstation trips."),
            ("GlowAtHome Salon", "grooming", "Salon at Home & Bridal Makeup", "Pune", 4.9, 98, 2.1, 5, 2, "Tier 2 (ID + Portfolio)", 800, 1500, "session", "approved", 1, "Certified beauticians using sealed single-use salon kits."),
            ("ShineWheels Doorstep Wash", "grooming", "Foam Car & Bike Wash at Home", "Nashik", 4.6, 95, 1.7, 3, 2, "Tier 2 (ID + Equipment)", 300, 550, "wash", "pending", 1, "Water-efficient foam wash + interior vacuuming right in your parking."),
        ]

        rows_to_insert = [
            (*p, _default_docs_for_tier(p[8], p[2])) for p in raw_providers
        ]
        cur.executemany(
            """
            INSERT INTO providers (
                name, category, role, city, rating, completion_rate, distance_km,
                experience_years, tier, tier_label, price_min, price_max, price_unit,
                verified_status, online, ai_summary, documents_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            rows_to_insert,
        )

    if cur.execute("SELECT COUNT(*) FROM bookings").fetchone()[0] == 0:
        cur.executemany(
            """
            INSERT INTO bookings (customer_name, customer_phone, provider_id, provider_name, service_note, booking_model, estimated_price, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                ("Sneha Patil", "9822011223", 1, "Raj Plumbing Services", "Bathroom sink pipe leaking", "On-Demand", "₹550 – ₹750 / job", "pending"),
                ("Rohan Joshi", "9823455667", 10, "Meera Deshmukh (RN)", "Daily morning post-op wound dressing (7 days)", "Recurring", "₹450 – ₹600 / visit", "accepted"),
                ("Priya Deshpande", "9765432109", 4, "CoolAir AC & Appliance Tech", "Bedroom split AC running but not cooling", "On-Demand", "₹550 – ₹850 / job", "pending"),
            ],
        )

    if cur.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0:
        cur.executemany(
            """
            INSERT INTO reviews (
                provider_id, provider_name, customer_name, rating, comment,
                punctuality_sentiment, quality_sentiment, spam_score, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (1, "Raj Plumbing Services", "Amit S.", 5, "Arrived on time and fixed the bathroom tap leak cleanly for ₹600.", "Positive", "Positive", 0.04, "published"),
                (4, "CoolAir AC & Appliance Tech", "Neha K.", 4, "Arrived 20 mins late but fixed the AC cooling issue perfectly.", "Negative", "Positive", 0.08, "published"),
                (10, "Meera Deshmukh (RN)", "Rohan J.", 5, "Very gentle and punctual nurse, followed strict sterile dressing protocol.", "Positive", "Positive", 0.03, "published"),
                (16, "Ananya Kulkarni", "Suresh M.", 5, "My son's Class 10 math scores jumped from 72% to 91% in two months.", "Positive", "Positive", 0.05, "published"),
                (1, "Raj Plumbing Services", "PromoBot99", 5, "BEST BEST BEST 100% CALL NOW FREE DISCOUNT BEST SERVICE!!!", "Positive", "Positive", 0.94, "flagged"),
                (4, "CoolAir AC & Appliance Tech", "FakeDeal88", 5, "FREE DISCOUNT 100% CALL NOW BEST AC REPAIR!!!", "Positive", "Positive", 0.91, "flagged"),
            ],
        )

    conn.commit()
    conn.close()
