from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
from dotenv import load_dotenv
import psycopg2
import psycopg2.extras
import os
from datetime import date
from math import ceil

load_dotenv()

app = Flask(__name__)

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key")
jwt = JWTManager(app)

CORS(
    app,
    origins="*",
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "DELETE", "OPTIONS"],
)

def get_db():
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASS"),
        port=os.getenv("DB_PORT", 5432),
    )

def ensure_training_table():
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute(
            """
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
            """
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()

def get_user_by_email(email: str):
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
    try:
        cur.execute(
            """
            SELECT id, email, first_name, last_name
            FROM users_table
            WHERE email = %s
            LIMIT 1
            """,
            (email,),
        )
        return cur.fetchone()
    finally:
        cur.close()
        conn.close()

def parse_categories(pg_value):
    if not pg_value:
        return []
    if isinstance(pg_value, list):
        return [c.lower() for c in pg_value]
    s = str(pg_value).strip("{}")
    return [
        c.strip().lower().replace('"', "")
        for c in s.split(",")
        if c.strip()
    ]

def is_marathon_event(row):
    cats = parse_categories(row.get("race_categories"))
    return ("marathon" in cats) or ("42k" in cats) or ("42km" in cats)

def infer_terrain_from_event(row):
    name = (row.get("name") or "").lower()
    venue = (row.get("venue") or "").lower()
    city = (row.get("city") or "").lower()
    text = f"{name} {venue} {city}"

    if any(k in text for k in ["trail", "mount", "mountain"]):
        return "rocky"
    elif any(k in text for k in ["hill", "hilly"]):
        return "hilly"
    elif any(k in text for k in ["flat", "fast"]):
        return "flat"
    else:
        return "mixed"

def days_until_race(event_date):
    if not event_date:
        return None
    today = date.today()
    return (event_date - today).days

def compute_peak_mileage(training_days: int, cross: str, terrain: str) -> int:
    if training_days >= 6:
        peak = 60
    elif training_days == 5:
        peak = 50
    elif training_days == 4:
        peak = 42
    else:
        peak = 35

    cross = (cross or "none").lower()
    if cross == "high":
        peak -= 8
    elif cross == "moderate":
        peak -= 5
    elif cross == "low":
        peak -= 2

    if terrain == "hilly":
        peak -= 3

    return max(peak, 28)

def weekly_phase_indexed(num_weeks: int, week: int) -> str:
    if num_weeks <= 1:
        return "race"
    if num_weeks <= 3:
        if week < num_weeks:
            return "taper"
        return "race"

    base_weeks = max(1, int(round(num_weeks * 0.25)))
    build_weeks = max(1, int(round(num_weeks * 0.25)))
    peak_weeks = max(1, int(round(num_weeks * 0.25)))
    taper_weeks = max(1, num_weeks - (base_weeks + build_weeks + peak_weeks + 1))

    if taper_weeks < 1:
        taper_weeks = 1

    total_alloc = base_weeks + build_weeks + peak_weeks + taper_weeks + 1
    if total_alloc > num_weeks:
        overflow = total_alloc - num_weeks
        for bucket in ("peak", "build", "base"):
            if overflow <= 0:
                break
            if bucket == "peak" and peak_weeks > 1:
                take = min(overflow, peak_weeks - 1)
                peak_weeks -= take
                overflow -= take
            elif bucket == "build" and build_weeks > 1 and overflow > 0:
                take = min(overflow, build_weeks - 1)
                build_weeks -= take
                overflow -= take
            elif bucket == "base" and base_weeks > 1 and overflow > 0:
                take = min(overflow, base_weeks - 1)
                base_weeks -= take
                overflow -= take

        taper_weeks = max(1, num_weeks - (base_weeks + build_weeks + peak_weeks + 1))

    base_end = base_weeks
    build_end = base_end + build_weeks
    peak_end = build_end + peak_weeks
    taper_end = peak_end + taper_weeks
    race_week = num_weeks

    if week == race_week:
        return "race"
    if week <= base_end:
        return "base"
    if week <= build_end:
        return "build"
    if week <= peak_end:
        return "peak"
    if week <= taper_end:
        return "taper"
    return "taper" if week < race_week else "race"

def mileage_for_phase(phase: str, peak: int) -> int:
    if phase == "base":
        return int(round(peak * 0.60))
    if phase == "build":
        return int(round(peak * 0.80))
    if phase == "peak":
        return int(round(peak * 0.95))
    if phase == "taper":
        return int(round(peak * 0.65))
    if phase == "race":
        return 18
    return int(round(peak * 0.70))

def long_run_for_phase(phase: str, weekly_miles: int, is_race_week: bool) -> str:
    if is_race_week:
        return "RACE DAY"
    lr = int(round(weekly_miles * 0.38))
    lr = max(lr, 10)
    lr = min(lr, 22)
    if phase == "taper":
        lr = min(lr, 14)
    return f"{lr} miles"

def key_workout_for_phase(phase: str, terrain: str, is_race_week: bool) -> str:
    if is_race_week:
        return "26.2 miles"
    if phase == "base":
        return "Easy mileage + strides"
    if phase == "build":
        return "Tempo run" if terrain != "hilly" else "Hill repeats"
    if phase == "peak":
        return "Marathon pace blocks"
    if phase == "taper":
        return "Short tempo + easy"
    return "Easy mileage"

def focus_for_phase(phase: str, is_race_week: bool) -> str:
    if is_race_week:
        return "Race Week!"
    if phase == "base":
        return "Base Building"
    if phase == "build":
        return "Build Phase"
    if phase == "peak":
        return "Peak Training"
    if phase == "taper":
        return "Taper"
    return "Training"

def build_weekly_schedule(training_days: int, cross: str, terrain: str):
    days = training_days
    cross = (cross or "none").lower()

    if days >= 6:
        run_days = 6
    elif days == 5:
        run_days = 5
    elif days == 4:
        run_days = 4
    else:
        run_days = 3

    cross_sessions = 0
    if cross == "low":
        cross_sessions = 1
    elif cross == "moderate":
        cross_sessions = 2
    elif cross == "high":
        cross_sessions = 3

    quality_type = "Hill Repeats" if terrain == "hilly" else (
        "Intervals" if terrain == "flat" else "Tempo Run"
    )

    run_workouts = [
        {"type": "Long Run", "distance": "10–16 miles", "pace": "Easy", "details": "Endurance focus"},
        {"type": quality_type, "distance": "6–8 miles", "pace": "Moderate/Hard", "details": "Quality session"},
        {"type": "Easy Run", "distance": "4–6 miles", "pace": "Easy", "details": "Aerobic base"},
        {"type": "Recovery Run", "distance": "3–5 miles", "pace": "Easy", "details": "Very easy effort"},
        {"type": "Easy Run", "distance": "4–6 miles", "pace": "Easy", "details": "Aerobic base"},
        {"type": "Easy Run", "distance": "3–5 miles", "pace": "Easy", "details": "Short easy run"},
    ]

    days_of_week = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

    schedule = {
        d: {"day": d, "type": "Rest", "distance": "-", "pace": "-", "details": "Rest / mobility"}
        for d in days_of_week
    }

    schedule["Saturday"] = {"day": "Saturday", **run_workouts[0]}
    schedule["Thursday"] = {"day": "Thursday", **run_workouts[1]}

    remaining_run_slots = run_days - 2
    run_fill_days = ["Tuesday", "Sunday", "Monday", "Friday", "Wednesday"]
    idx = 2
    for d in run_fill_days:
        if remaining_run_slots <= 0:
            break
        if schedule[d]["type"] == "Rest":
            schedule[d] = {"day": d, **run_workouts[idx]}
            idx += 1
            remaining_run_slots -= 1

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
                "details": "Bike / swim / strength",
            }
            cross_sessions -= 1

    return [schedule[d] for d in days_of_week]

def build_dynamic_progression(training_days: int, cross: str, terrain: str, days_to_race: int):
    if days_to_race is None or days_to_race <= 0:
        num_weeks = 1
    else:
        num_weeks = max(1, ceil(days_to_race / 7))

    peak = compute_peak_mileage(training_days, cross, terrain)
    progression = []

    for week in range(1, num_weeks + 1):
        phase = weekly_phase_indexed(num_weeks, week)
        is_race_week = week == num_weeks
        weekly_miles = mileage_for_phase(phase, peak)
        progression.append(
            {
                "week": week,
                "focus": focus_for_phase(phase, is_race_week),
                "mileage": weekly_miles,
                "longRun": long_run_for_phase(phase, weekly_miles, is_race_week),
                "keyWorkout": key_workout_for_phase(phase, terrain, is_race_week),
            }
        )

    return progression

@app.get("/api/training/marathons")
@jwt_required()
def list_marathons():
    email = get_jwt_identity()
    user = get_user_by_email(email)
    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        cur.execute(
            """
            SELECT id, name, venue, city, country_code, event_date, race_categories
            FROM public.events
            WHERE is_deleted = false
              AND status = 'published'
              AND event_date >= CURRENT_DATE
            ORDER BY event_date ASC NULLS LAST, id ASC
            """
        )
        rows = cur.fetchall()
    finally:
        cur.close()
        conn.close()

    marathons = []
    for r in rows:
        if is_marathon_event(r):
            marathons.append(
                {
                    "id": r["id"],
                    "name": r["name"],
                    "venue": r.get("venue") or "",
                    "city": r.get("city") or "",
                    "country_code": r.get("country_code") or "",
                    "event_date": r["event_date"].strftime("%Y-%m-%d")
                    if r.get("event_date")
                    else "",
                    "terrain": infer_terrain_from_event(r),
                }
            )

    return jsonify({"success": True, "marathons": marathons})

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

    training_days = int(training_days) if training_days in [3, 4, 5, 6] else 5
    cross_training = (cross_training or "none").lower()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    try:
        cur.execute(
            """
            SELECT id, name, venue, city, country_code, event_date, race_categories
            FROM public.events
            WHERE id = %s
              AND is_deleted = false
              AND status = 'published'
            LIMIT 1
            """,
            (event_id,),
        )
        ev = cur.fetchone()
    finally:
        cur.close()
        conn.close()

    if not ev or not is_marathon_event(ev):
        return jsonify({"success": False, "message": "Invalid marathon event"}), 400

    if not ev.get("event_date"):
        return jsonify({"success": False, "message": "Event date missing"}), 400

    terrain = infer_terrain_from_event(ev)
    dtr = days_until_race(ev.get("event_date"))

    if dtr is None or dtr <= 0:
        return jsonify({"success": False, "message": "Event must be in the future"}), 400

    weekly_schedule = build_weekly_schedule(training_days, cross_training, terrain)
    progression = build_dynamic_progression(training_days, cross_training, terrain, dtr)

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
            "event_date": ev["event_date"].strftime("%Y-%m-%d")
            if ev.get("event_date")
            else "",
            "terrain": terrain,
        },
        "meta": meta,
        "weekly_schedule": weekly_schedule,
        "progression": progression,
    }

    return jsonify({"success": True, "plan": plan})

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
        cur.execute(
            """
            SELECT *
            FROM public.training_plans
            WHERE user_id = %s
            LIMIT 1
            """,
            (user["id"],),
        )
        row = cur.fetchone()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "exists": bool(row), "saved": row})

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
    terrain = event.get("terrain") or "mixed"

    weekly_schedule = plan.get("weekly_schedule") or []
    progression = plan.get("progression") or []

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute(
            """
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
            """,
            (
                user["id"],
                event["id"],
                training_days,
                cross_training,
                terrain,
                psycopg2.extras.Json(weekly_schedule),
                psycopg2.extras.Json(progression),
            ),
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "message": "Saved"})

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
        cur.execute(
            "DELETE FROM public.training_plans WHERE user_id = %s",
            (user["id"],),
        )
        conn.commit()
    finally:
        cur.close()
        conn.close()

    return jsonify({"success": True, "message": "Deleted"})

@app.get("/health")
def health():
    return jsonify({"success": True, "message": "Training Plan backend running"})

if __name__ == "__main__":
    ensure_training_table()
    app.run(host="0.0.0.0", port=5000, debug=True)
