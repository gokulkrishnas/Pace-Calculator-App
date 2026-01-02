# test_connection.py
import os
from dotenv import load_dotenv

load_dotenv()

print('=== Testing RDS Connection ===')
print(f'Host: {os.getenv("DB_HOST")}')
print(f'Database: {os.getenv("DB_NAME")}')
print(f'User: {os.getenv("DB_USER")}')

try:
    import psycopg2
    
    conn = psycopg2.connect(
        host=os.getenv('DB_HOST'),
        dbname=os.getenv('DB_NAME'),
        user=os.getenv('DB_USER'),
        password=os.getenv('DB_PASSWORD'),
        port=os.getenv('DB_PORT', 5432),
        connect_timeout=10
    )
    print('✅ Connection successful!')
    
    # Check what databases exist
    cur = conn.cursor()
    cur.execute('SELECT datname FROM pg_database WHERE datistemplate = false;')
    databases = cur.fetchall()
    print(f'\nAvailable databases:')
    for db in databases:
        print(f'  - {db[0]}')
    
    # Check tables in current database
    cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;")
    tables = cur.fetchall()
    print(f'\nTables in {os.getenv("DB_NAME")} database:')
    if tables:
        for table in tables:
            print(f'  - {table[0]}')
    else:
        print('  No tables found')
    
    conn.close()
    
except psycopg2.OperationalError as e:
    print(f'❌ Connection failed: {e}')
    print('\nPossible issues:')
    print('1. Wrong password')
    print('2. Security group blocks your IP')
    print('3. RDS instance not running')
except ImportError as e:
    print(f'❌ Missing psycopg2: {e}')
    print('Run: pip install psycopg2-binary')
except Exception as e:
    print(f'❌ Error: {type(e).__name__}: {e}')