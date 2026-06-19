import os
import platform
import sqlite3
import json
import threading
import webbrowser
from datetime import datetime, timedelta
from flask import Flask, render_template, request, jsonify, redirect, url_for, session, send_file

from database import init_db, DB_PATH, get_db
from log_generator import check_and_generate_logs
from detector import run_detection_rules, ALERTS_JSON_PATH

app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "change-me")

# Define credentials
ADMIN_USER = 'admin'
ADMIN_PASS = 'admin123'

# ------------------------------------------------------------------
# INITIALIZATION
# ------------------------------------------------------------------
def init_application():
    """Performs first-run database schema, logs and alerts setups."""
    init_db()
    check_and_generate_logs()
    run_detection_rules()

# ------------------------------------------------------------------
# ROUTE PROTECTION MIDDLEWARE
# ------------------------------------------------------------------
def login_required(f):
    """Decorator to require login on dashboard pages."""
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('logged_in'):
            return redirect(url_for('login', next=request.url))
        return f(*args, **kwargs)
    return decorated_function

# ------------------------------------------------------------------
# AUTH ROUTES
# ------------------------------------------------------------------
@app.route('/login', methods=['GET', 'POST'])
def login():
    if session.get('logged_in'):
        return redirect(url_for('overview'))
        
    error = None
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        if username == ADMIN_USER and password == ADMIN_PASS:
            session['logged_in'] = True
            session['username'] = username
            return redirect(url_for('overview'))
        else:
            error = "Invalid Security ID or Access Code. Please try again."
            
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

# ------------------------------------------------------------------
# DASHBOARD PAGES
# ------------------------------------------------------------------
@app.route('/')
@login_required
def root():
    return redirect(url_for('overview'))

@app.route('/overview')
@login_required
def overview():
    return render_template('overview.html', active_page='overview')

@app.route('/analytics')
@login_required
def analytics():
    return render_template('analytics.html', active_page='analytics')

@app.route('/alerts')
@login_required
def alerts():
    return render_template('alerts.html', active_page='alerts')

@app.route('/logs')
@login_required
def logs():
    return render_template('logs.html', active_page='logs')

@app.route('/reports')
@login_required
def reports():
    return render_template('reports.html', active_page='reports')

@app.route('/settings')
@login_required
def settings():
    # Fetch real system stats dynamically for the Settings System Info tab
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM logs")
    total_logs = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM alerts")
    total_alerts = cursor.fetchone()[0]
    conn.close()
    
    # DB Size
    db_size_str = "0 KB"
    if os.path.exists(DB_PATH):
        db_size_bytes = os.path.getsize(DB_PATH)
        db_size_str = f"{db_size_bytes / 1024:.1f} KB" if db_size_bytes < 1024*1024 else f"{db_size_bytes / (1024*1024):.2f} MB"
        
    sys_info = {
        'os': f"{platform.system()} {platform.release()} ({platform.machine()})",
        'python_version': platform.python_version(),
        'flask_version': '3.0.3',
        'db_path': DB_PATH,
        'db_size': db_size_str,
        'total_logs': total_logs,
        'total_alerts': total_alerts
    }
    return render_template('settings.html', active_page='settings', sys_info=sys_info)

# ------------------------------------------------------------------
# AJAX / JSON ENDPOINTS
# ------------------------------------------------------------------

@app.route('/api/overview-data')
@login_required
def api_overview_data():
    conn = get_db()
    cursor = conn.cursor()
    
    # 1. Metric Counts
    cursor.execute("SELECT COUNT(*) FROM logs")
    total_logs = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM alerts")
    total_alerts = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'CRITICAL'")
    critical_alerts = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'HIGH'")
    high_alerts = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'MEDIUM'")
    medium_alerts = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'LOW'")
    low_alerts = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM logs WHERE event_type = 'LOGIN_FAILED'")
    failed_logins = cursor.fetchone()[0]
    
    # 2. Top Attacking IP
    cursor.execute("SELECT ip_address, COUNT(*) as cnt FROM alerts GROUP BY ip_address ORDER BY cnt DESC LIMIT 1")
    top_ip_row = cursor.fetchone()
    top_ip = top_ip_row['ip_address'] if top_ip_row else 'N/A'
    
    # 3. Threat Score calculation: base it dynamically on alerts weighted severities
    # Critical: 4, High: 2, Medium: 1
    weighted_score = (critical_alerts * 4) + (high_alerts * 2) + medium_alerts
    threat_score = min(98, max(5, int(weighted_score * 0.8)))
    if total_alerts == 0:
        threat_score = 0
        
    # 4. Security Events Distribution
    cursor.execute("SELECT event_type, COUNT(*) as cnt FROM logs GROUP BY event_type")
    event_dist = {row['event_type']: row['cnt'] for row in cursor.fetchall()}
    
    # 5. Timeline (last 24 hours of logs)
    # Find max log time
    cursor.execute("SELECT MAX(timestamp) FROM logs")
    max_time_str = cursor.fetchone()[0]
    if max_time_str:
        max_time = datetime.strptime(max_time_str, '%Y-%m-%d %H:%M:%S')
    else:
        max_time = datetime.now()
        
    timeline_start = max_time - timedelta(hours=24)
    cursor.execute("""
        SELECT timestamp, COUNT(*) as cnt 
        FROM logs 
        WHERE timestamp >= ? 
        GROUP BY strftime('%Y-%m-%d %H', timestamp)
        ORDER BY timestamp ASC
    """, (timeline_start.strftime('%Y-%m-%d %H:%M:%S'),))
    
    timeline_rows = cursor.fetchall()
    timeline_labels = []
    timeline_values = []
    
    for row in timeline_rows:
        dt = datetime.strptime(row['timestamp'], '%Y-%m-%d %H:%M:%S')
        timeline_labels.append(dt.strftime('%I %p')) # e.g. "10 AM"
        timeline_values.append(row['cnt'])
        
    # 6. Recent Alerts (latest 10)
    cursor.execute("SELECT id, timestamp, severity, alert_type, ip_address, status FROM alerts ORDER BY timestamp DESC LIMIT 10")
    recent_alerts = []
    for r in cursor.fetchall():
        recent_alerts.append({
            'id': f"ALRT-{r['id']:06d}",
            'timestamp': r['timestamp'],
            'severity': r['severity'],
            'alert_type': r['alert_type'],
            'ip_address': r['ip_address'],
            'status': r['status']
        })
        
    # 7. Recent Logs (latest 10)
    cursor.execute("SELECT timestamp, username, ip_address, event_type, status FROM logs ORDER BY timestamp DESC LIMIT 10")
    recent_logs = [dict(r) for r in cursor.fetchall()]
    
    conn.close()
    
    return jsonify({
        'total_logs': total_logs,
        'total_alerts': total_alerts,
        'critical_alerts': critical_alerts,
        'high_alerts': high_alerts,
        'medium_alerts': medium_alerts,
        'low_alerts': low_alerts,
        'failed_logins': failed_logins,
        'top_ip': top_ip,
        'threat_score': threat_score,
        'event_dist': event_dist,
        'timeline_data': {
            'labels': timeline_labels,
            'values': timeline_values
        },
        'recent_alerts': recent_alerts,
        'recent_logs': recent_logs
    })


@app.route('/api/analytics-data')
@login_required
def api_analytics_data():
    date_range = request.args.get('date_range', '')
    time_range = request.args.get('time_range', 'All')
    event_type = request.args.get('event_type', 'All')
    severity = request.args.get('severity', 'All')
    ip_address = request.args.get('ip_address', '')
    username = request.args.get('username', '')

    conn = get_db()
    cursor = conn.cursor()

    # Base query filters
    log_filters = []
    log_params = []
    alert_filters = []
    alert_params = []

    if date_range:
        log_filters.append("strftime('%Y-%m-%d', timestamp) = ?")
        log_params.append(date_range)
        alert_filters.append("strftime('%Y-%m-%d', timestamp) = ?")
        alert_params.append(date_range)

    if time_range != 'All':
        if time_range == 'Midnight-5AM':
            log_filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
            alert_filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
        elif time_range == 'Business-Hours':
            log_filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
            alert_filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
        elif time_range == 'After-Hours':
            log_filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")
            alert_filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")

    if event_type != 'All':
        log_filters.append("event_type = ?")
        log_params.append(event_type)

    if ip_address:
        log_filters.append("ip_address LIKE ?")
        log_params.append(f"%{ip_address}%")
        alert_filters.append("ip_address LIKE ?")
        alert_params.append(f"%{ip_address}%")

    if username:
        log_filters.append("username LIKE ?")
        log_params.append(f"%{username}%")

    if severity != 'All':
        alert_filters.append("severity = ?")
        alert_params.append(severity)

    # 1. Build Filtered Counts
    log_where = " AND ".join(log_filters)
    log_query_suffix = f" WHERE {log_where}" if log_where else ""

    alert_where = " AND ".join(alert_filters)
    alert_query_suffix = f" WHERE {alert_where}" if alert_where else ""

    # Count total logs
    cursor.execute(f"SELECT COUNT(*) FROM logs{log_query_suffix}", log_params)
    total_logs = cursor.fetchone()[0]

    # Count total alerts
    cursor.execute(f"SELECT COUNT(*) FROM alerts{alert_query_suffix}", alert_params)
    total_alerts = cursor.fetchone()[0]

    # Critical alerts count
    crit_filters = list(alert_filters)
    crit_params = list(alert_params)
    crit_filters.append("severity = 'CRITICAL'")
    crit_where = " AND ".join(crit_filters)
    cursor.execute(f"SELECT COUNT(*) FROM alerts WHERE {crit_where}", crit_params)
    critical_alerts = cursor.fetchone()[0]

    # Unique IPs in logs
    cursor.execute(f"SELECT COUNT(DISTINCT ip_address) FROM logs{log_query_suffix}", log_params)
    unique_ips = cursor.fetchone()[0]

    # Event types counts
    cursor.execute(f"SELECT COUNT(DISTINCT event_type) FROM logs{log_query_suffix}", log_params)
    event_types_count = cursor.fetchone()[0]

    # 2. Charts Data
    # Alerts by severity
    cursor.execute(f"SELECT severity, COUNT(*) as cnt FROM alerts{alert_query_suffix} GROUP BY severity", alert_params)
    alerts_severity_dist = {'CRITICAL': 0, 'HIGH': 0, 'MEDIUM': 0, 'LOW': 0}
    for r in cursor.fetchall():
        alerts_severity_dist[r['severity']] = r['cnt']

    # Logs by event type
    cursor.execute(f"SELECT event_type, COUNT(*) as cnt FROM logs{log_query_suffix} GROUP BY event_type", log_params)
    event_dist = {r['event_type']: r['cnt'] for r in cursor.fetchall()}

    # Timeline (last 24 hours of filtered logs)
    cursor.execute(f"""
        SELECT timestamp, COUNT(*) as cnt 
        FROM logs
        {log_query_suffix}
        GROUP BY strftime('%Y-%m-%d %H', timestamp)
        ORDER BY timestamp ASC
    """, log_params)
    timeline_rows = cursor.fetchall()
    timeline_labels = []
    timeline_values = []
    for r in timeline_rows:
        dt = datetime.strptime(r['timestamp'], '%Y-%m-%d %H:%M:%S')
        timeline_labels.append(dt.strftime('%I %p'))
        timeline_values.append(r['cnt'])

    # Top Source IPs (Bar Chart)
    cursor.execute(f"""
        SELECT ip_address, COUNT(*) as cnt 
        FROM logs
        {log_query_suffix}
        GROUP BY ip_address
        ORDER BY cnt DESC
        LIMIT 8
    """, log_params)
    top_source_ips = {r['ip_address']: r['cnt'] for r in cursor.fetchall()}

    # Login Success vs Failed
    cursor.execute(f"""
        SELECT event_type, COUNT(*) as cnt 
        FROM logs
        WHERE event_type IN ('LOGIN_SUCCESS', 'LOGIN_FAILED')
        {"AND " + log_where if log_where else ""}
        GROUP BY event_type
    """, log_params)
    auth_success = 0
    auth_failed = 0
    for r in cursor.fetchall():
        if r['event_type'] == 'LOGIN_SUCCESS':
            auth_success = r['cnt']
        elif r['event_type'] == 'LOGIN_FAILED':
            auth_failed = r['cnt']

    # 3. Heatmap Data Matrix (Day of week vs Hour of day)
    # List of 7 lists, each of length 24
    heatmap_matrix = [[0 for _ in range(24)] for _ in range(7)]
    cursor.execute(f"""
        SELECT strftime('%w', timestamp) as day_of_week, strftime('%H', timestamp) as hour, COUNT(*) as cnt 
        FROM logs
        {log_query_suffix}
        GROUP BY day_of_week, hour
    """, log_params)
    for r in cursor.fetchall():
        # strftime('%w') Sunday=0, Monday=1... Saturday=6.
        # Shift so Mon=0, Tue=1... Sun=6.
        db_day = int(r['day_of_week'])
        day_idx = (db_day - 1) % 7
        hour_idx = int(r['hour'])
        heatmap_matrix[day_idx][hour_idx] = r['cnt']

    # 4. Tables Summary Data
    # Summary of time periods
    periods = [
        {'period': '12 AM - 4 AM', 'hours': ("'00'", "'01'", "'02'", "'03'", "'04'")},
        {'period': '4 AM - 8 AM', 'hours': ("'05'", "'06'", "'07'", "'08'")},
        {'period': '8 AM - 12 PM', 'hours': ("'09'", "'10'", "'11'", "'12'")},
        {'period': '12 PM - 4 PM', 'hours': ("'13'", "'14'", "'15'", "'16'")},
        {'period': '4 PM - 8 PM', 'hours': ("'17'", "'18'", "'19'", "'20'")},
        {'period': '8 PM - 12 AM', 'hours': ("'21'", "'22'", "'23'")}
    ]
    time_summary = []
    for p in periods:
        hours_in = ",".join(p['hours'])
        # Filtered Logs
        l_filters = list(log_filters)
        l_filters.append(f"strftime('%H', timestamp) IN ({hours_in})")
        l_where = " AND ".join(l_filters)
        cursor.execute(f"SELECT COUNT(*) FROM logs WHERE {l_where}", log_params)
        t_logs = cursor.fetchone()[0]

        # Filtered Alerts
        a_filters = list(alert_filters)
        a_filters.append(f"strftime('%H', timestamp) IN ({hours_in})")
        a_where = " AND ".join(a_filters)
        cursor.execute(f"SELECT COUNT(*) FROM alerts WHERE {a_where}", alert_params)
        t_alerts = cursor.fetchone()[0]

        # Critical Alerts
        c_filters = list(a_filters)
        c_filters.append("severity = 'CRITICAL'")
        c_where = " AND ".join(c_filters)
        cursor.execute(f"SELECT COUNT(*) FROM alerts WHERE {c_where}", alert_params)
        t_crit = cursor.fetchone()[0]

        time_summary.append({
            'period': p['period'],
            'total': t_logs,
            'alerts': t_alerts,
            'critical': t_crit
        })

    # Top Attacking IPs Table (Alerts counts)
    cursor.execute(f"""
        SELECT ip_address, COUNT(*) as total_alerts,
        SUM(CASE WHEN severity = 'CRITICAL' THEN 1 ELSE 0 END) as critical_alerts
        FROM alerts
        {alert_query_suffix}
        GROUP BY ip_address
        ORDER BY total_alerts DESC
        LIMIT 8
    """, alert_params)
    top_attacking_ips = []
    for r in cursor.fetchall():
        top_attacking_ips.append({
            'ip': r['ip_address'],
            'total_alerts': r['total_alerts'],
            'critical_alerts': r['critical_alerts']
        })

    conn.close()

    # Mock response time based on filters to look dynamic and premium
    avg_response_time = "2.4s"
    if total_alerts > 0:
        avg_resp_val = max(0.4, 4.2 - (critical_alerts * 0.15))
        avg_response_time = f"{avg_resp_val:.1f}s"

    return jsonify({
        'total_logs': total_logs,
        'total_alerts': total_alerts,
        'critical_alerts': critical_alerts,
        'unique_ips': unique_ips,
        'event_types_count': event_types_count,
        'avg_response_time': avg_response_time,
        'alerts_severity_dist': alerts_severity_dist,
        'event_dist': event_dist,
        'timeline_data': {
            'labels': timeline_labels,
            'values': timeline_values
        },
        'top_source_ips': top_source_ips,
        'auth_success': auth_success,
        'auth_failed': auth_failed,
        'heatmap_data': heatmap_matrix,
        'time_summary': time_summary,
        'top_attacking_ips': top_attacking_ips
    })


@app.route('/api/alerts-data')
@login_required
def api_alerts_data():
    date = request.args.get('date', '')
    severity = request.args.get('severity', 'All')
    alert_type = request.args.get('alert_type', 'All')
    status = request.args.get('status', 'All')
    ip_address = request.args.get('ip_address', '')
    search = request.args.get('search', '')
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 10))

    conn = get_db()
    cursor = conn.cursor()

    # Base filters
    filters = []
    params = []

    if date:
        filters.append("strftime('%Y-%m-%d', timestamp) = ?")
        params.append(date)
    if severity != 'All':
        filters.append("severity = ?")
        params.append(severity)
    if alert_type != 'All':
        filters.append("alert_type = ?")
        params.append(alert_type)
    if status != 'All':
        filters.append("status = ?")
        params.append(status)
    if ip_address:
        filters.append("ip_address LIKE ?")
        params.append(f"%{ip_address}%")
    if search:
        filters.append("(alert_type LIKE ? OR description LIKE ? OR ip_address LIKE ?)")
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])

    where = " AND ".join(filters)
    query_suffix = f" WHERE {where}" if where else ""

    # 1. Total count for pagination
    cursor.execute(f"SELECT COUNT(*) FROM alerts{query_suffix}", params)
    total_alerts = cursor.fetchone()[0]

    # Calculate total pages
    total_pages = (total_alerts + per_page - 1) // per_page

    # 2. Get paginated results
    offset = (page - 1) * per_page
    cursor.execute(f"""
        SELECT id, timestamp, severity, alert_type, ip_address, description, status 
        FROM alerts 
        {query_suffix} 
        ORDER BY timestamp DESC 
        LIMIT ? OFFSET ?
    """, params + [per_page, offset])

    alerts = []
    for r in cursor.fetchall():
        alerts.append({
            'db_id': r['id'],
            'id': f"ALRT-{r['id']:06d}",
            'timestamp': r['timestamp'],
            'severity': r['severity'],
            'alert_type': r['alert_type'],
            'ip_address': r['ip_address'],
            'description': r['description'],
            'status': r['status']
        })

    # 3. Overall Stat Counters (unfiltered)
    cursor.execute("SELECT COUNT(*) FROM alerts")
    stat_total = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'CRITICAL'")
    stat_crit = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'HIGH'")
    stat_high = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'MEDIUM'")
    stat_med = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM alerts WHERE severity = 'LOW'")
    stat_low = cursor.fetchone()[0]

    # 4. Filtered Charts distribution
    cursor.execute(f"SELECT severity, COUNT(*) as cnt FROM alerts{query_suffix} GROUP BY severity", params)
    severity_dist = {'CRITICAL': 0, 'HIGH': 0, 'MEDIUM': 0, 'LOW': 0}
    for r in cursor.fetchall():
        severity_dist[r['severity']] = r['cnt']

    cursor.execute(f"SELECT status, COUNT(*) as cnt FROM alerts{query_suffix} GROUP BY status", params)
    status_dist = {'New': 0, 'Investigating': 0, 'Closed': 0}
    for r in cursor.fetchall():
        status_dist[r['status']] = r['cnt']

    cursor.execute(f"SELECT alert_type, COUNT(*) as cnt FROM alerts{query_suffix} GROUP BY alert_type ORDER BY cnt DESC LIMIT 5", params)
    type_dist = {r['alert_type']: r['cnt'] for r in cursor.fetchall()}

    cursor.execute(f"SELECT alert_type, ip_address, description, timestamp FROM alerts WHERE severity='CRITICAL' ORDER BY timestamp DESC LIMIT 10")
    recent_critical = [dict(r) for r in cursor.fetchall()]

    conn.close()

    return jsonify({
        'alerts': alerts,
        'total_alerts': total_alerts,
        'page': page,
        'per_page': per_page,
        'total_pages': total_pages,
        'stats': {
            'total': stat_total,
            'critical': stat_crit,
            'high': stat_high,
            'medium': stat_med,
            'low': stat_low
        },
        'charts': {
            'severity_dist': severity_dist,
            'status_dist': status_dist,
            'type_dist': type_dist,
            'recent_critical': recent_critical
        }
    })


@app.route('/api/update-alert-status', methods=['POST'])
@login_required
def api_update_alert_status():
    data = request.json
    alert_id = data.get('id')
    status = data.get('status')
    
    if not alert_id or not status:
        return jsonify({'error': 'Missing ID or status'}), 400
        
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE alerts SET status = ? WHERE id = ?", (status, alert_id))
    conn.commit()
    
    # Re-sync alerts.json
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
        
    with open(ALERTS_JSON_PATH, 'w') as f:
        json.dump(json_alerts, f, indent=4)
        
    conn.close()
    return jsonify({'success': True})


@app.route('/api/logs-data')
@login_required
def api_logs_data():
    date = request.args.get('date', '')
    time_range = request.args.get('time_range', 'All')
    event_type = request.args.get('event_type', 'All')
    status = request.args.get('status', 'All')
    ip_address = request.args.get('ip_address', '')
    username = request.args.get('username', '')
    search = request.args.get('search', '')
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 15))

    conn = get_db()
    cursor = conn.cursor()

    # Filter rules
    filters = []
    params = []

    if date:
        filters.append("strftime('%Y-%m-%d', timestamp) = ?")
        params.append(date)

    if time_range != 'All':
        if time_range == 'Midnight-5AM':
            filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
        elif time_range == 'Business-Hours':
            filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
        elif time_range == 'After-Hours':
            filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")

    if event_type != 'All':
        filters.append("event_type = ?")
        params.append(event_type)
    if status != 'All':
        filters.append("status = ?")
        params.append(status)
    if ip_address:
        filters.append("ip_address LIKE ?")
        params.append(f"%{ip_address}%")
    if username:
        filters.append("username LIKE ?")
        params.append(f"%{username}%")
    if search:
        filters.append("(username LIKE ? OR ip_address LIKE ? OR event_type LIKE ? OR details LIKE ?)")
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%"])

    where = " AND ".join(filters)
    query_suffix = f" WHERE {where}" if where else ""

    # 1. Total counts matching query
    cursor.execute(f"SELECT COUNT(*) FROM logs{query_suffix}", params)
    total_logs = cursor.fetchone()[0]
    total_pages = (total_logs + per_page - 1) // per_page

    # 2. Get records
    offset = (page - 1) * per_page
    cursor.execute(f"""
        SELECT id, timestamp, username, ip_address, event_type, status, details 
        FROM logs 
        {query_suffix} 
        ORDER BY timestamp DESC 
        LIMIT ? OFFSET ?
    """, params + [per_page, offset])

    logs = [dict(r) for r in cursor.fetchall()]

    # 3. Overall widgets metrics
    cursor.execute("SELECT COUNT(*) FROM logs")
    stat_total = cursor.fetchone()[0]
    
    # Count today's logs (using max date in DB as "today")
    cursor.execute("SELECT MAX(strftime('%Y-%m-%d', timestamp)) FROM logs")
    max_date = cursor.fetchone()[0]
    stat_today = 0
    if max_date:
        cursor.execute("SELECT COUNT(*) FROM logs WHERE strftime('%Y-%m-%d', timestamp) = ?", (max_date,))
        stat_today = cursor.fetchone()[0]
        
    cursor.execute("SELECT COUNT(*) FROM logs WHERE event_type = 'LOGIN_FAILED'")
    stat_failed = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(DISTINCT ip_address) FROM logs")
    stat_ips = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(DISTINCT event_type) FROM logs")
    stat_types = cursor.fetchone()[0]

    conn.close()

    return jsonify({
        'logs': logs,
        'total_logs': total_logs,
        'page': page,
        'per_page': per_page,
        'total_pages': total_pages,
        'stats': {
            'total': stat_total,
            'today': stat_today,
            'failed': stat_failed,
            'unique_ips': stat_ips,
            'event_types_count': stat_types
        }
    })


@app.route('/api/logs-export')
@login_required
def api_logs_export():
    date = request.args.get('date', '')
    time_range = request.args.get('time_range', 'All')
    event_type = request.args.get('event_type', 'All')
    status = request.args.get('status', 'All')
    ip_address = request.args.get('ip_address', '')
    username = request.args.get('username', '')
    search = request.args.get('search', '')

    conn = get_db()
    cursor = conn.cursor()

    filters = []
    params = []

    if date:
        filters.append("strftime('%Y-%m-%d', timestamp) = ?")
        params.append(date)
    if time_range != 'All':
        if time_range == 'Midnight-5AM':
            filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
        elif time_range == 'Business-Hours':
            filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
        elif time_range == 'After-Hours':
            filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")
    if event_type != 'All':
        filters.append("event_type = ?")
        params.append(event_type)
    if status != 'All':
        filters.append("status = ?")
        params.append(status)
    if ip_address:
        filters.append("ip_address LIKE ?")
        params.append(f"%{ip_address}%")
    if username:
        filters.append("username LIKE ?")
        params.append(f"%{username}%")
    if search:
        filters.append("(username LIKE ? OR ip_address LIKE ? OR event_type LIKE ? OR details LIKE ?)")
        params.extend([f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%"])

    where = " AND ".join(filters)
    query_suffix = f" WHERE {where}" if where else ""

    cursor.execute(f"SELECT id, timestamp, username, ip_address, event_type, status, details FROM logs {query_suffix} ORDER BY timestamp DESC", params)
    rows = cursor.fetchall()
    conn.close()

    # Generate CSV response
    import csv
    from io import StringIO
    si = StringIO()
    cw = csv.writer(si)
    cw.writerow(['ID', 'Timestamp', 'Username', 'IP Address', 'Event Type', 'Status', 'Details'])
    for row in rows:
        cw.writerow([row['id'], row['timestamp'], row['username'], row['ip_address'], row['event_type'], row['status'], row['details']])
        
    output = si.getvalue()
    
    return send_file(
        StringIO(output),
        mimetype='text/csv',
        as_attachment=True,
        download_name=f"soc_logs_export_{datetime.now().strftime('%Y%m%d%H%M%S')}.csv"
    )

# ------------------------------------------------------------------
# REPORT DOWNLOAD AND GENERATION ENDPOINTS
# ------------------------------------------------------------------

def query_reports_data(request_args):
    """Utility to query and filter combined records for preview and downloads."""
    preset = request_args.get('preset', 'All Logs')
    date_range = request_args.get('date_range', '')
    time_range = request_args.get('time_range', '')
    severity = request_args.get('severity', '')
    event_type = request_args.get('event_type', '')
    status = request_args.get('status', '')
    ip_address = request_args.get('ip_address', '')
    username = request_args.get('username', '')
    search = request_args.get('search', '')

    conn = get_db()
    cursor = conn.cursor()

    records = []

    # If preset is Security Alerts, we only query alerts
    if preset == 'Security Alerts':
        filters = []
        params = []
        if date_range:
            filters.append("strftime('%Y-%m-%d', timestamp) = ?")
            params.append(date_range)
        if time_range and time_range != 'All':
            if time_range == 'Midnight-5AM':
                filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
            elif time_range == 'Business-Hours':
                filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
            elif time_range == 'After-Hours':
                filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")
        if severity and severity != 'All':
            filters.append("severity = ?")
            params.append(severity)
        if event_type and event_type != 'All':
            # Map alert_type from event_type
            alert_mapping = {
                'LOGIN_FAILED': 'Brute Force Attack',
                'PORT_SCAN': 'Port Scan Detected',
                'MALWARE_ACTIVITY': 'Malware Activity',
                'PRIVILEGE_ESCALATION': 'Privilege Escalation',
                'SUSPICIOUS_LOGIN': 'Suspicious Login'
            }
            mapped_type = alert_mapping.get(event_type, '')
            if mapped_type:
                filters.append("alert_type = ?")
                params.append(mapped_type)
        if status and status != 'All':
            filters.append("status = ?")
            params.append(status)
        if ip_address:
            filters.append("ip_address LIKE ?")
            params.append(f"%{ip_address}%")
        if search:
            filters.append("(alert_type LIKE ? OR description LIKE ? OR ip_address LIKE ?)")
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%"])

        where = " AND ".join(filters)
        query_suffix = f" WHERE {where}" if where else ""

        cursor.execute(f"SELECT id, timestamp, severity, alert_type, ip_address, description, status FROM alerts{query_suffix} ORDER BY timestamp DESC", params)
        for r in cursor.fetchall():
            records.append({
                'id': f"ALRT-{r['id']:06d}",
                'db_id': r['id'],
                'timestamp': r['timestamp'],
                'username': 'system',
                'ip_address': r['ip_address'],
                'event_type': r['alert_type'],
                'severity': r['severity'],
                'status': r['status'],
                'details': r['description']
            })
    else:
        # Otherwise query logs
        filters = []
        params = []
        if date_range:
            filters.append("strftime('%Y-%m-%d', timestamp) = ?")
            params.append(date_range)
        if time_range and time_range != 'All':
            if time_range == 'Midnight-5AM':
                filters.append("strftime('%H', timestamp) >= '00' AND strftime('%H', timestamp) < '05'")
            elif time_range == 'Business-Hours':
                filters.append("strftime('%H', timestamp) >= '08' AND strftime('%H', timestamp) < '17'")
            elif time_range == 'After-Hours':
                filters.append("(strftime('%H', timestamp) >= '17' AND strftime('%H', timestamp) <= '23')")
        if event_type and event_type != 'All':
            filters.append("event_type = ?")
            params.append(event_type)
        if status and status != 'All':
            filters.append("status = ?")
            params.append(status)
        if ip_address:
            filters.append("ip_address LIKE ?")
            params.append(f"%{ip_address}%")
        if username:
            filters.append("username LIKE ?")
            params.append(f"%{username}%")
        if search:
            filters.append("(username LIKE ? OR ip_address LIKE ? OR event_type LIKE ? OR details LIKE ?)")
            params.extend([f"%{search}%", f"%{search}%", f"%{search}%", f"%{search}%"])

        # Preset logic
        if preset == 'Failed Logins':
            filters.append("event_type = 'LOGIN_FAILED'")
            filters.append("status = 'Failed'")

        where = " AND ".join(filters)
        query_suffix = f" WHERE {where}" if where else ""

        cursor.execute(f"SELECT id, timestamp, username, ip_address, event_type, status, details FROM logs {query_suffix} ORDER BY timestamp DESC", params)
        for r in cursor.fetchall():
            # If severity was selected, logs don't have severity columns so we filter by severity if necessary
            # e.g. mapping event type to rule severities
            # Port scans are high, malware is critical, logins fail is failed, etc.
            # We can mock/map a severity for display
            sev = 'LOW'
            ev = r['event_type']
            if ev in ('MALWARE_ACTIVITY', 'BRUTE_FORCE'): sev = 'CRITICAL'
            elif ev in ('PORT_SCAN', 'PRIVILEGE_ESCALATION'): sev = 'HIGH'
            elif ev in ('SUSPICIOUS_LOGIN', 'LOGIN_FAILED'): sev = 'MEDIUM'
            
            if severity and severity != 'All' and severity != sev:
                continue
                
            records.append({
                'id': str(r['id']),
                'db_id': r['id'],
                'timestamp': r['timestamp'],
                'username': r['username'],
                'ip_address': r['ip_address'],
                'event_type': r['event_type'],
                'severity': sev,
                'status': r['status'],
                'details': r['details']
            })

    conn.close()
    return records


@app.route('/api/reports-preview')
@login_required
def api_reports_preview():
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 10))
    
    records = query_reports_data(request.args)
    total_records = len(records)
    total_pages = (total_records + per_page - 1) // per_page
    
    # Paginate list
    offset = (page - 1) * per_page
    paginated_records = records[offset : offset + per_page]
    
    # Compute ranges counts
    alerts_count = sum(1 for r in records if r['severity'] in ('CRITICAL', 'HIGH', 'MEDIUM'))
    crit_count = sum(1 for r in records if r['severity'] == 'CRITICAL')
    
    return jsonify({
        'records': paginated_records,
        'total_records': total_records,
        'total_pages': total_pages,
        'page': page,
        'per_page': per_page,
        'total_alerts': alerts_count,
        'critical_alerts': crit_count
    })


@app.route('/api/reports-pdf')
@login_required
def api_reports_pdf():
    records = query_reports_data(request.args)
    
    # Compute counts
    high_count = sum(1 for r in records if r['severity'] == 'HIGH')
    crit_count = sum(1 for r in records if r['severity'] == 'CRITICAL')
    
    stats = {
        'high': high_count,
        'critical': crit_count
    }
    
    filters = {
        'preset': request.args.get('preset', 'All Logs'),
        'date': request.args.get('date_range') or 'All',
        'time': request.args.get('time_range') or 'All Time',
        'severity': request.args.get('severity') or 'All',
        'event_type': request.args.get('event_type') or 'All',
        'ip_address': request.args.get('ip_address') or 'All',
        'username': request.args.get('username') or 'All'
    }
    
    return render_template(
        'pdf_report.html', 
        records=records[:500], # Limit to 500 in print for rendering speed
        stats=stats,
        filters=filters,
        current_time=datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    )


@app.route('/api/reports-export')
@login_required
def api_reports_export():
    export_format = request.args.get('format', 'csv').lower()
    records = query_reports_data(request.args)
    
    # Limit max export records count to 50000
    records = records[:50000]

    filename = f"soc_report_{datetime.now().strftime('%Y%m%d%H%M%S')}"

    # JSON export format
    if export_format == 'json':
        json_data = json.dumps(records, indent=4)
        from io import BytesIO
        buffer = BytesIO(json_data.encode('utf-8'))
        return send_file(
            buffer,
            mimetype='application/json',
            as_attachment=True,
            download_name=f"{filename}.json"
        )
        
    # Excel XML / tab separated format which Excel parses natively
    elif export_format == 'excel':
        import csv
        from io import StringIO
        si = StringIO()
        cw = csv.writer(si, delimiter='\t')
        cw.writerow(['Record ID', 'Timestamp', 'Username/Operator', 'Source IP Address', 'Event Type/Alert', 'Severity Metric', 'Resolution Status', 'Details'])
        for r in records:
            cw.writerow([r['id'], r['timestamp'], r['username'], r['ip_address'], r['event_type'], r['severity'], r['status'], r['details']])
            
        output = si.getvalue()
        return send_file(
            StringIO(output),
            mimetype='application/vnd.ms-excel',
            as_attachment=True,
            download_name=f"{filename}.xls"
        )
        
    # Default CSV export format
    else:
        import csv
        from io import StringIO
        si = StringIO()
        cw = csv.writer(si)
        cw.writerow(['Record ID', 'Timestamp', 'Username/Operator', 'Source IP Address', 'Event Type/Alert', 'Severity Metric', 'Resolution Status', 'Details'])
        for r in records:
            cw.writerow([r['id'], r['timestamp'], r['username'], r['ip_address'], r['event_type'], r['severity'], r['status'], r['details']])
            
        output = si.getvalue()
        return send_file(
            StringIO(output),
            mimetype='text/csv',
            as_attachment=True,
            download_name=f"{filename}.csv"
        )


@app.route('/api/run-detection', methods=['POST'])
@login_required
def api_run_detection():
    alerts_count = run_detection_rules()
    return jsonify({
        'success': True,
        'alerts_generated': alerts_count
    })

# ------------------------------------------------------------------
# BROWSER AUTO-LAUNCH THREAD
# ------------------------------------------------------------------
def open_browser():
    """Timer callback to automatically open dashboard login page."""
    webbrowser.open('http://127.0.0.1:5000/login')

# ------------------------------------------------------------------
# APP SERVER STARTUP
# ------------------------------------------------------------------
if __name__ == '__main__':
    # Initialize application schema and mock logs data once
    init_application()
    
    # Run browser auto open only in the master thread (Flask reloader safety check)
    if os.environ.get("WERKZEUG_RUN_MAIN") == "true" or not app.debug:
        threading.Timer(1.5, open_browser).start()
        
    print("Starting Mini SOC Lab Flask Server on http://127.0.0.1:5000/ ...")
    app.run(host='127.0.0.1', port=5000, debug=False)
