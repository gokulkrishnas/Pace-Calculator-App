# setup_database.py - COMPLETE UPDATED VERSION
import psycopg2
import os
from dotenv import load_dotenv
import time

load_dotenv()

def wait_for_database(max_retries=30, delay=2):
    """Wait for database to become available."""
    print("⏳ Waiting for database connection...")
    
    for i in range(max_retries):
        try:
            # Try both DB_PASSWORD and DB_PASS for compatibility
            password = os.getenv("DB_PASSWORD") or os.getenv("DB_PASS")
            
            conn = psycopg2.connect(
                host=os.getenv("DB_HOST"),
                dbname=os.getenv("DB_NAME"),
                user=os.getenv("DB_USER"),
                password=password,
                port=os.getenv("DB_PORT", 5432),
                connect_timeout=5
            )
            conn.close()
            print("✅ Database connection successful!")
            return True
        except psycopg2.OperationalError as e:
            if i < max_retries - 1:
                print(f"⏳ Database not ready, retrying in {delay} seconds... ({i+1}/{max_retries})")
                time.sleep(delay)
            else:
                print(f"❌ Database connection failed: {e}")
                print("\nTroubleshooting tips:")
                print("1. Check if RDS instance is running")
                print("2. Verify security group allows inbound on port 5432")
                print("3. Check database credentials in .env file")
                return False
        except Exception as e:
            print(f"❌ Unexpected error: {e}")
            return False
    return False

def setup_database():
    try:
        # Wait for database to be available
        if not wait_for_database():
            print("Skipping database setup due to connection failure")
            return
        
        # Get password from either DB_PASSWORD or DB_PASS
        password = os.getenv("DB_PASSWORD") or os.getenv("DB_PASS")
        
        conn = psycopg2.connect(
            host=os.getenv("DB_HOST"),
            dbname=os.getenv("DB_NAME"),
            user=os.getenv("DB_USER"),
            password=password,
            port=os.getenv("DB_PORT", 5432)
        )
        
        print("✅ Connected to database successfully!")
        
        cur = conn.cursor()
        
        # Check if users_table exists
        cur.execute("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_name = 'users_table'
            );
        """)
        
        users_table_exists = cur.fetchone()[0]
        
        if not users_table_exists:
            print("❌ users_table does not exist!")
            print("Please run the initial database setup first.")
            
            # Optionally create users_table if it doesn't exist
            print("Creating users_table...")
            cur.execute("""
                CREATE TABLE users_table (
                    id SERIAL PRIMARY KEY,
                    first_name VARCHAR(100) NOT NULL,
                    last_name VARCHAR(100) NOT NULL,
                    email VARCHAR(255) UNIQUE NOT NULL,
                    password_hash VARCHAR(255) NOT NULL,
                    mobile VARCHAR(20),
                    gender VARCHAR(10),
                    dob DATE,
                    profile_picture BYTEA,
                    country_code VARCHAR(10),
                    user_role VARCHAR(20) DEFAULT 'user',
                    created_at TIMESTAMP DEFAULT NOW(),
                    updated_at TIMESTAMP DEFAULT NOW()
                );
            """)
            print("✅ Created users_table")
        
        # Read and execute database_setup.sql
        print("📦 Setting up database schema...")
        try:
            with open('database_setup.sql', 'r', encoding='utf-8') as f:
                sql_commands = f.read()
                cur.execute(sql_commands)
            print("✅ Database schema executed successfully")
        except FileNotFoundError:
            print("⚠️ database_setup.sql not found, running inline SQL...")
            # Fallback to inline SQL
            cur.execute("""
                -- Add missing columns to users_table (if they don't exist)
                ALTER TABLE users_table 
                ADD COLUMN IF NOT EXISTS profile_picture BYTEA,
                ADD COLUMN IF NOT EXISTS country_code VARCHAR(10),
                ADD COLUMN IF NOT EXISTS user_role VARCHAR(20) DEFAULT 'user',
                ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();

                -- Create race_history table
                CREATE TABLE IF NOT EXISTS race_history (
                    id SERIAL PRIMARY KEY,
                    user_id INTEGER REFERENCES users_table(id) ON DELETE CASCADE,
                    event_name VARCHAR(255) NOT NULL,
                    event_date DATE,
                    finish_time VARCHAR(50),
                    pace VARCHAR(20),
                    position VARCHAR(50),
                    notes TEXT,
                    created_at TIMESTAMP DEFAULT NOW()
                );

                -- Create achievements table
                CREATE TABLE IF NOT EXISTS achievements (
                    id SERIAL PRIMARY KEY,
                    title VARCHAR(100) NOT NULL,
                    description TEXT,
                    icon VARCHAR(50),
                    requirements TEXT
                );

                -- Create user_achievements table
                CREATE TABLE IF NOT EXISTS user_achievements (
                    user_id INTEGER REFERENCES users_table(id) ON DELETE CASCADE,
                    achievement_id INTEGER REFERENCES achievements(id) ON DELETE CASCADE,
                    unlocked_at TIMESTAMP DEFAULT NOW(),
                    PRIMARY KEY (user_id, achievement_id)
                );

                -- Insert sample achievements
                INSERT INTO achievements (title, description, icon, requirements) VALUES
                    ('First Run', 'Complete your first race', '🏃', 'Complete any race'),
                    ('5K Finisher', 'Complete a 5K race', '🏅', 'Finish a 5K race'),
                    ('10K Crusher', 'Complete a 10K race', '🔥', 'Finish a 10K race'),
                    ('Half Marathon', 'Finish a half marathon', '🏆', 'Complete a half marathon (21K)'),
                    ('Marathon Warrior', 'Complete a full marathon', '🦁', 'Finish a full marathon (42K)'),
                    ('Sub-4 Hour Marathon', 'Marathon under 4 hours', '⚡', 'Complete marathon in under 4 hours'),
                    ('1000 KM Club', 'Run total 1000 km', '🌍', 'Accumulate 1000km across all races'),
                    ('Pace Master', 'Average pace under 4:30', '👑', 'Maintain pace under 4:30/km'),
                    ('Streak King', '7 races in 7 days', '🔥', 'Complete 7 races in 7 consecutive days'),
                    ('Century', '100 races completed', '💯', 'Complete 100 races'),
                    ('Speed Demon', 'Pace under 3:30/km', '🚀', 'Achieve pace under 3:30/km'),
                    ('Consistent Runner', '50 races in a year', '⏰', 'Complete 50 races within 365 days')
                ON CONFLICT DO NOTHING;
            """)
            print("✅ Inline SQL executed successfully")
        
        # Verify tables were created
        cur.execute("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public' 
            ORDER BY table_name;
        """)
        
        tables = cur.fetchall()
        print("\n📊 Existing tables:")
        for table in tables:
            print(f"  - {table[0]}")
        
        # Count records
        cur.execute("SELECT COUNT(*) FROM users_table")
        user_count = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM achievements")
        achievement_count = cur.fetchone()[0]
        
        print(f"\n📈 Database statistics:")
        print(f"  - Users: {user_count}")
        print(f"  - Achievements: {achievement_count}")
        
        conn.commit()
        print("\n🎉 Database setup completed successfully!")
        
    except psycopg2.OperationalError as e:
        print(f"❌ Database connection failed: {e}")
        print("\nPlease check:")
        print("1. Your .env file has correct credentials")
        print("2. Your RDS instance is running")
        print("3. Security group allows your IP on port 5432")
    except psycopg2.Error as e:
        print(f"❌ Database error: {e}")
        print(f"Error details: {e.pgerror}")
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        if 'cur' in locals():
            cur.close()
        if 'conn' in locals():
            conn.close()

if __name__ == "__main__":
    print("=" * 50)
    print("   EISS PACE CALCULATOR - DATABASE SETUP")
    print("=" * 50)
    setup_database()