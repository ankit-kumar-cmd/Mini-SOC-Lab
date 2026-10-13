# Mini SOC Lab - Prototype Operations Center Dashboard

This is an internship-level cybersecurity dashboard featuring real-time event monitoring, automated threat detection rule parsing, calculated logic metrics, visual analytics, and compliance tools.

Designed with a premium "Glassmorphism" dark theme, the dashboard offers a fully integrated SIEM (Security Information and Event Management) console experience.

---

## Project Overview

The Mini SOC Lab is designed to analyze Android network threat signatures, host port scans, login attempts, and authentication anomalies.
Upon startup, the backend automatically generates **exactly 5,000 real cybersecurity events** and processes them through an integrated threat correlation engine to trigger alerts based on custom detection rules.

### Key Features
* **Authentication Sentinel**: A standard authentication portal that secures session routes.
* **Overview Command Center**: Executive KPI cards, event distribution charts, timeline counters, and a summary of recent alerts/logs.
* **Analytics Deep-Dive**: Visual charts displaying event distribution by severity and category, attacker profiles, and a weekly (Monday–Sunday) activity intensity heatmap. * **Threat Status Center**: A dashboard enabling analysts to sort, filter, and examine raw payload details, as well as update threat statuses (e.g., New, In-Progress, Closed) in real-time. * **Raw Log Viewer**: A detailed viewer for all logged records that supports full-text search, pagination, and multi-condition filtering.
* **Compliance Report Center**: A facility for generating custom reports, allowing you to compile data and download it in **CSV**, **JSON**, or **Excel (.xls)** formats, or print it as a formatted **PDF**.
* **Diagnostic Monitors**: Tools for monitoring application diagnostics (themes, auto-refresh rates, sound alerts) alongside raw system health metrics (OS metrics, directory structure, Python/Flask versions).

---

## Architecture Diagram

```
                 +-------------------------------------------------+
                 |                Browser Frontend                 |
                 |      (HTML5, Vanilla CSS, JS, Chart.js)        |
                 +--------+-------------------------------+---------+
                          | AJAX                                  | File Downloads
                          v                                       v
                 +---------------------------------------------------------+
                 |                       Flask Core                        |
                 |                   (Python Backend)                      |
                 +---+------------------------+------------------------+---+
                     |                        |                        |
                     | Ingest                 | Detection              | Query
                     v                        v                        v
        +------------+------------+  +--------+------------+  +--------+------------+
        |      Log Generator      |  |  Detection Engine   |  |      Database       |
        |  (5000 Realistic Logs)  |  | (7 Correlation Rules)|  |  (SQLite - soc.db)  |
        +-------------------------+  +---------------------+  +---------------------+
                                              | Sync
                                              v
                                     +--------+------------+
                                     |     alerts.json     |
                                     +---------------------+
```

---

## Folder Structure

```
Mini_SOC_Lab/
│
├── main.py              # Flask server and web routes controller
├── database.py          # SQLite database connection setup and table schemas
├── log_generator.py     # Generates exactly 5000 realistic audit events
├── detector.py          # Executes threat detection rules on database records
├── soc.db               # SQLite database file (generated on startup)
├── alerts.json          # Export-compliant JSON copy of threat alerts
├── requirements.txt     # Python environment dependencies
├── README.md            # Project guide and portfolio summary
│
├── static/
│   ├── style.css        # Premium dark theme and glassmorphism styling
│   └── script.js        # Chart.js configs, AJAX filters, and export logic
│
└── templates/
    ├── layout.html      # Shared master template (sidebar, header, modal)
    ├── login.html       # Standalone authorized access portal
    ├── overview.html    # Command center dashboard
    ├── analytics.html   # Charts layout and heatmap matrix
    ├── alerts.html      # Security incidents management interface
    ├── logs.html        # Raw event audit database viewer
    ├── reports.html     # Compliance reports exporter configuration
    └── pdf_report.html  # Print-friendly audit template (window.print() trigger)
```

---

## Installation Guide

### Prerequisites
* Python 3.8 or newer
* Standard modern web browser

### Setup Steps
1. **Install dependencies**:
```bash
pip install -r requirements.txt
```
2. **Run the application**:
```bash
python main.py
```
* *Note:* Upon startup, the script will automatically initialize SQLite tables, populate them with exactly 5,000 logs, process detection rules, generate alerts, start the Flask service, and launch the web browser interface at `http://127.0.0.1:5000/`.

---

## Usage Guide

### 1. Authorization
Log in to the interface using the default administrator credentials:
* **Security ID (Username):** `admin`
* **Access Code (Password):** `admin123`

### 2. Threat Monitoring
* View the **Overview** dashboard to analyze the current corporate threat score.
* Navigate to **Analytics** to filter logs and examine activity trends.
* Open **Security Alerts** to view and act on incoming threats. Update the alert status directly to *Investigating* or *Closed* using the list dropdown. Click the **Eye Icon** to open the payload details modal.

### 3. Compliance Exporting
* Go to **Download Report**.
* Select the report type (preset buttons) or create a custom filter structure.
* Choose the export format: **CSV**, **PDF**, **Excel**, or **JSON**.
* Click **Download Report**. ---

## Threat Detection Rules

| Rule ID | Name / Trigger | Target Severity | Event Description |
| :--- | :--- | :--- | :--- |
| **Rule 1** | Failed Logins Spike | `HIGH` | Triggers when an origin IP fails to log in more than 5 times. |
| **Rule 2** | Brute Force Attack | `CRITICAL` | Triggers when an origin IP makes more than 20 attempts (successes + failures). |
| **Rule 3** | Late-Night Login | `MEDIUM` | Triggers on any authentication event between 12 AM and 5 AM. |
| **Rule 4** | Firewall Port Scan | `HIGH` | Triggers upon a match with any PORT_SCAN log signature. |
| **Rule 5** | Endpoint Malware | `CRITICAL` | Alerts when Trojan or reverse shell activity is detected. |
| **Rule 6** | Privilege Escalation | `HIGH` | Alerts on unauthorized transition to root (UID 0) or sudo errors. |
| **Rule 7** | Suspicious Location | `MEDIUM` | Triggers on an unusual administrative geolocation login. | ---

## Resume and Portfolio Details

### Resume Details (For Cybersecurity/Full-Stack Engineers)
> **Cybersecurity Operations & Full-Stack Developer**
> * Developed an enterprise-level Security Operations Center (SOC) dashboard using Python (Flask), SQLite, and Chart.js, designed to function like a high-performance SIEM system.
> * Built an asynchronous log injection generator that creates 5,000 realistic cybersecurity events and runs a stateful threat correlation engine to capture firewall port sweeps, brute-force intrusions, and after-hours credential misuse.
> * Implemented multi-format report processors (CSV, JSON, Excel, and PDF) supporting full-text regex filter queries, alongside diagnostic metrics displaying raw database size and system runtime profiles.

### GitHub Details
> 🛡️ An enterprise-grade, high-fidelity Security Operations Center (SOC) SIEM dashboard built using Python, Flask, SQLite, and Chart.js. It simulates realistic cybersecurity incidents, threat correlation rules, triaging workflows, and compliance reporting exports.