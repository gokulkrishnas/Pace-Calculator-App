from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import (
    JWTManager, create_access_token, jwt_required, get_jwt_identity
)
import psycopg2
import psycopg2.extras
import os
from datetime import timedelta
from flask_mail import Mail, Message
import secrets
import string


from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from flask_mail import Mail, Message

app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=7)


serializer = URLSafeTimedSerializer(app.config["JWT_SECRET_KEY"])
app.config["MAIL_SERVER"] = os.getenv("MAIL_SERVER")
app.config["MAIL_PORT"] = int(os.getenv("MAIL_PORT", 587))
app.config["MAIL_USE_TLS"] = os.getenv("MAIL_USE_TLS", "true").lower() == "true"
app.config["MAIL_USERNAME"] = os.getenv("MAIL_USERNAME")
app.config["MAIL_PASSWORD"] = os.getenv("MAIL_PASSWORD")
app.config["MAIL_DEFAULT_SENDER"] = os.getenv("MAIL_DEFAULT_SENDER")

mail = Mail(app)

bcrypt = Bcrypt(app)
jwt = JWTManager(app)
CORS(app, origins="*", supports_credentials=True)


# ============================================
#   RDS CONNECTION
# ============================================
def get_db():
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASS"),
        port=os.getenv("DB_PORT", 5432),
	sslmode="disable"
    )


# ============================================
#   SIGNUP
# ============================================
@app.post("/signup")
def signup():
    data = request.json

    required_fields = ["first_name", "last_name", "email", "password"]
    for f in required_fields:
        if f not in data or not data[f]:
            return jsonify({"success": False, "message": f"{f} is required"}), 400

    first_name = data["first_name"]
    last_name = data["last_name"]
    email = data["email"]
    password = data["password"]
    mobile = data.get("mobile")
    gender = data.get("gender")
    dob = data.get("dob")

    hashed_pw = bcrypt.generate_password_hash(password).decode("utf-8")

    conn = get_db()
    cur = conn.cursor()

    try:
        cur.execute("""
            INSERT INTO users_table 
            (first_name, last_name, email, password_hash, mobile, gender, dob, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, NOW())
        """, (first_name, last_name, email, hashed_pw, mobile, gender, dob))

        conn.commit()

        return jsonify({"success": True}), 200

    except psycopg2.errors.UniqueViolation:
        conn.rollback()
        return jsonify({"success": False, "message": "Email already exists"}), 409

    finally:
        cur.close()
        conn.close()


# ============================================
#   LOGIN
# ============================================
@app.post("/login")
def login():
    data = request.json
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({"success": False, "message": "Email and password required"}), 400

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    cur.execute("""
        SELECT id, first_name, last_name, email, password_hash 
        FROM users_table
        WHERE email = %s
    """, (email,))
    
    user = cur.fetchone()
    cur.close()
    conn.close()

    if not user:
        return jsonify({"success": False, "message": "Invalid email or password"}), 401

    stored_hash = user["password_hash"]

    if not bcrypt.check_password_hash(stored_hash, password):
        return jsonify({"success": False, "message": "Invalid email or password"}), 401

    # Create JWT with email as identity
    token = create_access_token(identity=email)

    return jsonify({
        "success": True,
        "access_token": token,
        "user": {
            "id": user["id"],
            "first_name": user["first_name"],
            "last_name": user["last_name"],
            "email": user["email"]
        }
    }), 200


# ============================================
#   AUTHENTICATED USER INFO
# ============================================
@app.get("/me")
@jwt_required()
def me():
    email = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    cur.execute("""
        SELECT id, first_name, last_name, email, mobile, gender, dob, user_role
        FROM users_table
        WHERE email = %s
    """, (email,))

    user = cur.fetchone()
    cur.close()
    conn.close()

    if not user:
        return jsonify({"success": False, "message": "User not found"}), 404

    return jsonify({
    "success": True,
    "user": {
        "id": user["id"],
        "first_name": user["first_name"],
        "last_name": user["last_name"],
        "email": user["email"],
        "mobile": user["mobile"],
        "gender": user["gender"],
        "dob": user["dob"],
        "role": user["user_role"]   # ✅ IMPORTANT
    }
    })


def parse_categories(pg_value):
    """
    Converts Postgres TEXT[] or string literal
    to UI labels: 42K, 21K, 10K, 5K
    """
    if not pg_value:
        return []

    # If psycopg2 already returns list
    if isinstance(pg_value, list):
        cats = [c.lower() for c in pg_value]
    else:
        # Handle "{marathon,10k}"
        s = str(pg_value).strip("{}")
        cats = [c.strip().lower().replace('"', '') for c in s.split(",")]

    out = []
    if "marathon" in cats:
        out.append("42K")
    if "half" in cats or "half marathon" in cats:
        out.append("21K")
    if "10k" in cats:
        out.append("10K")
    if "5k" in cats:
        out.append("5K")
    return out

# ============================================
#   EVENTS LIST (Public)
# ============================================
@app.get("/events")
def list_events():
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    cur.execute("""
        SELECT
            id,
            slug,
            name,
            venue,
            city,
            country_code,
            event_date,
            race_categories
        FROM public.events
        WHERE is_deleted = false
          AND status = 'published'
        ORDER BY id ASC
    """)

    rows = cur.fetchall()
    cur.close()
    conn.close()

    events = []
    index = 1

    for row in rows:
        events.append({
            "id": row["id"],
            "index": f"{index:02d}",
            "name": row["name"],
            "city": row["city"],
            "country": row["country_code"],
            "event_date": row["event_date"].strftime("%d %b %Y") if row["event_date"] else "",
            "categories": parse_categories(row["race_categories"])
        })
        index += 1

    return jsonify({
        "success": True,
        "events": events
    })

# ============================================
#  PASSWORD RESET
# ============================================
@app.post("/forgot-password")
def forgot_password():
    data = request.json
    email = data.get("email")

    if not email:
        # Always respond the same way for security.
        return jsonify({"message": "If the email exists, a reset link has been sent."})

    conn = get_db()
    cur = conn.cursor()

    cur.execute(
        "SELECT id FROM users_table WHERE email = %s",
        (email,)
    )
    user = cur.fetchone()
    cur.close()
    conn.close()

    if not user:
        print("EMAIL NOT FOUND IN DB")
        return jsonify({"message": "If the email exists, a reset link has been sent."})

    token = serializer.dumps(email, salt="password-reset")

    frontend_url = os.getenv("FRONTEND_URL", "http://group2-web.com3033.csee-systems.com").rstrip("/")
    reset_link = f"{frontend_url}/reset-password.html?token={token}"

    print("RESET URL:", reset_link)

    msg = Message(
        subject="Reset your password",
        recipients=[email],
        body=f"""
            Hello,

            You requested a password reset.

            Click the link below to set a new password:

            {reset_link}

            This link will expire in 30 minutes.

            If you did not request this, please ignore this email.

            — Pace Calculator Team
            """
    )

    try:
        print("ATTEMPTING TO SEND EMAIL...")
        mail.send(msg)
        print("EMAIL SENT SUCCESSFULLY")
        return jsonify({"message": "If the email exists, a reset link has been sent."})
    except Exception as e:
        print("EMAIL FAILED:", str(e))
        return jsonify({"success": False, "message": "Failed to send reset email."}), 500

# ============================================
#  RESET PASSWORD
# ============================================
@app.post("/reset-password")
def reset_password():
    data = request.json
    token = data.get("token")
    new_password = data.get("password")

    if not token or not new_password:
        return jsonify({"success": False, "message": "Invalid request"}), 400

    try:
        email = serializer.loads(
            token,
            salt="password-reset",
            max_age=1800  # 30 minutes
        )
    except SignatureExpired:
        return jsonify({"success": False, "message": "Reset link expired"}), 400
    except BadSignature:
        return jsonify({"success": False, "message": "Invalid reset link"}), 400

    hashed = bcrypt.generate_password_hash(new_password).decode("utf-8")

    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        "UPDATE users_table SET password_hash = %s WHERE email = %s",
        (hashed, email)
    )
    conn.commit()
    cur.close()
    conn.close()

    return jsonify({"success": True})




# ============================================
#   LOGOUT (Client-Side Only)
# ============================================
@app.get("/logout")
def logout():
    # Actual logout is handled client-side by removing JWT token
    return jsonify({"success": True})


# ============================================
#   HEALTH CHECK
# ============================================
@app.get("/")
def root():
    return jsonify({"message": "Backend is running"})


# ============================================
#   START SERVER
# ============================================
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
