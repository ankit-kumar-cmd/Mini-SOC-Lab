import os
import sys
import sqlite3
import json

def test_file_structure():
    print("Step 1: Auditing file structure...")
    files = [
        'requirements.txt',
        'database.py',
        'log_generator.py',
        'detector.py',
        'main.py',
        'README.md',
        'static/style.css',
        'static/script.js',
        'templates/layout.html',
        'templates/login.html',
        'templates/overview.html',
        'templates/analytics.html',
        'templates/alerts.html',
        'templates/logs.html',
        'templates/reports.html',
        'templates/settings.html',
        'templates/pdf_report.html'
    ]
    
    missing_files = []
    for f in files:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), f)
        if not os.path.exists(path):
            missing_files.append(f)
            
    if missing_files:
        print(f"[-] Missing files detected: {missing_files}")
        return False
    print("[+] File structure verified: All files exist.")
    return True

def test_database_init():
    print("Step 2: Checking database schema and log generation...")
    # Import methods
    try:
        from database import init_db, DB_PATH
        from log_generator import check_and_generate_logs
        from detector import run_detection_rules
    except ImportError as e:
        print(f"[-] Import error: {e}")
        return False
        
    # Delete database if exists to test first-run behavior
    if os.path.exists(DB_PATH):
        try:
            os.remove(DB_PATH)
            print("[+] Removed old database file to trigger clean verification.")
        except Exception as e:
            print(f"[-] Failed to remove old database: {e}")
            
    # Run database schemas initialization
    try:
        init_db()
        print("[+] SQLite database schema generated successfully.")
    except Exception as e:
        print(f"[-] Database initialization failed: {e}")
        return False
        
    # Run logs generator
    try:
        check_and_generate_logs()
    except Exception as e:
        print(f"[-] Log generator failed: {e}")
        return False
        
    # Verify exactly 5000 logs are inserted
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    try:
        cursor.execute("SELECT COUNT(*) FROM logs")
        logs_count = cursor.fetchone()[0]
        if logs_count != 5000:
            print(f"[-] Log count mismatch: expected 5000, found {logs_count}")
            conn.close()
            return False
        print(f"[+] Exactly {logs_count} realistic logs verified in SQLite.")
    except Exception as e:
        print(f"[-] Failed to query logs count: {e}")
        conn.close()
        return False
        
    # Run threat rules engine detector
    try:
        alerts_count = run_detection_rules()
        print(f"[+] Threat detection engine completed. Created {alerts_count} alerts.")
    except Exception as e:
        print(f"[-] Rules detector failed: {e}")
        conn.close()
        return False
        
    # Verify alerts exist in DB
    try:
        cursor.execute("SELECT COUNT(*) FROM alerts")
        db_alerts_count = cursor.fetchone()[0]
        if db_alerts_count == 0:
            print("[-] No alerts found in alerts table.")
            conn.close()
            return False
        print(f"[+] Verified {db_alerts_count} alerts saved to alerts table.")
    except Exception as e:
        print(f"[-] Alerts DB query failed: {e}")
        conn.close()
        return False
        
    conn.close()
    
    # Check alerts.json exists and is structured properly
    alerts_json_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'alerts.json')
    if not os.path.exists(alerts_json_path):
        print("[-] alerts.json file was not created by the detector.")
        return False
        
    try:
        with open(alerts_json_path, 'r') as f:
            data = json.load(f)
            if not isinstance(data, list) or len(data) == 0:
                print("[-] alerts.json is empty or not formatted as a list.")
                return False
            print(f"[+] Verified alerts.json synced with {len(data)} entries.")
    except Exception as e:
        print(f"[-] Failed to read alerts.json: {e}")
        return False
        
    return True

if __name__ == '__main__':
    print("====================================================")
    print("MINI SOC LAB - AUTOMATED INTEGRATION VERIFIER")
    print("====================================================")
    
    struct_ok = test_file_structure()
    db_ok = test_database_init() if struct_ok else False
    
    print("----------------------------------------------------")
    if struct_ok and db_ok:
        print("[SUCCESS] All integration tests passed successfully!")
        sys.exit(0)
    else:
        print("[FAIL] Some integration checks encountered errors.")
        sys.exit(1)
