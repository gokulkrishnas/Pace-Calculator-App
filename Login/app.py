from flask import Flask, request, jsonify, session
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_mail import Mail, Message
from itsdangerous import URLSafeTimedSerializer
import sqlite3
import os

app = Flask(__name__)
app.secret_key = "super-secret-key"  # change in production

bcrypt = Bcrypt(app)
CORS(app, supports_credentials=True)

DB_FILE = "auth.db"

# ---------------------- DATABASE ----------------------
def init_db():
    if not os.path.exists(DB_FILE):
        conn = sqlite3.connect(DB_FILE)
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE login_details (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE,
                password TEXT,
                firstName TEXT,
                lastName TEXT
            )
        """)
        conn.commit()
        conn.close()

init_db()

def get_db():
    return sqlite3.connect(DB_FILE)


# ---------------------- EMAIL CONFIG ----------------------
app.config["MAIL_SERVER"] = "smtp.gmail.com"
app.config["MAIL_PORT"] = 587
app.config["MAIL_USE_TLS"] = True
app.config["MAIL_USERNAME"] = "YOUR_EMAIL@gmail.com"
app.config["MAIL_PASSWORD"] = "YOUR_APP_PASSWORD"
app.config["MAIL_DEFAULT_SENDER"] = "YOUR_EMAIL@gmail.com"

mail = Mail(app)
serializer = URLSafeTimedSerializer(app.secret_key)


# ---------------------- SIGNUP ----------------------
@app.post("/signup")
def signup():
    data = request.json
    email = data["email"]
    password = data["password"]
    first = data["firstName"]
    last = data["lastName"]

    hashed = bcrypt.generate_password_hash(password).decode("utf-8")

    conn = get_db()
    cursor = conn.cursor()

    try:
        cursor.execute(
            "INSERT INTO login_details (email, password, firstName, lastName) VALUES (?, ?, ?, ?)",
            (email, hashed, first, last)
        )
        conn.commit()
        return jsonify({"success": True})
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "message": "Email already exists"})
    finally:
        conn.close()


# ---------------------- LOGIN ----------------------
@app.post("/login")
def login():
    data = request.json
    email = data["email"]
    password = data["password"]

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM login_details WHERE email = ?", (email,))
    user = cursor.fetchone()
    conn.close()

    if not user:
        return jsonify({"success": False, "message": "User does not exist"})

    stored_hash = user[2]
    if not bcrypt.check_password_hash(stored_hash, password):
        return jsonify({"success": False, "message": "Invalid password"})

    session["user"] = email

    return jsonify({
        "success": True,
        "user": {
            "email": user[1],
            "firstName": user[3],
            "lastName": user[4]
        }
    })


# ---------------------- SESSION CHECK ----------------------
@app.get("/session")
def check_session():
    if "user" not in session:
        return jsonify({"loggedIn": False})

    email = session["user"]

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM login_details WHERE email = ?", (email,))
    user = cursor.fetchone()
    conn.close()

    return jsonify({
        "loggedIn": True,
        "user": {
            "email": user[1],
            "firstName": user[3],
            "lastName": user[4]
        }
    })


# ---------------------- LOGOUT ----------------------
@app.get("/logout")
def logout():
    session.pop("user", None)
    return jsonify({"success": True})


# ---------------------- USER DETAILS ----------------------
@app.get("/user-details")
def user_details():
    if "user" not in session:
        return jsonify({"success": False})

    email = session["user"]

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT firstName, lastName, email FROM login_details WHERE email = ?", (email,))
    row = cursor.fetchone()
    conn.close()

    return jsonify({
        "success": True,
        "user": {
            "firstName": row[0],
            "lastName": row[1],
            "email": row[2]
        }
    })


# ---------------------- FORGOT PASSWORD ----------------------
@app.post("/forgot-password")
def forgot_password():
    email = request.json["email"]

    token = serializer.dumps(email, salt="reset-password")

    reset_url = f"http://localhost:3000/reset-password.html?token={token}"

    msg = Message("Password Reset Request", recipients=[email])
    msg.body = f"Click to reset your password:\n{reset_url}"

    try:
        mail.send(msg)
        return jsonify({"success": True})
    except:
        return jsonify({"success": False, "message": "Failed to send email"})


# ---------------------- RESET PASSWORD ----------------------
@app.post("/reset-password")
def reset_password():
    token = request.json["token"]
    new_pass = request.json["password"]

    try:
        email = serializer.loads(token, salt="reset-password", max_age=3600)
    except:
        return jsonify({"success": False, "message": "Invalid or expired token"})

    hashed = bcrypt.generate_password_hash(new_pass).decode("utf-8")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE login_details SET password = ? WHERE email = ?", (hashed, email))
    conn.commit()
    conn.close()

    return jsonify({"success": True})
    

# ---------------------- START SERVER ----------------------
if __name__ == "__main__":
    app.run(debug=True, port=5000)