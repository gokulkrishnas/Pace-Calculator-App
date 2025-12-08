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


app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=7)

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
        port=os.getenv("DB_PORT", 5432)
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
        SELECT id, first_name, last_name, email, mobile, gender, dob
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
            "dob": user["dob"]
        }
    })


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