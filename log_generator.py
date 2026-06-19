import sqlite3
import random
import os
from datetime import datetime, timedelta
from database import get_db

USERNAMES = ['admin', 'system', 'root', 'john_doe', 'alice_w', 'michael', 'sarah', 'guest', 'james', 'service', 'user1', 'user2']
IPS = [
    '192.168.1.15', '192.168.1.66', '192.168.1.23', '192.168.1.8', 
    '192.168.1.107', '192.168.1.45', '192.168.1.55', '192.168.1.18',
    '10.0.0.12', '10.0.0.45', '172.16.5.110', '198.51.100.12', 
    '203.0.113.50', '185.220.101.5', '45.83.67.12'
]

EVENT_TEMPLATES = {
    'LOGIN_SUCCESS': ('Success', [
        "Login successful for user {username} via Console",
        "Successful authentication for user {username} via SSH",
        "Web interface login successful for {username}",
        "Active Directory authentication succeeded for user {username}"
    ]),
    'LOGIN_FAILED': ('Failed', [
        "Invalid password entered for user {username}",
        "SSH connection closed: authentication failed for {username}",
        "Web login failed: user {username} not found",
        "Failed login attempt: Account locked for user {username}"
    ]),
    'PORT_SCAN': ('Detected', [
        "Port scanning activity detected on multiple TCP/UDP ports",
        "Nmap scan detected from source IP",
        "Syn flood port sweep detected on system ports",
        "Host port scanning attempt blocked on firewall"
    ]),
    'MALWARE_ACTIVITY': ('Detected', [
        "Malicious signature detected: Trojan.Generic.Win32",
        "Unauthorized file change in system directory: suspicious executable detected",
        "Ransomware signature crypt-activity detected on local filesystem",
        "Reverse shell execution blocked by endpoint protection"
    ]),
    'BRUTE_FORCE': ('Detected', [
        "Multiple failed login attempts detected in short interval",
        "Dictionary attack pattern matched on SSH daemon",
        "Brute force attempt blocked on user login portal",
        "Repeated login failures on account: admin"
    ]),
    'PRIVILEGE_ESCALATION': ('Detected', [
        "Sudo privilege escalation attempt by user {username}",
        "Unauthorized transition to UID 0 detected",
        "Exploit pattern matched: Local Privilege Escalation CVE-2024-XXXX",
        "Write attempt on system binary directory by non-admin user {username}"
    ]),
    'SUSPICIOUS_LOGIN': ('Detected', [
        "Login attempt from unusual geolocation: country code RU/CN/NK",
        "Simultaneous session logins detected from different IP subnets",
        "Unusual login time detected for user {username}",
        "Administrative session initiated from external IP address"
    ])
}

def generate_logs(count=5000):
    """Generates exactly `count` realistic logs."""
    logs = []
    now = datetime.now()
    
    # Calculate a nice span of 7 days
    start_time = now - timedelta(days=7)
    total_seconds = int((now - start_time).total_seconds())
    
    # 1. Pre-generate some structured incidents to guarantee specific alerts are triggered
    # Scenario A: Brute force (IP 192.168.1.15, username john_doe) -> >5 failed logins
    scenario_a_start = start_time + timedelta(hours=random.randint(10, 48))
    for i in range(7):
        ts = scenario_a_start + timedelta(seconds=i * 10)
        logs.append({
            'timestamp': ts.strftime('%Y-%m-%d %H:%M:%S'),
            'username': 'john_doe',
            'ip_address': '192.168.1.15',
            'event_type': 'LOGIN_FAILED',
            'status': 'Failed',
            'details': "Invalid password entered for user john_doe"
        })
        
    # Scenario B: High attempt login brute force (IP 192.168.1.66, username admin) -> >20 logins
    scenario_b_start = start_time + timedelta(hours=random.randint(50, 96))
    for i in range(25):
        ts = scenario_b_start + timedelta(seconds=i * 5)
        # Mix in success and fails
        ev = 'LOGIN_FAILED' if i < 24 else 'LOGIN_SUCCESS'
        status, templates = EVENT_TEMPLATES[ev]
        logs.append({
            'timestamp': ts.strftime('%Y-%m-%d %H:%M:%S'),
            'username': 'admin',
            'ip_address': '192.168.1.66',
            'event_type': ev,
            'status': status,
            'details': random.choice(templates).format(username='admin')
        })

    # Scenario C: Late-night logins (between midnight and 5AM)
    scenario_c_start = start_time + timedelta(days=1)
    for d in range(6):
        # Generate some logs specifically between midnight and 5 AM
        for _ in range(3):
            hour = random.randint(0, 4)
            minute = random.randint(0, 59)
            second = random.randint(0, 59)
            ts = start_time + timedelta(days=d, hours=hour, minutes=minute, seconds=second)
            ev = random.choice(['LOGIN_SUCCESS', 'LOGIN_FAILED'])
            username = random.choice(USERNAMES)
            ip = random.choice(IPS)
            status, templates = EVENT_TEMPLATES[ev]
            logs.append({
                'timestamp': ts.strftime('%Y-%m-%d %H:%M:%S'),
                'username': username,
                'ip_address': ip,
                'event_type': ev,
                'status': status,
                'details': random.choice(templates).format(username=username)
            })

    # Now generate the remaining logs to make it exactly `count`
    remaining = count - len(logs)
    
    # Weight options to match expected distribution
    # Event types:
    # 0: LOGIN_SUCCESS (55%)
    # 1: LOGIN_FAILED (23%)
    # 2: PORT_SCAN (8%)
    # 3: MALWARE_ACTIVITY (5%)
    # 4: BRUTE_FORCE (3%)
    # 5: PRIVILEGE_ESCALATION (2%)
    # 6: SUSPICIOUS_LOGIN (4%)
    choices = [
        'LOGIN_SUCCESS', 'LOGIN_FAILED', 'PORT_SCAN', 'MALWARE_ACTIVITY', 
        'BRUTE_FORCE', 'PRIVILEGE_ESCALATION', 'SUSPICIOUS_LOGIN'
    ]
    weights = [0.55, 0.23, 0.08, 0.05, 0.03, 0.02, 0.04]
    
    for _ in range(remaining):
        # Generate random timestamp in the 7-day window
        offset = random.randint(0, total_seconds)
        ts = start_time + timedelta(seconds=offset)
        
        event_type = random.choices(choices, weights=weights)[0]
        status, templates = EVENT_TEMPLATES[event_type]
        username = random.choice(USERNAMES)
        ip = random.choice(IPS)
        
        # Details template insertion
        details = random.choice(templates).format(username=username)
        
        # Fix usernames for event types that don't need user details or are network scan based
        if event_type == 'PORT_SCAN':
            username = 'system'
        
        logs.append({
            'timestamp': ts.strftime('%Y-%m-%d %H:%M:%S'),
            'username': username,
            'ip_address': ip,
            'event_type': event_type,
            'status': status,
            'details': details
        })
        
    # Sort chronologically by timestamp
    logs.sort(key=lambda x: x['timestamp'])
    return logs

def generate_and_insert_logs(conn):
    """Generates exactly 5000 logs and inserts them into the database."""
    logs = generate_logs(5000)
    cursor = conn.cursor()
    
    # Insert in batch
    cursor.executemany('''
        INSERT INTO logs (timestamp, username, ip_address, event_type, status, details)
        VALUES (:timestamp, :username, :ip_address, :event_type, :status, :details)
    ''', logs)
    conn.commit()

def check_and_generate_logs():
    """Initializes logs in DB if empty."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM logs")
    count = cursor.fetchone()[0]
    if count == 0:
        print("No logs found. Generating exactly 5000 logs...")
        generate_and_insert_logs(conn)
        print("Log generation completed.")
    else:
        print(f"Database already contains {count} logs. Skipping generation.")
    conn.close()

if __name__ == '__main__':
    check_and_generate_logs()
