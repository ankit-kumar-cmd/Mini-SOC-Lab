import sqlite3
import json
import os
import random
from datetime import datetime
from database import get_db

ALERTS_JSON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'alerts.json')

def run_detection_rules():
    """Runs the threat detection rules on the logs table and updates the alerts database and json file."""
    conn = get_db()
    cursor = conn.cursor()
    
    # First clear the alerts table to prevent duplicates during re-runs
    cursor.execute("DELETE FROM alerts")
    conn.commit()
    
    # Fetch all logs
    cursor.execute("SELECT id, timestamp, username, ip_address, event_type, status, details FROM logs ORDER BY timestamp ASC")
    logs = cursor.fetchall()
    
    alerts_to_insert = []
    
    # Structures for stateful rules (Brute force and login attempts)
    ip_failed_logins = {} # ip -> list of timestamps
    ip_total_logins = {}  # ip -> list of timestamps
    
    # Structures for aggregation to avoid flooding (1 alert per IP + alert_type per day)
    aggregated_alerts = {} # (ip, alert_type, date_str) -> alert dict
    
    for log in logs:
        log_id = log['id']
        ts_str = log['timestamp']
        username = log['username']
        ip = log['ip_address']
        event_type = log['event_type']
        status = log['status']
        details = log['details']
        
        # Parse timestamp
        try:
            ts_dt = datetime.strptime(ts_str, '%Y-%m-%d %H:%M:%S')
        except ValueError:
            continue
            
        date_str = ts_str.split(' ')[0]
        hour = ts_dt.hour
        
        # Track login attempts for Brute Force rules
        if event_type in ('LOGIN_SUCCESS', 'LOGIN_FAILED'):
            # Rule 2: Track total login attempts
            if ip not in ip_total_logins:
                ip_total_logins[ip] = []
            ip_total_logins[ip].append(ts_dt)
            
            # Check Rule 2: More than 20 login attempts
            if len(ip_total_logins[ip]) == 21:
                key = (ip, 'Brute Force Attack (Critical)', date_str)
                if key not in aggregated_alerts:
                    aggregated_alerts[key] = {
                        'timestamp': ts_str,
                        'severity': 'CRITICAL',
                        'alert_type': 'Brute Force Attack',
                        'ip_address': ip,
                        'description': f"Critical alert: Excessive login attempts (>20) detected from source IP."
                    }
            
            # Rule 1: Track failed logins
            if event_type == 'LOGIN_FAILED':
                if ip not in ip_failed_logins:
                    ip_failed_logins[ip] = []
                ip_failed_logins[ip].append(ts_dt)
                
                # Check Rule 1: More than 5 failed logins
                if len(ip_failed_logins[ip]) == 6:
                    key = (ip, 'Brute Force Attack (High)', date_str)
                    if key not in aggregated_alerts:
                        aggregated_alerts[key] = {
                            'timestamp': ts_str,
                            'severity': 'HIGH',
                            'alert_type': 'Brute Force Attack',
                            'ip_address': ip,
                            'description': f"Multiple failed login attempts (>5) detected for user {username}."
                        }
            
            # Rule 3: Login between midnight and 5AM
            if 0 <= hour < 5:
                key = (ip, 'Suspicious Login (Night)', date_str)
                if key not in aggregated_alerts:
                    aggregated_alerts[key] = {
                        'timestamp': ts_str,
                        'severity': 'MEDIUM',
                        'alert_type': 'Suspicious Login',
                        'ip_address': ip,
                        'description': f"Late-night login attempt detected between 12 AM and 5 AM by user {username}."
                    }
        
        # Rule 4: Port Scan
        if event_type == 'PORT_SCAN':
            key = (ip, 'Port Scan', date_str)
            if key not in aggregated_alerts:
                aggregated_alerts[key] = {
                    'timestamp': ts_str,
                    'severity': 'HIGH',
                    'alert_type': 'Port Scan Detected',
                    'ip_address': ip,
                    'description': "High volume firewall port scan detected from source IP."
                }
                
        # Rule 5: Malware Activity
        if event_type == 'MALWARE_ACTIVITY':
            # For malware, we might want multiple alerts if there are different hashes or processes,
            # but for presentation, we can group by hour
            hour_str = ts_str.split(':')[0] # YYYY-MM-DD HH
            key = (ip, 'Malware Activity', hour_str)
            if key not in aggregated_alerts:
                aggregated_alerts[key] = {
                    'timestamp': ts_str,
                    'severity': 'CRITICAL',
                    'alert_type': 'Malware Activity',
                    'ip_address': ip,
                    'description': f"Critical alert: {details}"
                }
                
        # Rule 6: Privilege Escalation
        if event_type == 'PRIVILEGE_ESCALATION':
            key = (ip, 'Privilege Escalation', date_str)
            if key not in aggregated_alerts:
                aggregated_alerts[key] = {
                    'timestamp': ts_str,
                    'severity': 'HIGH',
                    'alert_type': 'Privilege Escalation',
                    'ip_address': ip,
                    'description': f"High privilege escalation attempt detected: {details}"
                }
                
        # Rule 7: Suspicious Login
        if event_type == 'SUSPICIOUS_LOGIN':
            key = (ip, 'Suspicious Login (General)', date_str)
            if key not in aggregated_alerts:
                aggregated_alerts[key] = {
                    'timestamp': ts_str,
                    'severity': 'MEDIUM',
                    'alert_type': 'Suspicious Login',
                    'ip_address': ip,
                    'description': f"Suspicious login activity: {details}"
                }

    # Flatten aggregated alerts and sort by timestamp
    flat_alerts = list(aggregated_alerts.values())
    flat_alerts.sort(key=lambda x: x['timestamp'])
    
    # Insert alerts into database with distributed statuses
    # Let's distribute status: 50% New, 30% Investigating, 20% Closed
    statuses = ['New', 'Investigating', 'Closed']
    weights = [0.50, 0.30, 0.20]
    
    alert_records = []
    for alert in flat_alerts:
        status = random.choices(statuses, weights=weights)[0]
        alert_records.append((
            alert['timestamp'],
            alert['severity'],
            alert['alert_type'],
            alert['ip_address'],
            alert['description'],
            status
        ))
        
    cursor.executemany('''
        INSERT INTO alerts (timestamp, severity, alert_type, ip_address, description, status)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', alert_records)
    conn.commit()
    
    # Now retrieve alerts with database IDs to sync to alerts.json
    cursor.execute("SELECT id, timestamp, severity, alert_type, ip_address, description, status FROM alerts ORDER BY timestamp DESC")
    db_alerts = cursor.fetchall()
    
    json_alerts = []
    for alert in db_alerts:
        json_alerts.append({
            'id': f"ALRT-{alert['id']:06d}",
            'timestamp': alert['timestamp'],
            'severity': alert['severity'],
            'alert_type': alert['alert_type'],
            'ip_address': alert['ip_address'],
            'description': alert['description'],
            'status': alert['status']
        })
        
    # Write to alerts.json
    with open(ALERTS_JSON_PATH, 'w') as f:
        json.dump(json_alerts, f, indent=4)
        
    conn.close()
    print(f"Threat detection complete. Generated {len(json_alerts)} alerts. Saved to database and alerts.json.")
    return len(json_alerts)

if __name__ == '__main__':
    run_detection_rules()
