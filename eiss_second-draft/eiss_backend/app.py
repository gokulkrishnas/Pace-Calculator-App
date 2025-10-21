from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg
from psycopg_pool import ConnectionPool
from werkzeug.security import generate_password_hash, check_password_hash
import os

app = Flask(__name__)

# CORS Configuration - Update with your frontend domain
ALLOWED_ORIGINS = os.getenv('ALLOWED_ORIGINS', '*').split(',')
CORS(app, origins=ALLOWED_ORIGINS)

# Database connection from environment variable
DATABASE_URL = os.getenv('DATABASE_URL', 
    "postgresql://eiss_user:password123@eiss-project-db.chms2auquqh2.eu-north-1.rds.amazonaws.com:5432/eiss_db"
)

# Database connection pool
try:
    connection_pool = ConnectionPool(
        DATABASE_URL,
        min_size=2,
        max_size=10,
        kwargs={"autocommit": False}
    )
    print("✓ Database connection pool created successfully")
except Exception as e:
    print(f"✗ Error creating connection pool: {e}")
    connection_pool = None

@app.route('/')
def index():
    return jsonify({"message": "Flask backend is running!", "status": "healthy"}), 200

@app.route('/health')
def health():
    return jsonify({"status": "healthy"}), 200

@app.route('/signup', methods=['POST'])
def signup():
    conn = None
    cur = None
    try:
        data = request.get_json()
        print("Received signup data:", data)
        
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        email = data.get('email')
        password = data.get('password')
        mobile = data.get('mobile') or None
        gender = data.get('gender') or None
        dob = data.get('dob') or None
        
        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400
        
        if len(password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters'}), 400
        
        password_hash = generate_password_hash(password)
        
        conn = connection_pool.getconn()
        cur = conn.cursor()
        
        cur.execute("SELECT id FROM users_table WHERE email = %s", (email,))
        if cur.fetchone():
            return jsonify({'error': 'Email already registered'}), 409
        
        cur.execute("""
            INSERT INTO users_table (first_name, last_name, email, password_hash, mobile, gender, dob)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, created_at
        """, (first_name, last_name, email, password_hash, mobile, gender, dob))
        
        result = cur.fetchone()
        user_id = result[0]
        conn.commit()
        print(f"✓ User created with ID: {user_id}")
        
        return jsonify({'message': 'User created successfully', 'user_id': user_id}), 201
            
    except Exception as e:
        print(f"✗ Signup error: {e}")
        if conn:
            conn.rollback()
        return jsonify({'error': 'Internal server error'}), 500
        
    finally:
        if cur:
            cur.close()
        if conn:
            connection_pool.putconn(conn)

@app.route('/login', methods=['POST'])
def login():
    conn = None
    cur = None
    try:
        data = request.get_json()
        
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400
        
        conn = connection_pool.getconn()
        cur = conn.cursor()
        
        cur.execute("""
            SELECT id, first_name, last_name, email, password_hash
            FROM users_table WHERE email = %s
        """, (email,))
        
        user = cur.fetchone()
        
        if not user:
            return jsonify({'error': 'Invalid email or password'}), 401
        
        user_id, first_name, last_name, user_email, password_hash = user
        
        if not check_password_hash(password_hash, password):
            return jsonify({'error': 'Invalid email or password'}), 401
        
        print(f"✓ User {user_id} logged in successfully")
        
        return jsonify({
            'message': 'Login successful',
            'user': {
                'id': user_id,
                'first_name': first_name,
                'last_name': last_name,
                'email': user_email
            }
        }), 200
            
    except Exception as e:
        print(f"✗ Login error: {e}")
        return jsonify({'error': 'Internal server error'}), 500
        
    finally:
        if cur:
            cur.close()
        if conn:
            connection_pool.putconn(conn)

if __name__ == '__main__':
    # Only for local development
    app.run(debug=True, host='0.0.0.0', port=5000)
