from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
from dotenv import load_dotenv
import psycopg2
import psycopg2.extras
import os
from datetime import datetime, date

load_dotenv()

app = Flask(__name__)

# Must match Login backend secret so tokens validate here too
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key")
jwt = JWTManager(app)

CORS(
    app,
    origins=[
        "http://localhost",
        "http://localhost:8080",
        "http://localhost:80",
        "http://127.0.0.1",
        "http://127.0.0.1:8080",
        "http://127.0.0.1:80",
    ],
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "DELETE", "OPTIONS"],
)



# =========================
# DB CONNECTION (same as Login)
# =========================
def get_db():
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASS"),
        port=os.getenv("DB_PORT", 5432)
    )


# =========================
# CREATE TABLE (one plan per user)
# =========================
def ensure_training_table():
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("""
        CREATE TABLE IF NOT EXISTS public.training_plans (
            id SERIAL PRIMARY KEY,
            user_id INTEGER UNIQUE NOT NULL,
            event_id INTEGER NOT NULL,

            training_days INTEGER,
            cross_training VARCHAR(30),

            terrain VARCHAR(20),
            weekly_schedule JSONB NOT NULL,
            progression JSONB NOT NULL,

            created_at TIMESTAMP DEFAULT NOW(),
            updated_at TIMESTAMP DEFAULT NOW()
        );
        """)
        conn.commit()
    finally:
        cur.close()
        conn.close()


# =========================
# USER LOOKUP (JWT identity is email)
# =========================
def get_user_by_email(email: str):
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
    try:
        cur.execute("""
            SELECT id, email, first_name, last_name
            FROM users_table
            WHERE email = %s
            LIMIT 1
        """, (email,))
        return cur.fetchone()
    finally:
        cur.close()
        conn.close()


# =========================
# EVENT HELPERS
# =========================
def parse_categories(pg_value):
    if not pg_value:
        return []
    if isinstance(pg_value, list):
        return [c.lower() for c in pg_value]
    s = str(pg_value).strip("{}")
    return [c.strip().lower().replace('"', '') for c in s.split(",") if c.strip()]


def is_marathon_event(row):
    cats = parse_categories(row.get("race_categories"))
    return ("marathon" in cats) or ("42k" in cats) or ("42km" in cats)


def infer_terrain_from_event(row):
    # No dummy DB fields required: inference from text. Replace later if you add a terrain column.
    name = (row.get("name") or "").lower()
    venue = (row.get("venue") or "").lower()
    city = (row.get("city") or "").lower()
    text = f"{name} {venue} {city}"

    if any(k in text for k in ["trail", "mount", "mountain"]):
        return "hilly"
    if any(k in text for k in ["hill", "hilly"]):
        return "hilly"
    if any(k in text for k in ["flat", "fast"]):
        return "flat"
    return "mixed"


def days_until_race(event_date: date | None) -> int | None:
    if not event_date:
        return None
    today = date.today()
    return (event_date - today).days


# =========================
# CALCULATION ENGINE
# =========================
def compute_peak_mileage(training_days: int, cross: str, terrain: str) -> int:
    """
    Peak weekly mileage depends on training_days, cross-training preference,
    and terrain stress. This drives the 16-week progression calculations.
    """
    # Base peak by days/week
    if training_days >= 6:
        peak = 60
    elif training_days == 5:
        peak = 50
    elif training_days == 4:
        peak = 42
    else:
        peak = 35

    # Cross training can reduce running peak (still training, less run volume)
    cross = (cross or "none").lower()
    if cross == "high":
        peak -= 8
    elif cross == "moderate":
        peak -= 5
    elif cross == "low":
        peak -= 2

    # Hilly courses are more stressful: slightly reduce run volume target
    if terrain == "hilly":
        peak -= 3

    return max(peak, 28)


def mileage_for_week(week: int, peak: int) -> int:
    """
    Smooth ramp: build -> peak -> taper.
    Weeks 1-4 base, 5-8 build, 9-12 peak, 13-15 taper, 16 race.
    """
    if week <= 4:
        # start ~60% peak and ramp
        return int(round(peak * (0.60 + (week - 1) * 0.05)))
    if week <= 8:
        return int(round(peak * (0.80 + (week - 5) * 0.03)))
    if week <= 11:
        return int(round(peak * (0.95 + (week - 9) * 0.02)))
    if week == 12:
        # recovery week
        return int(round(peak * 0.70))
    if week == 13:
        return int(round(peak * 0.85))
    if week == 14:
        return int(round(peak * 0.70))
    if week == 15:
        return int(round(peak * 0.55))
    # week 16 race week mileage is minimal
    return 18


def long_run_for_week(week: int, weekly_miles: int) -> str:
    if week == 16:
        return "RACE DAY"
    # Long run is a fraction of weekly mileage with a sensible cap
    lr = int(round(weekly_miles * 0.38))
    lr = max(lr, 10)
    lr = min(lr, 22)
    # In taper, reduce long run
    if week == 14:
        lr = min(lr, 14)
    if week == 15:
        lr = min(lr, 10)
    return f"{lr} miles"


def key_workout_for_week(week: int, terrain: str) -> str:
    if week <= 3:
        return "Easy mileage + strides"
    if week == 4:
        return "Progression run"
    if 5 <= week <= 7:
        return "Tempo run" if terrain != "hilly" else "Hill repeats"
    if week == 8:
        return "Reduced intensity (recovery)"
    if 9 <= week <= 11:
        return "Marathon pace blocks"
    if week == 12:
        return "Reduced intensity (recovery)"
    if week == 13:
        return "Marathon simulation"
    if week == 14:
        return "Short tempo + easy"
    if week == 15:
        return "Sharpening intervals"
    return "26.2 miles"


def focus_for_week(week: int) -> str:
    if week <= 4:
        return "Base Building"
    if week <= 8:
        return "Build Phase"
    if week <= 11:
        return "Peak Training"
    if week == 12:
        return "Recovery Week"
    if week <= 15:
        return "Taper"
    return "Race Week!"


def build_16_week_progression(training_days: int, cross: str, terrain: str):
    peak = compute_peak_mileage(training_days, cross, terrain)
    progression = []
    for week in range(1, 17):
        w_miles = mileage_for_week(week, peak)
        progression.append({
            "week": week,
            "focus": focus_for_week(week),
            "mileage": w_miles,
            "longRun": long_run_for_week(week, w_miles),
            "keyWorkout": key_workout_for_week(week, terrain)
        })
    return progression


def build_weekly_schedule(training_days: int, cross: str, terrain: str):
    """
    7-day schedule. Training days determine how many run sessions are active.
    Cross training preference chooses how many cross sessions and where.
    """
    days = training_days
    cross = (cross or "none").lower()

    # Determine how many run days:
    if days >= 6:
        run_days = 6
    elif days == 5:
        run_days = 5
    elif days == 4:
        run_days = 4
    else:
        run_days = 3

    # Determine cross sessions
    cross_sessions = 0
    if cross == "low":
        cross_sessions = 1
    elif cross == "moderate":
        cross_sessions = 2
    elif cross == "high":
        cross_sessions = 3

    # Base workout types
    quality_type = "Hill Repeats" if terrain == "hilly" else ("Intervals" if terrain == "flat" else "Tempo Run")

    # Build a week template with priorities
    # We'll fill slots in order: long, quality, easy, recovery, easy, etc.
    run_workouts = [
        {"type": "Long Run", "distance": "10–16 miles", "pace": "Easy", "details": "Endurance focus"},
        {"type": quality_type, "distance": "6–8 miles", "pace": "Moderate/Hard", "details": "Quality session"},
        {"type": "Easy Run", "distance": "4–6 miles", "pace": "Easy", "details": "Aerobic base"},
        {"type": "Recovery Run", "distance": "3–5 miles", "pace": "Easy", "details": "Very easy effort"},
        {"type": "Easy Run", "distance": "4–6 miles", "pace": "Easy", "details": "Aerobic base"},
        {"type": "Easy Run", "distance": "3–5 miles", "pace": "Easy", "details": "Short easy run"},
    ]

    # Fixed day order preference
    days_of_week = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

    # Place long run on Saturday, quality on Thursday, recovery on Sunday
    schedule = {d: {"day": d, "type": "Rest", "distance": "-", "pace": "-", "details": "Rest / mobility"} for d in days_of_week}

    # Assign runs
    # Always: long Saturday
    schedule["Saturday"] = {"day": "Saturday", **run_workouts[0]}
    # Always: quality Thursday
    schedule["Thursday"] = {"day": "Thursday", **run_workouts[1]}
    # Fill remaining run slots
    remaining_run_slots = run_days - 2  # already placed long + quality
    run_fill_days = ["Tuesday", "Sunday", "Monday", "Friday", "Wednesday"]  # preferred order
    idx = 2
    for d in run_fill_days:
        if remaining_run_slots <= 0:
            break
        if schedule[d]["type"] == "Rest":
            schedule[d] = {"day": d, **run_workouts[idx]}
            idx += 1
            remaining_run_slots -= 1

    # Assign cross training on remaining rest days
    cross_fill_days = ["Wednesday", "Monday", "Friday", "Sunday", "Tuesday"]
    for d in cross_fill_days:
        if cross_sessions <= 0:
            break
        if schedule[d]["type"] == "Rest":
            schedule[d] = {
                "day": d,
                "type": "Cross Training",
                "distance": "30–60 min",
                "pace": "-",
                "details": "Bike / swim / strength"
            }
            cross_sessions -= 1

    # Return in day order
    return [schedule[d] for d in days_of_week]


# =========================
# API: LIST MARATHONS (DB)
# =========================
@app.get("/api/training/marathons")
# @jwt_required()
def list_marathons():
    # email = get_jwt_identity()
    # user = get_user_by_email(email)
    # if not user:
    #     return jsonify({"success": False, "message": "User not found"}), 404

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        cur.execute("""
            SELECT id, name, venue, city, country_code, event_date, race_categories
            FROM public.events
            WHERE is_deleted = false
              AND status = 'published'
            ORDER BY event_date ASC NULLS LAST, id ASC
        """)
        rows = cur.fetchall()
    finally:
        cur.close()
        conn.close()

    marathons = []
    for r in rows:
        if is_marathon_event(r):
            marathons.append({
                "id": r["id"],
                "name": r["name"],
                "venue": r.get("venue") or "",
                "city": r.get("city") or "",
                "country_code": r.get("country_code") or "",
                "event_date": r["event_date"].strftime("%Y-%m-%d") if r.get("event_date") else "",
                "terrain": infer_terrain_from_event(r),
            })

    return jsonify({"success": True, "marathons": marathons})


# =========================
# API: GENERATE PLAN (CALCULATED)
# =========================
@app.post("/api/training/generate")
@jwt_required()
def generate_plan():
    email = get_jwt_identity()
    user = get_user_by_email(email)
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    data = request.get_json(silent=True) or {}
    event_id = data.get("event_id")
    training_days = data.get("training_days")
    cross_training = data.get("cross_training")

    if not event_id:
        return jsonify({"success": False, "message": "event_id is required"}), 400

    # Defaults if omitted
    training_days = int(training_days) if training_days in [3, 4, 5, 6] else 5
    cross_training = (cross_training or "none").lower()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        cur.execute("""
            SELECT id, name, venue, city, country_code, event_date, race_categories
            FROM public.events
            WHERE id = %s
              AND is_deleted = false
              AND status = 'published'
            LIMIT 1
        """, (event_id,))
        ev = cur.fetchone()
    finally:
        cur.close()
        conn.close()

    if not ev or not is_marathon_event(ev):
        return jsonify({"success": False, "message": "Invalid marathon event"}), 400

    terrain = infer_terrain_from_event(ev)
    dtr = days_until_race(ev.get("event_date"))

    weekly_schedule = build_weekly_schedule(training_days, cross_training, terrain)
    progression = build_16_week_progression(training_days, cross_training, terrain)

    # Helpful metadata for UI
    meta = {
        "daysToRace": dtr,
        "trainingDays": training_days,
        "crossTraining": cross_training,
        "peakMileage": compute_peak_mileage(training_days, cross_training, terrain),
    }

    plan = {
        "event": {
            "id": ev["id"],
            "name": ev["name"],
            "venue": ev.get("venue") or "",
            "city": ev.get("city") or "",
            "country_code": ev.get("country_code") or "",
            "event_date": ev["event_date"].strftime("%Y-%m-%d") if ev.get("event_date") else "",
            "terrain": terrain,
        },
        "meta": meta,
        "weekly_schedule": weekly_schedule,
        "progression": progression,
    }

    return jsonify({"success": True, "plan": plan})


# =========================
# API: CHECK SAVED
# =========================
@app.get("/api/training/saved")
@jwt_required()
def get_saved():
    ensure_training_table()

    email = get_jwt_identity()
    user = get_user_by_email(email)
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        cur.execute("""
            SELECT *
            FROM public.training_plans
            WHERE user_id = %s
            LIMIT 1
        """, (user["id"],))
        row = cur.fetchone()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "exists": bool(row), "saved": row})


# =========================
# API: SAVE (UPSERT / overwrite)
# =========================
@app.post("/api/training/save")
@jwt_required()
def save_plan():
    ensure_training_table()

    email = get_jwt_identity()
    user = get_user_by_email(email)
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    payload = request.get_json(silent=True) or {}
    plan = payload.get("plan")
    if not plan:
        return jsonify({"success": False, "message": "plan is required"}), 400

    event = plan.get("event") or {}
    if not event.get("id"):
        return jsonify({"success": False, "message": "plan.event.id missing"}), 400

    training_days = (plan.get("meta") or {}).get("trainingDays")
    cross_training = (plan.get("meta") or {}).get("crossTraining")
    terrain = (event.get("terrain") or "mixed")

    weekly_schedule = plan.get("weekly_schedule") or []
    progression = plan.get("progression") or []

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("""
            INSERT INTO public.training_plans
                (user_id, event_id, training_days, cross_training, terrain, weekly_schedule, progression, created_at, updated_at)
            VALUES
                (%s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, NOW(), NOW())
            ON CONFLICT (user_id) DO UPDATE SET
                event_id = EXCLUDED.event_id,
                training_days = EXCLUDED.training_days,
                cross_training = EXCLUDED.cross_training,
                terrain = EXCLUDED.terrain,
                weekly_schedule = EXCLUDED.weekly_schedule,
                progression = EXCLUDED.progression,
                updated_at = NOW()
        """, (
            user["id"],
            event["id"],
            training_days,
            cross_training,
            terrain,
            psycopg2.extras.Json(weekly_schedule),
            psycopg2.extras.Json(progression),
        ))
        conn.commit()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "message": "Saved"})


# =========================
# API: DELETE SAVED
# =========================
@app.delete("/api/training/delete")
@jwt_required()
def delete_saved():
    ensure_training_table()

    email = get_jwt_identity()
    user = get_user_by_email(email)
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("DELETE FROM public.training_plans WHERE user_id = %s", (user["id"],))
        conn.commit()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "message": "Deleted"})


# =========================
# HEALTH CHECK
# =========================
@app.get("/health")
def health():
    return jsonify({"success": True, "message": "Training Plan backend running"})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=os.getenv("FLASK_DEBUG", "False") == "True")
