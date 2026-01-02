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
import base64
import uuid
import re

app = Flask(__name__)
app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY", "super-secret-key")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(days=7)

bcrypt = Bcrypt(app)
jwt = JWTManager(app)

# ✅ FIXED: CORS Configuration
CORS(app, 
     origins=["http://localhost", "http://localhost:80", "http://127.0.0.1"],
     supports_credentials=True,
     allow_headers=["Content-Type", "Authorization"],
     methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"])

# ============================================
#   HELPER FUNCTIONS
# ============================================

def convert_bytea_to_base64(bytea_data):
    """✅ NEW: Convert PostgreSQL BYTEA to base64 data URI with proper MIME type detection"""
    if not bytea_data:
        return None
    try:
        # Detect image type from magic bytes
        if bytea_data[:2] == b'\xff\xd8':
            mime = 'image/jpeg'
        elif bytea_data[:4] == b'\x89PNG':
            mime = 'image/png'
        elif bytea_data[:4] == b'GIF8':
            mime = 'image/gif'
        elif bytea_data[:4] == b'RIFF' and bytea_data[8:12] == b'WEBP':
            mime = 'image/webp'
        else:
            mime = 'image/jpeg'  # Default fallback
        
        base64_data = base64.b64encode(bytea_data).decode('utf-8')
        return f"data:{mime};base64,{base64_data}"
    except Exception as e:
        print(f"Error converting image to base64: {e}")
        return None

# ============================================
#   RDS CONNECTION
# ============================================
def get_db():
    password = os.getenv("DB_PASSWORD") or os.getenv("DB_PASS")
    return psycopg2.connect(
        host=os.getenv("DB_HOST"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=password,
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
#   GET USER PROFILE
# ============================================
@app.get("/profile")
@jwt_required()
def get_profile():
    email = get_jwt_identity()

    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    try:
        # Get user data
        cur.execute("""
            SELECT id, first_name, last_name, email, mobile, gender, dob, 
                   profile_picture, country_code, created_at, user_role
            FROM users_table
            WHERE email = %s
        """, (email,))

        user = cur.fetchone()
        
        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404

        # Get race history
        cur.execute("""
            SELECT id, event_name, event_date, finish_time, pace, position, notes, created_at
            FROM race_history
            WHERE user_id = %s
            ORDER BY event_date DESC
        """, (user['id'],))
        
        races = cur.fetchall()
        
        # Get achievements
        cur.execute("""
            SELECT achievement_id, unlocked_at
            FROM user_achievements
            WHERE user_id = %s
        """, (user['id'],))
        
        achievements = cur.fetchall()
        
        # Calculate stats
        total_races = len(races)
        best_pace = None
        avg_pace = None
        
        if races:
            pace_seconds = []
            for race in races:
                if race['pace']:
                    try:
                        min_sec = race['pace'].split(':')
                        if len(min_sec) == 2:
                            min_val, sec_val = map(int, min_sec)
                            pace_seconds.append(min_val * 60 + sec_val)
                    except:
                        continue
            
            if pace_seconds:
                best_pace_seconds = min(pace_seconds)
                best_pace = f"{best_pace_seconds // 60}:{best_pace_seconds % 60:02d}"
                
                avg_seconds = sum(pace_seconds) // len(pace_seconds)
                avg_pace = f"{avg_seconds // 60}:{avg_seconds % 60:02d}"
        
        # ✅ FIXED: Convert profile picture to base64
        profile_picture_data = convert_bytea_to_base64(user['profile_picture']) if user['profile_picture'] else None
        
        # Format response
        profile_data = {
            "success": True,
            "profile": {
                "id": user['id'],
                "first_name": user['first_name'],
                "last_name": user['last_name'],
                "email": user['email'],
                "mobile": user['mobile'],
                "gender": user['gender'],
                "dob": user['dob'].strftime("%Y-%m-%d") if user['dob'] else None,
                "country_code": user['country_code'],
                "profile_picture": profile_picture_data,  # ✅ FIXED: Now returns base64 data URI
                "joined_date": user['created_at'].strftime("%Y-%m-%d"),
                "role": user['user_role']
            },
            "stats": {
                "total_races": total_races,
                "best_pace": best_pace,
                "average_pace": avg_pace,
                "achievements_count": len(achievements)
            },
            "race_history": [
                {
                    "id": race['id'],
                    "event_name": race['event_name'],
                    "date": race['event_date'].strftime("%Y-%m-%d") if race['event_date'] else None,
                    "finish_time": race['finish_time'],
                    "pace": race['pace'],
                    "position": race['position'],
                    "notes": race['notes']
                } for race in races
            ]
        }
        
        return jsonify(profile_data), 200
        
    except Exception as e:
        print(f"Error in get_profile: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   UPDATE USER PROFILE
# ============================================
@app.put("/profile")
@jwt_required()
def update_profile():
    email = get_jwt_identity()
    data = request.json
    
    conn = get_db()
    cur = conn.cursor()
    
    try:
        # Get user id
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        user = cur.fetchone()
        
        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404
        
        user_id = user[0]
        
        # Build update query dynamically
        update_fields = []
        update_values = []
        
        allowed_fields = ['first_name', 'last_name', 'mobile', 'gender', 'dob', 'country_code']
        
        for field in allowed_fields:
            if field in data and data[field] is not None:
                if data[field] == "":
                    update_fields.append(f"{field} = NULL")
                else:
                    update_fields.append(f"{field} = %s")
                    update_values.append(data[field])
        
        if not update_fields:
            return jsonify({"success": False, "message": "No fields to update"}), 400
        
        update_fields.append("updated_at = NOW()")
        
        query = f"""
            UPDATE users_table 
            SET {', '.join(update_fields)}
            WHERE id = %s
        """
        
        cur.execute(query, update_values + [user_id])
        conn.commit()
        
        return jsonify({"success": True, "message": "Profile updated successfully"}), 200
        
    except Exception as e:
        conn.rollback()
        print(f"Error in update_profile: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   UPLOAD PROFILE PICTURE
# ============================================
@app.post("/profile/picture")
@jwt_required()
def upload_profile_picture():
    email = get_jwt_identity()
    
    if 'profile_picture' not in request.files:
        return jsonify({"success": False, "message": "No file uploaded"}), 400
    
    file = request.files['profile_picture']
    
    if file.filename == '':
        return jsonify({"success": False, "message": "No file selected"}), 400
    
    # ✅ ENHANCED: Strict file validation
    allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
    if '.' not in file.filename:
        return jsonify({"success": False, "message": "Invalid file type"}), 400
        
    ext = file.filename.rsplit('.', 1)[1].lower()
    if ext not in allowed_extensions:
        return jsonify({"success": False, "message": f"Invalid file type. Allowed: {', '.join(allowed_extensions)}"}), 400
    
    # Check file size (5MB limit)
    file.seek(0, 2)
    file_size = file.tell()
    file.seek(0)
    
    if file_size > 5 * 1024 * 1024:
        return jsonify({"success": False, "message": "File too large (max 5MB)"}), 400
    
    if file_size == 0:
        return jsonify({"success": False, "message": "File is empty"}), 400
    
    # Read file as binary
    file_data = file.read()
    
    # Validate it's actually an image
    try:
        # Check magic bytes
        if not (file_data[:2] == b'\xff\xd8' or  # JPEG
                file_data[:4] == b'\x89PNG' or    # PNG
                file_data[:4] == b'GIF8' or       # GIF
                (file_data[:4] == b'RIFF' and file_data[8:12] == b'WEBP')):  # WEBP
            return jsonify({"success": False, "message": "File is not a valid image"}), 400
    except:
        return jsonify({"success": False, "message": "Invalid file format"}), 400
    
    conn = get_db()
    cur = conn.cursor()
    
    try:
        cur.execute("""
            UPDATE users_table 
            SET profile_picture = %s, updated_at = NOW()
            WHERE email = %s
            RETURNING id
        """, (file_data, email))
        
        conn.commit()
        
        if cur.rowcount == 0:
            return jsonify({"success": False, "message": "User not found"}), 404
        
        # ✅ FIXED: Return proper base64 data URI
        profile_picture_uri = convert_bytea_to_base64(file_data)
        
        return jsonify({
            "success": True, 
            "message": "Profile picture uploaded successfully",
            "profile_picture": profile_picture_uri
        }), 200
        
    except Exception as e:
        conn.rollback()
        print(f"Error uploading profile picture: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   REMOVE PROFILE PICTURE
# ============================================
@app.delete("/profile/picture")
@jwt_required()
def remove_profile_picture():
    email = get_jwt_identity()
    
    conn = get_db()
    cur = conn.cursor()
    
    try:
        cur.execute("""
            UPDATE users_table 
            SET profile_picture = NULL, updated_at = NOW()
            WHERE email = %s
            RETURNING id
        """, (email,))
        
        conn.commit()
        
        if cur.rowcount == 0:
            return jsonify({"success": False, "message": "User not found"}), 404
        
        return jsonify({"success": True, "message": "Profile picture removed successfully"}), 200
        
    except Exception as e:
        conn.rollback()
        print(f"Error removing profile picture: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   GET PROFILE PICTURE
# ============================================
@app.get("/profile/picture")
@jwt_required()
def get_profile_picture():
    email = get_jwt_identity()
    
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
    
    try:
        cur.execute("""
            SELECT profile_picture FROM users_table WHERE email = %s
        """, (email,))
        
        result = cur.fetchone()
        
        if not result or not result['profile_picture']:
            return jsonify({"success": False, "message": "No profile picture found"}), 404
        
        # ✅ FIXED: Use helper function for consistent base64 conversion
        profile_picture_uri = convert_bytea_to_base64(result['profile_picture'])
        
        if not profile_picture_uri:
            return jsonify({"success": False, "message": "Failed to process image"}), 500
        
        return jsonify({
            "success": True,
            "profile_picture": profile_picture_uri
        }), 200
        
    except Exception as e:
        print(f"Error getting profile picture: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   ADD RACE TO HISTORY
# ============================================
@app.post("/profile/races")
@jwt_required()
def add_race():
    email = get_jwt_identity()
    data = request.json
    
    required_fields = ['event_name', 'event_date', 'finish_time']
    for field in required_fields:
        if field not in data:
            return jsonify({"success": False, "message": f"{field} is required"}), 400
    
    conn = get_db()
    cur = conn.cursor()
    
    try:
        # Get user id
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        user = cur.fetchone()
        
        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404
        
        user_id = user[0]
        
        # Insert race
        cur.execute("""
            INSERT INTO race_history 
            (user_id, event_name, event_date, finish_time, pace, position, notes, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, NOW())
            RETURNING id
        """, (
            user_id,
            data['event_name'],
            data['event_date'],
            data['finish_time'],
            data.get('pace'),
            data.get('position'),
            data.get('notes')
        ))
        
        conn.commit()
        race_id = cur.fetchone()[0]
        
        return jsonify({
            "success": True, 
            "message": "Race added successfully",
            "race_id": race_id
        }), 201
        
    except Exception as e:
        conn.rollback()
        print(f"Error adding race: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

# ============================================
#   GET USER ACHIEVEMENTS
# ============================================
@app.get("/profile/achievements")
@jwt_required()
def get_achievements():
    email = get_jwt_identity()
    
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)
    
    try:
        # Get user id
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        user = cur.fetchone()
        
        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404
        
        user_id = user['id']
        
        # Get unlocked achievements
        cur.execute("""
            SELECT a.id, a.title, a.description, a.icon, a.requirements, ua.unlocked_at
            FROM achievements a
            JOIN user_achievements ua ON a.id = ua.achievement_id
            WHERE ua.user_id = %s
            ORDER BY ua.unlocked_at DESC
        """, (user_id,))
        
        unlocked = cur.fetchall()
        
        # Get all achievements
        cur.execute("""
            SELECT id, title, description, icon, requirements
            FROM achievements
            ORDER BY id ASC
        """)
        
        all_achievements = cur.fetchall()
        
        unlocked_ids = {a['id'] for a in unlocked}
        
        achievements_list = []
        for achievement in all_achievements:
            is_unlocked = achievement['id'] in unlocked_ids
            unlocked_info = None
            
            if is_unlocked:
                for u in unlocked:
                    if u['id'] == achievement['id']:
                        unlocked_info = {
                            "unlocked_at": u['unlocked_at'].strftime("%Y-%m-%d") if u['unlocked_at'] else None
                        }
                        break
            
            achievements_list.append({
                "id": achievement['id'],
                "title": achievement['title'],
                "description": achievement['description'],
                "icon": achievement['icon'],
                "requirements": achievement['requirements'],
                "unlocked": is_unlocked,
                "unlocked_info": unlocked_info
            })
        
        return jsonify({
            "success": True,
            "achievements": achievements_list
        }), 200
        
    except Exception as e:
        print(f"Error getting achievements: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        cur.close()
        conn.close()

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
            "role": user["user_role"]
        }
    })

# ============================================
#   EVENTS LIST
# ============================================
@app.get("/events")
def list_events():
    conn = get_db()
    cur = conn.cursor(cursor_factory=psycopg2.extras.DictCursor)

    cur.execute("""
        SELECT
            id, slug, name, venue, city, country_code,
            event_date, race_categories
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

def parse_categories(pg_value):
    """Convert Postgres TEXT[] to UI labels"""
    if not pg_value:
        return []

    if isinstance(pg_value, list):
        cats = [c.lower() for c in pg_value]
    else:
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
#   LOGOUT
# ============================================
@app.get("/logout")
def logout():
    return jsonify({"success": True})

# ============================================
#   HEALTH CHECK
# ============================================
@app.get("/")
def root():
    return jsonify({"message": "Backend is running", "status": "healthy"})

# ============================================
#   ERROR HANDLERS
# ============================================
@app.errorhandler(404)
def not_found(e):
    return jsonify({"success": False, "message": "Endpoint not found"}), 404

@app.errorhandler(500)
def internal_error(e):
    return jsonify({"success": False, "message": "Internal server error"}), 500

# ============================================
#   START SERVER
# ============================================
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)