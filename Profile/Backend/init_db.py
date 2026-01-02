# init_db.py - Updated version
import psycopg2
import os
from dotenv import load_dotenv
import time

def wait_for_db(max_retries=30, delay=2):
    """Wait for database to become available."""
    load_dotenv()
    
    for i in range(max_retries):
        try:
            conn = psycopg2.connect(
                host=os.getenv("DB_HOST"),
                dbname=os.getenv("DB_NAME"),
                user=os.getenv("DB_USER"),
                password=os.getenv("DB_PASSWORD"),
                port=os.getenv("DB_PORT", 5432)
            )
            conn.close()
            print("✅ Database is ready!")
            return True
        except psycopg2.OperationalError as e:
            if i < max_retries - 1:
                print(f"⏳ Waiting for database... (Attempt {i+1}/{max_retries})")
                time.sleep(delay)
            else:
                print(f"❌ Failed to connect to database: {e}")
                return False
    return False

def init_database():
    """Initialize database with required tables"""
    print("🔧 Initializing database...")
    
    if not wait_for_db():
        print("❌ Database not available, skipping initialization")
        return
    
    conn = None
    try:
        # Connect to database
        conn = psycopg2.connect(
            host=os.getenv("DB_HOST"),
            dbname=os.getenv("DB_NAME"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
            port=os.getenv("DB_PORT", 5432)
        )
        cur = conn.cursor()
        
        print("✅ Connected to database")
        
        # Read and execute the SQL file
        with open('database_schema.sql', 'r') as f:
            sql_commands = f.read()
        
        # Execute all commands
        cur.execute(sql_commands)
        
        # Insert some sample events if events table is empty
        cur.execute("SELECT COUNT(*) FROM events")
        event_count = cur.fetchone()[0]
        
        if event_count == 0:
            print(" Adding events...")
            cur.execute("""
                INSERT INTO events (slug, name, venue, city, country_code, event_date, race_categories) VALUES
                ('london-marathon-2024', 'London Marathon 2024', 'Greenwich Park', 'London', 'GB', '2024-04-21', '{"marathon"}'),
                ('berlin-marathon-2024', 'Berlin Marathon 2024', 'Brandenburg Gate', 'Berlin', 'DE', '2024-09-29', '{"marathon"}'),
                ('boston-marathon-2024', 'Boston Marathon 2024', 'Hopkinton', 'Boston', 'US', '2024-04-15', '{"marathon"}'),
                ('nyc-marathon-2024', 'New York City Marathon 2024', 'Staten Island', 'New York', 'US', '2024-11-03', '{"marathon"}'),
                ('tokyo-marathon-2024', 'Tokyo Marathon 2024', 'Tokyo Metropolitan', 'Tokyo', 'JP', '2024-03-03', '{"marathon"}'),
                ('chicago-marathon-2024', 'Chicago Marathon 2024', 'Grant Park', 'Chicago', 'US', '2024-10-13', '{"marathon"}')
                ON CONFLICT DO NOTHING;
            """)
        
        conn.commit()
        cur.close()
        print("✅ Database setup completed successfully!")
        
    except Exception as e:
        print(f"❌ Error setting up database: {e}")
        if conn:
            conn.rollback()
        raise e
    finally:
        if conn:
            conn.close()
        print(" Database initialization complete")

if __name__ == "__main__":
    init_database()