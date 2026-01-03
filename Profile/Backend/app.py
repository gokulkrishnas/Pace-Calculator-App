from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager, jwt_required, get_jwt_identity
import psycopg2
import psycopg2.extras
import os
import base64
from datetime import datetime

app = Flask(__name__)

# =========================
# CONFIG
# =========================
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret")
app.config["JWT_ALGORITHM"] = "HS256"

jwt = JWTManager(app)

# Behind nginx, same-origin calls are typical, but keep CORS safe
CORS(
    app,
    resources={r"/*": {"origins": ["http://localhost", "http://127.0.0.1"]}},
    supports_credentials=True,
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
)

# =========================
# DB
# =========================
def get_db():
    password = os.getenv("DB_PASS") or os.getenv("DB_PASSWORD")
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=password,
        port=int(os.getenv("DB_PORT", "5432")),
    )

# =========================
# HELPERS
# =========================
def bytea_to_data_uri(bytea_data: bytes):
    """Convert PostgreSQL BYTEA -> data URI for <img src="...">"""
    if not bytea_data:
        return None
    try:
        # naive magic bytes detection
        if bytea_data[:2] == b"\xff\xd8":
            mime = "image/jpeg"
        elif bytea_data[:4] == b"\x89PNG":
            mime = "image/png"
        elif bytea_data[:4] == b"GIF8":
            mime = "image/gif"
        elif bytea_data[:4] == b"RIFF" and bytea_data[8:12] == b"WEBP":
            mime = "image/webp"
        else:
            mime = "image/jpeg"

        b64 = base64.b64encode(bytea_data).decode("utf-8")
        return f"data:{mime};base64,{b64}"
    except Exception:
        return None


def pace_seconds_to_str(pace_seconds):
    """Convert numeric seconds/km -> mm:ss"""
    if pace_seconds is None:
        return None
    try:
        pace_seconds = float(pace_seconds)
        m = int(pace_seconds // 60)
        s = int(round(pace_seconds % 60))
        return f"{m}:{s:02d}"
    except Exception:
        return None


def safe_date(val):
    if not val:
        return None
    if isinstance(val, (datetime, )):
        return val.strftime("%Y-%m-%d")
    try:
        return str(val)
    except Exception:
        return None

# =========================
# HEALTH
# =========================
@app.get("/")
def health():
    return jsonify({"success": True, "service": "profile-backend", "status": "healthy"}), 200


# ============================================================
#  PROFILE: GET current user profile (from users_table)
#  URL: GET /api/profile/me  -> (nginx) -> GET /me
# ============================================================
@app.get("/me")
@jwt_required()
def get_me():
    email = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    try:
        cur.execute(
            """
            SELECT
                id, first_name, last_name, email, mobile, gender, dob,
                created_at, updated_at, user_role, country_code, profile_picture
            FROM users_table
            WHERE email = %s
            """,
            (email,),
        )
        user = cur.fetchone()
        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404

        profile_picture = bytea_to_data_uri(user["profile_picture"]) if user["profile_picture"] else None

        return jsonify(
            {
                "success": True,
                "profile": {
                    "id": user["id"],
                    "first_name": user["first_name"],
                    "last_name": user["last_name"],
                    "email": user["email"],
                    "mobile": user["mobile"],
                    "gender": user["gender"],
                    "dob": user["dob"].strftime("%Y-%m-%d") if user["dob"] else None,
                    "country_code": user["country_code"],
                    "role": user["user_role"],
                    "created_at": user["created_at"].isoformat() if user["created_at"] else None,
                    "updated_at": user["updated_at"].isoformat() if user["updated_at"] else None,
                    "profile_picture": profile_picture,
                },
            }
        ), 200

    finally:
        cur.close()
        conn.close()


# ============================================================
#  PROFILE: UPDATE user profile
#  URL: PUT /api/profile/me -> PUT /me
#  Accepts: first_name, last_name, mobile, gender, dob, country_code
# ============================================================
@app.put("/me")
@jwt_required()
def update_me():
    email = get_jwt_identity()
    data = request.get_json(silent=True) or {}

    allowed = ["first_name", "last_name", "mobile", "gender", "dob", "country_code"]
    fields = []
    values = []

    for k in allowed:
        if k in data:
            # allow null / empty -> set NULL
            if data[k] is None or data[k] == "":
                fields.append(f"{k} = NULL")
            else:
                fields.append(f"{k} = %s")
                values.append(data[k])

    if not fields:
        return jsonify({"success": False, "message": "No fields to update"}), 400

    fields.append("updated_at = NOW()")

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute(
            f"""
            UPDATE users_table
            SET {", ".join(fields)}
            WHERE email = %s
            """,
            (*values, email),
        )
        conn.commit()

        if cur.rowcount == 0:
            return jsonify({"success": False, "message": "User not found"}), 404

        return jsonify({"success": True, "message": "Profile updated"}), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()


# ============================================================
#  PROFILE PICTURE: UPLOAD (multipart/form-data)
#  URL: POST /api/profile/picture -> POST /picture
#  field name: profile_picture
# ============================================================
@app.post("/picture")
@jwt_required()
def upload_picture():
    email = get_jwt_identity()

    if "profile_picture" not in request.files:
        return jsonify({"success": False, "message": "No file uploaded (profile_picture)"}), 400

    f = request.files["profile_picture"]
    if not f or f.filename == "":
        return jsonify({"success": False, "message": "No file selected"}), 400

    # basic validation
    allowed_ext = {"png", "jpg", "jpeg", "gif", "webp"}
    if "." not in f.filename:
        return jsonify({"success": False, "message": "Invalid file name"}), 400

    ext = f.filename.rsplit(".", 1)[1].lower()
    if ext not in allowed_ext:
        return jsonify({"success": False, "message": f"Invalid type. Allowed: {', '.join(sorted(allowed_ext))}"}), 400

    f.seek(0, 2)
    size = f.tell()
    f.seek(0)

    if size <= 0:
        return jsonify({"success": False, "message": "Empty file"}), 400
    if size > 5 * 1024 * 1024:
        return jsonify({"success": False, "message": "File too large (max 5MB)"}), 400

    file_data = f.read()

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            UPDATE users_table
            SET profile_picture = %s, updated_at = NOW()
            WHERE email = %s
            """,
            (file_data, email),
        )
        conn.commit()

        if cur.rowcount == 0:
            return jsonify({"success": False, "message": "User not found"}), 404

        return jsonify(
            {
                "success": True,
                "message": "Profile picture updated",
                "profile_picture": bytea_to_data_uri(file_data),
            }
        ), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()


# ============================================================
#  PROFILE PICTURE: REMOVE
#  URL: DELETE /api/profile/picture -> DELETE /picture
# ============================================================
@app.delete("/picture")
@jwt_required()
def delete_picture():
    email = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute(
            """
            UPDATE users_table
            SET profile_picture = NULL, updated_at = NOW()
            WHERE email = %s
            """,
            (email,),
        )
        conn.commit()

        if cur.rowcount == 0:
            return jsonify({"success": False, "message": "User not found"}), 404

        return jsonify({"success": True, "message": "Profile picture removed"}), 200

    except Exception as e:
        conn.rollback()
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()


# ============================================================
#  PACE HISTORY (Race History) from pace_calculations
#  URL: GET /api/profile/pace-history -> GET /pace-history
#  Optional query: ?limit=20
# ============================================================
@app.get("/pace-history")
@jwt_required()
def pace_history():
    email = get_jwt_identity()
    limit = request.args.get("limit", "20")

    try:
        limit = int(limit)
        if limit < 1 or limit > 200:
            limit = 20
    except Exception:
        limit = 20

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    try:
        # Find user_id (preferred) then query by user_id OR email fallback
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        u = cur.fetchone()
        user_id = u["id"] if u else None

        if user_id:
            cur.execute(
                """
                SELECT
                    id, event_id, race_category,
                    prev_event_name, prev_distance_km, prev_time_seconds,
                    predicted_total_seconds, predicted_total_time,
                    avg_pace_seconds_per_km, avg_pace_str,
                    distance_km, temperature_c, weather_summary, weather_factor,
                    total_elev_up_m, total_elev_down_m,
                    created_at
                FROM pace_calculations
                WHERE user_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (user_id, limit),
            )
        else:
            # fallback if user_id isn't set by older entries
            cur.execute(
                """
                SELECT
                    id, event_id, race_category,
                    prev_event_name, prev_distance_km, prev_time_seconds,
                    predicted_total_seconds, predicted_total_time,
                    avg_pace_seconds_per_km, avg_pace_str,
                    distance_km, temperature_c, weather_summary, weather_factor,
                    total_elev_up_m, total_elev_down_m,
                    created_at
                FROM pace_calculations
                WHERE user_email = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (email, limit),
            )

        rows = cur.fetchall() or []

        return jsonify(
            {
                "success": True,
                "count": len(rows),
                "items": [
                    {
                        "id": r["id"],
                        "event_id": r["event_id"],
                        "race_category": r["race_category"],
                        "prev_event_name": r["prev_event_name"],
                        "prev_distance_km": float(r["prev_distance_km"]) if r["prev_distance_km"] is not None else None,
                        "prev_time_seconds": r["prev_time_seconds"],
                        "predicted_total_seconds": r["predicted_total_seconds"],
                        "predicted_total_time": r["predicted_total_time"],
                        "avg_pace_seconds_per_km": float(r["avg_pace_seconds_per_km"]) if r["avg_pace_seconds_per_km"] is not None else None,
                        "avg_pace_str": r["avg_pace_str"] or pace_seconds_to_str(r["avg_pace_seconds_per_km"]),
                        "distance_km": float(r["distance_km"]) if r["distance_km"] is not None else None,
                        "temperature_c": float(r["temperature_c"]) if r["temperature_c"] is not None else None,
                        "weather_summary": r["weather_summary"],
                        "weather_factor": float(r["weather_factor"]) if r["weather_factor"] is not None else None,
                        "total_elev_up_m": r["total_elev_up_m"],
                        "total_elev_down_m": r["total_elev_down_m"],
                        "created_at": r["created_at"].isoformat() if r["created_at"] else None,
                    }
                    for r in rows
                ],
            }
        ), 200

    finally:
        cur.close()
        conn.close()


# ============================================================
#  PACE STATS (total calculations + best pace + avg pace)
#  URL: GET /api/profile/pace-stats -> GET /pace-stats
# ============================================================
@app.get("/pace-stats")
@jwt_required()
def pace_stats():
    email = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    try:
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        u = cur.fetchone()
        user_id = u["id"] if u else None

        if user_id:
            cur.execute(
                """
                SELECT
                    COUNT(*) AS total,
                    MIN(avg_pace_seconds_per_km) AS best_pace_sec,
                    AVG(avg_pace_seconds_per_km) AS avg_pace_sec
                FROM pace_calculations
                WHERE user_id = %s
                """,
                (user_id,),
            )
        else:
            cur.execute(
                """
                SELECT
                    COUNT(*) AS total,
                    MIN(avg_pace_seconds_per_km) AS best_pace_sec,
                    AVG(avg_pace_seconds_per_km) AS avg_pace_sec
                FROM pace_calculations
                WHERE user_email = %s
                """,
                (email,),
            )

        row = cur.fetchone() or {}
        return jsonify(
            {
                "success": True,
                "total": int(row["total"]) if row.get("total") is not None else 0,
                "best_pace": pace_seconds_to_str(row.get("best_pace_sec")),
                "avg_pace": pace_seconds_to_str(row.get("avg_pace_sec")),
            }
        ), 200

    finally:
        cur.close()
        conn.close()


# =========================
# ERROR
# =========================
@app.errorhandler(404)
def not_found(e):
    return jsonify({"success": False, "message": "Endpoint not found"}), 404


if __name__ == "__main__":
    # Container listens on 5000 (expose 5000)
    app.run(host="0.0.0.0", port=5000, debug=os.getenv("FLASK_DEBUG", "False").lower() == "true")
