# Mini SOC Lab – Security Operations Center Dashboard

An enterprise-style cybersecurity dashboard that provides real-time security events monitoring, automated threat detection rule parsing, structured log queries, visual analytics dashboards, and compliance reporting tools. 

Designed with a premium glassmorphism dark-cybersecurity theme, this dashboard simulates a fully integrated Security Information and Event Management (SIEM) console.

---

## Project Overview

Mini SOC Lab is structured to analyze endpoint threat signatures, host port scans, login attempts, and authentication anomalies. 
Upon initialization, the backend automatically generates **exactly 5000 realistic cybersecurity events** and processes them through an integrated Threat Correlation Engine to raise high-fidelity alerts based on custom detection rules.

### Key Features
* **Authentication Sentinel**: Standardized authentication portal protecting all session routes.
* **Overview Command Center**: Executive KPI cards, security event distribution charts, timeline counters, and recent alerts/logs summaries.
* **Analytics Deep-Dive**: Visual charts illustrating alerts by severity, events by class, attacker source distributions, and an interactive Mon-Sun activity intensity heatmap matrix.
* **Threat Alert Center**: Alerts database management grid enabling analysts to sort, filter, investigate raw payload details, and update alert statuses (New, Investigating, Closed) in real-time.
* **Raw Audit Log Viewer**: Detailed view of all audit records supporting full-text search, pagination, and multi-conditional filters.
* **Compliance Report Center**: Custom report generation utility allowing queries to be compiled and downloaded in **CSV**, **JSON**, **Excel (.xls)**, or printed as a clean **PDF** format.
* **Diagnostic Settings**: Dynamic parameters configuration (Theme, Auto-Refresh rate, sound warnings) along with raw system health metrics (Platform OS details, database file size, Python/Flask versions).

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
* Python 3.8 or higher
* Standard modern web browser

### Setup Steps
1. **Clone or navigate** to the project directory:
   ```bash
   cd "c:\Users\kanki\Videos\Mini SOC Lab"
   ```
2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
3. **Run the application**:
   ```bash
   python main.py
   ```
   * *Note:* On startup, the script will automatically initialize the SQLite tables, populate them with exactly 5000 logs, process detection rules, generate alerts, boot the Flask service, and launch the web browser interface at `http://127.0.0.1:5000/`.

---

## Usage Guide

### 1. Authorization
Log into the interface using the default Administrator credentials:
* **Security ID (Username):** `admin`
* **Access Code (Password):** `admin123`

### 2. Monitoring threats
* Review the **Overview** dashboard to analyze the current corporate Threat Score.
* Navigate to **Analytics** to filter logs and examine activity trends.
* Open **Security Alerts** to triage incoming threats. Update alert statuses to *Investigating* or *Closed* directly from the list dropdowns. Click the **Eye Icon** to open the payload details modal.

### 3. Compliance Exporting
* Navigate to **Download Report**.
* Select a report type (preset buttons) or build a custom filter structure.
* Pick an export format: **CSV**, **PDF**, **Excel**, or **JSON**.
* Click **Download Report**.

---

## Threat Detection Rules

| Rule ID | Name / Trigger | Target Severity | Incident Description |
| :--- | :--- | :--- | :--- |
| **Rule 1** | Failed Logins Spike | `HIGH` | Raised when an origin IP records >5 login failures. |
| **Rule 2** | Brute Force Attack | `CRITICAL` | Raised when an origin IP records >20 attempts (Success+Fail). |
| **Rule 3** | Late-Night Login | `MEDIUM` | Triggered by any authentication events between 12 AM and 5 AM. |
| **Rule 4** | Firewall Port Scan | `HIGH` | Triggered by any matching PORT_SCAN log signatures. |
| **Rule 5** | Endpoint Malware | `CRITICAL` | Raised on detection of Trojan or reverse shell activity. |
| **Rule 6** | Privilege Escalation | `HIGH` | Raised on unauthorized transitions to root (UID 0) or sudo errors. |
| **Rule 7** | Suspicious Location | `MEDIUM` | Triggered by anomalous administrative geolocations logins. |

---

## Resume & Portfolio Descriptions

### Resume Description (For Cybersecurity/Full Stack Engineers)
> **Cybersecurity Operations & Full Stack Developer**
> * Developed an enterprise-style Security Operations Center (SOC) dashboard utilizing Python (Flask), SQLite, and Chart.js, designed to mimic high-performance SIEM systems.
> * Engineered an asynchronous log ingestion generator that populates 5,000 realistic cybersecurity events and runs a stateful Threat Correlation Engine to aggregate firewall port sweeps, brute-force incursions, and late-night credential abuse.
> * Implemented multi-format report processors (CSV, JSON, Excel, and PDF) supporting full-text regex filter queries, alongside settings diagnostic metrics rendering raw database size and system runtime profiles.

### GitHub Description
> 🛡️ An enterprise-grade, high-fidelity Security Operations Center (SOC) SIEM dashboard built using Python, Flask, SQLite, and Chart.js. Simulates realistic cybersecurity incidents, threat correlation rules, triaging workflows, and compliance reporting exports.
