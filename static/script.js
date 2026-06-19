// Mini SOC Lab - Dashboard Script

document.addEventListener('DOMContentLoaded', function() {
    // 1. Time Indicator in Header
    updateHeaderTime();
    setInterval(updateHeaderTime, 1000);

    // 2. Sidebar Collapse Toggle
    const menuToggle = document.getElementById('menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const mainContent = document.querySelector('.main-content');
    if (menuToggle && sidebar && mainContent) {
        menuToggle.addEventListener('click', function() {
            sidebar.classList.toggle('collapsed');
            mainContent.classList.toggle('sidebar-collapsed');
        });
    }

    // 3. Settings Tabs Routing
    setupSettingsTabs();

    // 4. Modal Window Event Listeners
    setupModals();

    // 5. Detect and initialize specific page controllers
    const pathname = window.location.pathname;
    if (pathname === '/' || pathname === '/overview') {
        initOverviewPage();
    } else if (pathname === '/analytics') {
        initAnalyticsPage();
    } else if (pathname === '/alerts') {
        initAlertsPage();
    } else if (pathname === '/logs') {
        initLogsPage();
    } else if (pathname === '/reports') {
        initReportsPage();
    }

    // 6. Action Hooks for Detection Engine
    setupDetectionEngineBtn();
    
    // 7. Auto refresh trigger
    setupAutoRefresh();

    // 8. User Profile Dropdown Menu
    setupProfileDropdown();
});

// Helper: Format Dates nicely
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' };
    return new Date(dateString).toLocaleDateString('en-US', options);
}

// 1. Live Header Clock
function updateHeaderTime() {
    const timeDisplay = document.getElementById('header-time-display');
    if (timeDisplay) {
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
        const timeStr = now.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
        timeDisplay.innerHTML = `<i class="far fa-calendar-alt"></i> ${dateStr} &nbsp;&nbsp;|&nbsp;&nbsp; <i class="far fa-clock"></i> ${timeStr}`;
    }
}

// 3. Settings Tabs
function setupSettingsTabs() {
    const tabs = document.querySelectorAll('.settings-tab-btn');
    const panes = document.querySelectorAll('.settings-tab-pane');
    if (tabs.length && panes.length) {
        tabs.forEach(tab => {
            tab.addEventListener('click', function() {
                const target = this.getAttribute('data-tab');
                tabs.forEach(t => t.classList.remove('active'));
                panes.forEach(p => p.classList.remove('active'));
                
                this.classList.add('active');
                const activePane = document.getElementById(`tab-${target}`);
                if (activePane) activePane.classList.add('active');
            });
        });
    }
}

// 4. Modal manager
let activeModalOverlay = null;

function setupModals() {
    const modalOverlay = document.getElementById('details-modal');
    const modalClose = document.getElementById('modal-close-btn');
    if (modalOverlay && modalClose) {
        activeModalOverlay = modalOverlay;
        modalClose.addEventListener('click', closeModal);
        modalOverlay.addEventListener('click', function(e) {
            if (e.target === modalOverlay) closeModal();
        });
    }
}

function openModal(title, bodyHtml) {
    if (activeModalOverlay) {
        document.getElementById('modal-title-text').innerText = title;
        document.getElementById('modal-body-content').innerHTML = bodyHtml;
        activeModalOverlay.classList.add('active');
    }
}

function closeModal() {
    if (activeModalOverlay) {
        activeModalOverlay.classList.remove('active');
    }
}

// 6. Action: Run Detection Engine
function setupDetectionEngineBtn() {
    const runBtn = document.getElementById('run-detection-btn');
    if (runBtn) {
        runBtn.addEventListener('click', function(e) {
            e.preventDefault();
            runBtn.disabled = true;
            const originalHTML = runBtn.innerHTML;
            runBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Running Detector...`;
            
            fetch('/api/run-detection', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            })
            .then(res => res.json())
            .then(data => {
                showToast(`Detection Engine executed. Processed alerts successfully!`, 'success');
                setTimeout(() => {
                    window.location.reload();
                }, 1200);
            })
            .catch(err => {
                showToast(`Failed to run detection engine.`, 'error');
                runBtn.disabled = false;
                runBtn.innerHTML = originalHTML;
            });
        });
    }
}

// Toast notification helper
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast-notif ${type}`;
    toast.style.position = 'fixed';
    toast.style.bottom = '20px';
    toast.style.right = '20px';
    toast.style.padding = '12px 24px';
    toast.style.borderRadius = '8px';
    toast.style.color = '#fff';
    toast.style.fontWeight = '600';
    toast.style.fontSize = '13px';
    toast.style.zIndex = '9999';
    toast.style.boxShadow = '0 4px 15px rgba(0,0,0,0.3)';
    toast.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
    toast.style.display = 'flex';
    toast.style.alignItems = 'center';
    toast.style.gap = '10px';
    
    let icon = '<i class="fas fa-check-circle"></i>';
    let bg = '#10B981';
    if (type === 'error') {
        icon = '<i class="fas fa-times-circle"></i>';
        bg = '#EF4444';
    } else if (type === 'info') {
        icon = '<i class="fas fa-info-circle"></i>';
        bg = '#3B82F6';
    }
    
    toast.style.backgroundColor = bg;
    toast.innerHTML = `${icon} <span>${message}</span>`;
    
    document.body.appendChild(toast);
    
    // Fade in
    toast.style.transform = 'translateY(20px)';
    toast.style.opacity = '0';
    setTimeout(() => {
        toast.style.transform = 'translateY(0)';
        toast.style.opacity = '1';
    }, 50);
    
    // Fade out and remove
    setTimeout(() => {
        toast.style.transform = 'translateY(20px)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// 7. Auto Refresh configuration
function setupAutoRefresh() {
    const refreshToggle = document.getElementById('auto-refresh-toggle');
    if (refreshToggle) {
        // Retrieve settings check state
        let intervalId = null;
        
        function triggerRefresh() {
            if (refreshToggle.checked) {
                const pathname = window.location.pathname;
                if (pathname === '/' || pathname === '/overview') {
                    loadOverviewData();
                } else if (pathname === '/analytics') {
                    applyAnalyticsFilters();
                } else if (pathname === '/alerts') {
                    applyAlertsFilters();
                } else if (pathname === '/logs') {
                    loadLogsData();
                }
            }
        }
        
        refreshToggle.addEventListener('change', function() {
            if (this.checked) {
                intervalId = setInterval(triggerRefresh, 15000); // 15s refresh
                showToast("Auto-refresh enabled (15s)", "info");
            } else {
                if (intervalId) clearInterval(intervalId);
                showToast("Auto-refresh disabled", "info");
            }
        });
        
        // Initial setup
        if (refreshToggle.checked) {
            intervalId = setInterval(triggerRefresh, 15000);
        }
    }
}


// ==========================================
// PAGE CONTROLLER: OVERVIEW
// ==========================================
let eventDistChart = null;
let eventTimelineChart = null;

function initOverviewPage() {
    loadOverviewData();
}

function loadOverviewData() {
    fetch('/api/overview-data')
    .then(res => res.json())
    .then(data => {
        // Update stats values
        document.getElementById('stat-total-logs').innerText = data.total_logs.toLocaleString();
        document.getElementById('stat-alerts').innerText = data.total_alerts.toLocaleString();
        document.getElementById('stat-critical').innerText = data.critical_alerts.toLocaleString();
        document.getElementById('stat-failed').innerText = data.failed_logins.toLocaleString();
        document.getElementById('stat-top-ip').innerText = data.top_ip || 'N/A';
        
        // Update threat gauge
        const threatScore = data.threat_score;
        const progressCircle = document.querySelector('.radial-progress .progress-circle');
        const scoreText = document.querySelector('.radial-progress .gauge-value');
        if (progressCircle && scoreText) {
            scoreText.innerText = threatScore + '%';
            // Circumference of 90px diameter circle is ~251.2
            const circumference = 251.2;
            const strokeDashoffset = circumference - (threatScore / 100) * circumference;
            progressCircle.style.strokeDasharray = circumference;
            progressCircle.style.strokeDashoffset = strokeDashoffset;
            
            // Color threat score gauge base
            if (threatScore >= 75) progressCircle.style.stroke = '#EF4444'; // critical
            else if (threatScore >= 50) progressCircle.style.stroke = '#F97316'; // high
            else if (threatScore >= 25) progressCircle.style.stroke = '#EAB308'; // medium
            else progressCircle.style.stroke = '#3B82F6'; // low
        }
        
        // Threat Activity Monitor Cards
        document.getElementById('monitor-critical').innerText = data.critical_alerts;
        document.getElementById('monitor-high').innerText = data.high_alerts;
        document.getElementById('monitor-medium').innerText = data.medium_alerts;
        document.getElementById('monitor-low').innerText = data.low_alerts;

        // Render Security Events Distribution (Donut Chart)
        const ctxDist = document.getElementById('securityEventsDistribution');
        if (ctxDist) {
            const chartData = {
                labels: Object.keys(data.event_dist),
                datasets: [{
                    data: Object.values(data.event_dist),
                    backgroundColor: [
                        '#10B981', // LOGIN_SUCCESS
                        '#EF4444', // LOGIN_FAILED
                        '#F97316', // PORT_SCAN
                        '#3B82F6', // MALWARE_ACTIVITY
                        '#8B5CF6', // BRUTE_FORCE
                        '#EC4899', // PRIVILEGE_ESCALATION
                        '#EAB308'  // SUSPICIOUS_LOGIN
                    ],
                    borderWidth: 1,
                    borderColor: '#1E293B'
                }]
            };
            
            if (eventDistChart) eventDistChart.destroy();
            eventDistChart = new Chart(ctxDist, {
                type: 'doughnut',
                data: chartData,
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'right',
                            labels: { color: '#F8FAFC', font: { size: 11 } }
                        }
                    },
                    cutout: '65%'
                }
            });
        }

        // Render Security Events Timeline (Line Chart)
        const ctxTimeline = document.getElementById('securityEventsTimeline');
        if (ctxTimeline) {
            const labels = data.timeline_data.labels;
            const counts = data.timeline_data.values;
            
            let gradient = ctxTimeline.getContext('2d').createLinearGradient(0, 0, 0, 250);
            gradient.addColorStop(0, 'rgba(59, 130, 246, 0.4)');
            gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

            if (eventTimelineChart) eventTimelineChart.destroy();
            eventTimelineChart = new Chart(ctxTimeline, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Events',
                        data: counts,
                        borderColor: '#3B82F6',
                        borderWidth: 2,
                        fill: true,
                        backgroundColor: gradient,
                        tension: 0.4,
                        pointRadius: 2,
                        pointHoverRadius: 5
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: '#94A3B8', font: { size: 10 } }
                        },
                        y: {
                            grid: { color: '#334155' },
                            ticks: { color: '#94A3B8', font: { size: 10 } }
                        }
                    }
                }
            });
        }

        // Render Recent Alerts Table
        const alertsTableBody = document.querySelector('#recent-alerts-table tbody');
        if (alertsTableBody) {
            alertsTableBody.innerHTML = '';
            if (data.recent_alerts.length === 0) {
                alertsTableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No recent alerts found.</td></tr>`;
            }
            data.recent_alerts.forEach(alert => {
                const severityClass = alert.severity.toLowerCase();
                const statusClass = `status-${alert.status.toLowerCase()}`;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${alert.id}</strong></td>
                    <td>${formatDate(alert.timestamp)}</td>
                    <td><span class="badge ${severityClass}">${alert.severity}</span></td>
                    <td>${alert.alert_type}</td>
                    <td><code>${alert.ip_address}</code></td>
                `;
                alertsTableBody.appendChild(row);
            });
        }

        // Render Recent Logs Table
        const logsTableBody = document.querySelector('#recent-logs-table tbody');
        if (logsTableBody) {
            logsTableBody.innerHTML = '';
            if (data.recent_logs.length === 0) {
                logsTableBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No recent logs found.</td></tr>`;
            }
            data.recent_logs.forEach(log => {
                const statusClass = log.status.toLowerCase();
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${formatDate(log.timestamp)}</td>
                    <td><code>${log.username}</code></td>
                    <td><code>${log.ip_address}</code></td>
                    <td>${log.event_type}</td>
                    <td><span class="badge ${statusClass}">${log.status}</span></td>
                `;
                logsTableBody.appendChild(row);
            });
        }
    })
    .catch(err => {
        console.error("Error loading overview data:", err);
    });
}


// ==========================================
// PAGE CONTROLLER: ANALYTICS
// ==========================================
let alySeverityChart = null;
let alyEventDistChart = null;
let alyTimelineChart = null;
let alyIPsChart = null;
let alyAuthChart = null;

function initAnalyticsPage() {
    // Attach event listeners to filters sidebar
    const applyBtn = document.getElementById('apply-analytics-filters');
    const resetBtn = document.getElementById('reset-analytics-filters');
    
    if (applyBtn) {
        applyBtn.addEventListener('click', function(e) {
            e.preventDefault();
            applyAnalyticsFilters();
        });
    }
    
    if (resetBtn) {
        resetBtn.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('filter-date-range').value = '';
            document.getElementById('filter-time-range').value = 'All';
            document.getElementById('filter-event-type').value = 'All';
            document.getElementById('filter-severity').value = 'All';
            document.getElementById('filter-ip').value = '';
            document.getElementById('filter-username').value = '';
            applyAnalyticsFilters();
        });
    }

    applyAnalyticsFilters();
}

function applyAnalyticsFilters() {
    const dateRange = document.getElementById('filter-date-range') ? document.getElementById('filter-date-range').value : '';
    const timeRange = document.getElementById('filter-time-range') ? document.getElementById('filter-time-range').value : '';
    const eventType = document.getElementById('filter-event-type') ? document.getElementById('filter-event-type').value : '';
    const severity = document.getElementById('filter-severity') ? document.getElementById('filter-severity').value : '';
    const ipAddress = document.getElementById('filter-ip') ? document.getElementById('filter-ip').value : '';
    const username = document.getElementById('filter-username') ? document.getElementById('filter-username').value : '';
    
    const params = new URLSearchParams({
        date_range: dateRange,
        time_range: timeRange,
        event_type: eventType,
        severity: severity,
        ip_address: ipAddress,
        username: username
    });
    
    fetch(`/api/analytics-data?${params.toString()}`)
    .then(res => res.json())
    .then(data => {
        // Update stats
        document.getElementById('aly-total-logs').innerText = data.total_logs.toLocaleString();
        document.getElementById('aly-total-alerts').innerText = data.total_alerts.toLocaleString();
        document.getElementById('aly-critical').innerText = data.critical_alerts.toLocaleString();
        document.getElementById('aly-unique-ips').innerText = data.unique_ips.toLocaleString();
        document.getElementById('aly-event-types').innerText = data.event_types_count;
        document.getElementById('aly-resp-time').innerText = data.avg_response_time;
        
        // 1. Alerts by Severity
        const ctxSeverity = document.getElementById('alyAlertsBySeverity');
        if (ctxSeverity) {
            const chartData = {
                labels: Object.keys(data.alerts_severity_dist),
                datasets: [{
                    data: Object.values(data.alerts_severity_dist),
                    backgroundColor: ['#EF4444', '#F97316', '#EAB308', '#3B82F6'],
                    borderWidth: 1,
                    borderColor: '#1E293B'
                }]
            };
            if (alySeverityChart) alySeverityChart.destroy();
            alySeverityChart = new Chart(ctxSeverity, {
                type: 'doughnut',
                data: chartData,
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right', labels: { color: '#F8FAFC', font: { size: 10 } } }
                    },
                    cutout: '60%'
                }
            });
        }
        
        // 2. Logs by Event Type
        const ctxEventDist = document.getElementById('alyLogsByEventType');
        if (ctxEventDist) {
            const chartData = {
                labels: Object.keys(data.event_dist),
                datasets: [{
                    data: Object.values(data.event_dist),
                    backgroundColor: ['#10B981', '#EF4444', '#F97316', '#3B82F6', '#8B5CF6', '#EC4899', '#EAB308'],
                    borderWidth: 1,
                    borderColor: '#1E293B'
                }]
            };
            if (alyEventDistChart) alyEventDistChart.destroy();
            alyEventDistChart = new Chart(ctxEventDist, {
                type: 'doughnut',
                data: chartData,
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right', labels: { color: '#F8FAFC', font: { size: 10 } } }
                    },
                    cutout: '60%'
                }
            });
        }
        
        // 3. Events Over Time Line Chart
        const ctxTimeline = document.getElementById('alyEventsOverTime');
        if (ctxTimeline) {
            let gradient = ctxTimeline.getContext('2d').createLinearGradient(0, 0, 0, 250);
            gradient.addColorStop(0, 'rgba(59, 130, 246, 0.4)');
            gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');
            
            if (alyTimelineChart) alyTimelineChart.destroy();
            alyTimelineChart = new Chart(ctxTimeline, {
                type: 'line',
                data: {
                    labels: data.timeline_data.labels,
                    datasets: [{
                        label: 'Events',
                        data: data.timeline_data.values,
                        borderColor: '#3B82F6',
                        borderWidth: 2,
                        fill: true,
                        backgroundColor: gradient,
                        tension: 0.4,
                        pointRadius: 1
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 9 } } },
                        y: { grid: { color: '#334155' }, ticks: { color: '#94A3B8', font: { size: 9 } } }
                    }
                }
            });
        }
        
        // 4. Top Source IPs Horizontal Bar Chart
        const ctxIPs = document.getElementById('alyTopSourceIPs');
        if (ctxIPs) {
            const ips = Object.keys(data.top_source_ips);
            const counts = Object.values(data.top_source_ips);
            
            if (alyIPsChart) alyIPsChart.destroy();
            alyIPsChart = new Chart(ctxIPs, {
                type: 'bar',
                data: {
                    labels: ips,
                    datasets: [{
                        data: counts,
                        backgroundColor: 'rgba(239, 68, 68, 0.75)',
                        borderColor: '#EF4444',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { grid: { color: '#334155' }, ticks: { color: '#94A3B8', font: { size: 9 } } },
                        y: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 9 } } }
                    }
                }
            });
        }
        
        // 5. Login Success vs Failed Donut Chart
        const ctxAuth = document.getElementById('alyLoginSuccessFailed');
        if (ctxAuth) {
            if (alyAuthChart) alyAuthChart.destroy();
            alyAuthChart = new Chart(ctxAuth, {
                type: 'doughnut',
                data: {
                    labels: ['Success', 'Failed'],
                    datasets: [{
                        data: [data.auth_success, data.auth_failed],
                        backgroundColor: ['#10B981', '#EF4444'],
                        borderWidth: 1,
                        borderColor: '#1E293B'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'right', labels: { color: '#F8FAFC', font: { size: 10 } } }
                    },
                    cutout: '60%'
                }
            });
        }

        // 6. Events Heatmap Grid Rendering
        const heatmapWrapper = document.getElementById('alyEventsHeatmap');
        if (heatmapWrapper) {
            renderHeatmapGrid(heatmapWrapper, data.heatmap_data);
        }

        // 7. Event Type Distribution Table
        const distTableBody = document.querySelector('#aly-dist-table tbody');
        if (distTableBody) {
            distTableBody.innerHTML = '';
            let totalCount = Object.values(data.event_dist).reduce((a, b) => a + b, 0);
            Object.entries(data.event_dist).forEach(([type, count]) => {
                const pct = totalCount > 0 ? ((count / totalCount) * 100).toFixed(1) : '0.0';
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${type}</strong></td>
                    <td>${count.toLocaleString()}</td>
                    <td style="color: #10B981; font-weight: 600;">${pct}%</td>
                `;
                distTableBody.appendChild(row);
            });
        }

        // 8. Events Over Time Summary Table
        const summaryTableBody = document.querySelector('#aly-summary-table tbody');
        if (summaryTableBody) {
            summaryTableBody.innerHTML = '';
            data.time_summary.forEach(period => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${period.period}</strong></td>
                    <td>${period.total.toLocaleString()}</td>
                    <td>${period.alerts.toLocaleString()}</td>
                    <td style="color: #EF4444; font-weight: 600;">${period.critical}</td>
                `;
                summaryTableBody.appendChild(row);
            });
        }

        // 9. Top Attacking IPs Table
        const attackersTableBody = document.querySelector('#aly-attackers-table tbody');
        if (attackersTableBody) {
            attackersTableBody.innerHTML = '';
            data.top_attacking_ips.forEach(att => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><code>${att.ip}</code></td>
                    <td>${att.total_alerts}</td>
                    <td style="color: #EF4444; font-weight: 600;">${att.critical_alerts}</td>
                `;
                attackersTableBody.appendChild(row);
            });
        }
    })
    .catch(err => console.error("Error fetching analytics data:", err));
}

function renderHeatmapGrid(container, matrix) {
    container.innerHTML = '';
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    const heatmapContainer = document.createElement('div');
    heatmapContainer.className = 'heatmap-container';
    
    days.forEach((day, dIdx) => {
        const row = document.createElement('div');
        row.className = 'heatmap-row';
        row.innerHTML = `<span class="heatmap-label">${day}</span>`;
        
        const cells = document.createElement('div');
        cells.className = 'heatmap-cells';
        
        for (let hour = 0; hour < 24; hour++) {
            const count = matrix[dIdx][hour] || 0;
            let level = 0;
            if (count > 0 && count <= 5) level = 1;
            else if (count > 5 && count <= 15) level = 2;
            else if (count > 15 && count <= 30) level = 3;
            else if (count > 30 && count <= 50) level = 4;
            else if (count > 50) level = 5;
            
            const cell = document.createElement('div');
            cell.className = `heatmap-cell level-${level}`;
            cell.setAttribute('data-tooltip', `${day} ${hour}:00 - ${count} events`);
            cells.appendChild(cell);
        }
        
        row.appendChild(cells);
        heatmapContainer.appendChild(row);
    });
    
    // Add Hours Legend Row
    const hoursRow = document.createElement('div');
    hoursRow.className = 'heatmap-hours-row';
    for (let h = 0; h < 24; h += 2) {
        const hLabel = document.createElement('span');
        hLabel.className = 'heatmap-hour-label';
        hLabel.style.width = '36px';
        hLabel.innerText = `${h}h`;
        hoursRow.appendChild(hLabel);
    }
    
    heatmapContainer.appendChild(hoursRow);
    
    // Add Legend Bar
    const legend = document.createElement('div');
    legend.className = 'heatmap-legend';
    legend.innerHTML = `
        <span>Low</span>
        <div class="heatmap-legend-box level-0"></div>
        <div class="heatmap-legend-box level-1"></div>
        <div class="heatmap-legend-box level-2"></div>
        <div class="heatmap-legend-box level-3"></div>
        <div class="heatmap-legend-box level-4"></div>
        <div class="heatmap-legend-box level-5"></div>
        <span>High</span>
    `;
    heatmapContainer.appendChild(legend);
    container.appendChild(heatmapContainer);
}


// ==========================================
// PAGE CONTROLLER: SECURITY ALERTS
// ==========================================
let alertPageCurrentPage = 1;
let alertPageTotalPages = 1;
let alertsBySeverityChart = null;
let alertsByStatusChart = null;
let topAlertTypesChart = null;

function initAlertsPage() {
    const applyBtn = document.getElementById('apply-alerts-filters');
    const resetBtn = document.getElementById('reset-alerts-filters');
    const searchInput = document.getElementById('search-alerts-input');
    const refreshBtn = document.getElementById('refresh-alerts-btn');

    if (applyBtn) {
        applyBtn.addEventListener('click', function(e) {
            e.preventDefault();
            alertPageCurrentPage = 1;
            applyAlertsFilters();
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('filter-alerts-date').value = '';
            document.getElementById('filter-alerts-severity').value = 'All';
            document.getElementById('filter-alerts-type').value = 'All';
            document.getElementById('filter-alerts-status').value = 'All';
            document.getElementById('filter-alerts-ip').value = '';
            if (searchInput) searchInput.value = '';
            alertPageCurrentPage = 1;
            applyAlertsFilters();
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', function() {
            alertPageCurrentPage = 1;
            applyAlertsFilters();
        });
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', function() {
            applyAlertsFilters();
        });
    }

    applyAlertsFilters();
}

function applyAlertsFilters() {
    const dateRange = document.getElementById('filter-alerts-date') ? document.getElementById('filter-alerts-date').value : '';
    const severity = document.getElementById('filter-alerts-severity') ? document.getElementById('filter-alerts-severity').value : 'All';
    const alertType = document.getElementById('filter-alerts-type') ? document.getElementById('filter-alerts-type').value : 'All';
    const status = document.getElementById('filter-alerts-status') ? document.getElementById('filter-alerts-status').value : 'All';
    const ipAddress = document.getElementById('filter-alerts-ip') ? document.getElementById('filter-alerts-ip').value : '';
    const searchVal = document.getElementById('search-alerts-input') ? document.getElementById('search-alerts-input').value : '';
    
    const params = new URLSearchParams({
        date: dateRange,
        severity: severity,
        alert_type: alertType,
        status: status,
        ip_address: ipAddress,
        search: searchVal,
        page: alertPageCurrentPage,
        per_page: 10
    });
    
    fetch(`/api/alerts-data?${params.toString()}`)
    .then(res => res.json())
    .then(data => {
        // Update stats
        document.getElementById('stat-total-alerts').innerText = data.stats.total.toLocaleString();
        document.getElementById('stat-critical-alerts').innerText = data.stats.critical.toLocaleString();
        document.getElementById('stat-high-alerts').innerText = data.stats.high.toLocaleString();
        document.getElementById('stat-medium-alerts').innerText = data.stats.medium.toLocaleString();
        document.getElementById('stat-low-alerts').innerText = data.stats.low.toLocaleString();

        // Render Alerts List Table
        const alertsListTableBody = document.querySelector('#alerts-list-table tbody');
        if (alertsListTableBody) {
            alertsListTableBody.innerHTML = '';
            if (data.alerts.length === 0) {
                alertsListTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No matching alerts found.</td></tr>`;
            }
            data.alerts.forEach(alert => {
                const severityClass = alert.severity.toLowerCase();
                const statusClass = `status-${alert.status.toLowerCase()}`;
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${alert.id}</strong></td>
                    <td>${formatDate(alert.timestamp)}</td>
                    <td><span class="badge ${severityClass}">${alert.severity}</span></td>
                    <td>${alert.alert_type}</td>
                    <td><code>${alert.ip_address}</code></td>
                    <td>${alert.description}</td>
                    <td>
                        <select class="filter-control select-status-ajax" data-id="${alert.db_id}" style="padding: 4px 8px; font-size: 11px; width: 120px;">
                            <option value="New" ${alert.status === 'New' ? 'selected' : ''}>New</option>
                            <option value="Investigating" ${alert.status === 'Investigating' ? 'selected' : ''}>Investigating</option>
                            <option value="Closed" ${alert.status === 'Closed' ? 'selected' : ''}>Closed</option>
                        </select>
                    </td>
                    <td>
                        <button class="action-btn view-alert-details-btn" data-info='${JSON.stringify(alert)}' title="View Alert Details">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                `;
                alertsListTableBody.appendChild(row);
            });
            
            // Re-attach status updater hooks
            document.querySelectorAll('.select-status-ajax').forEach(select => {
                select.addEventListener('change', function() {
                    const alertId = this.getAttribute('data-id');
                    const newStatus = this.value;
                    updateAlertStatusAJAX(alertId, newStatus);
                });
            });

            // Re-attach alert details dialog hook
            document.querySelectorAll('.view-alert-details-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const info = JSON.parse(this.getAttribute('data-info'));
                    const html = `
                        <div class="alert-banner ${info.severity.toLowerCase()}" style="margin-bottom: 15px;">
                            <i class="fas fa-exclamation-triangle"></i>
                            <div class="alert-banner-content">
                                <span class="alert-banner-title">${info.alert_type}</span>
                                <span class="alert-banner-desc">${info.description}</span>
                            </div>
                        </div>
                        <div class="detail-row"><span class="detail-label">Alert ID:</span><span class="detail-value"><strong>${info.id}</strong></span></div>
                        <div class="detail-row"><span class="detail-label">Timestamp:</span><span class="detail-value">${formatDate(info.timestamp)}</span></div>
                        <div class="detail-row"><span class="detail-label">Severity:</span><span class="detail-value"><span class="badge ${info.severity.toLowerCase()}">${info.severity}</span></span></div>
                        <div class="detail-row"><span class="detail-label">Source IP:</span><span class="detail-value"><code>${info.ip_address}</code></span></div>
                        <div class="detail-row"><span class="detail-label">Resolution Status:</span><span class="detail-value"><span class="badge status-${info.status.toLowerCase()}">${info.status}</span></span></div>
                        <div class="detail-row"><span class="detail-label">Incident Investigation:</span><span class="detail-value">Analyzed by threat correlation rules. Investigate logs associated with IP address <code>${info.ip_address}</code> in the Event Logs tab for timeline details.</span></div>
                    `;
                    openModal(`Alert Analysis: ${info.id}`, html);
                });
            });
        }

        // Render Pagination
        alertPageTotalPages = data.total_pages;
        renderAlertsPagination(data.total_alerts, data.page, data.per_page);

        // 1. Bottom Chart: Alerts by Severity
        const ctxSeverity = document.getElementById('alertsBySeverity');
        if (ctxSeverity) {
            if (alertsBySeverityChart) alertsBySeverityChart.destroy();
            alertsBySeverityChart = new Chart(ctxSeverity, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(data.charts.severity_dist),
                    datasets: [{
                        data: Object.values(data.charts.severity_dist),
                        backgroundColor: ['#EF4444', '#F97316', '#EAB308', '#3B82F6'],
                        borderWidth: 1,
                        borderColor: '#1E293B'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right', labels: { color: '#F8FAFC', font: { size: 10 } } } },
                    cutout: '60%'
                }
            });
        }

        // 2. Bottom Chart: Alerts by Status
        const ctxStatus = document.getElementById('alertsByStatus');
        if (ctxStatus) {
            if (alertsByStatusChart) alertsByStatusChart.destroy();
            alertsByStatusChart = new Chart(ctxStatus, {
                type: 'doughnut',
                data: {
                    labels: Object.keys(data.charts.status_dist),
                    datasets: [{
                        data: Object.values(data.charts.status_dist),
                        backgroundColor: ['#3B82F6', '#F97316', '#10B981'],
                        borderWidth: 1,
                        borderColor: '#1E293B'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'right', labels: { color: '#F8FAFC', font: { size: 10 } } } },
                    cutout: '60%'
                }
            });
        }

        // 3. Bottom Chart: Top Alert Types
        const ctxTypes = document.getElementById('topAlertTypes');
        if (ctxTypes) {
            const types = Object.keys(data.charts.type_dist);
            const counts = Object.values(data.charts.type_dist);
            if (topAlertTypesChart) topAlertTypesChart.destroy();
            topAlertTypesChart = new Chart(ctxTypes, {
                type: 'bar',
                data: {
                    labels: types,
                    datasets: [{
                        data: counts,
                        backgroundColor: '#EF4444',
                        borderColor: '#EF4444',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { grid: { color: '#334155' }, ticks: { color: '#94A3B8', font: { size: 9 } } },
                        y: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 9 } } }
                    }
                }
            });
        }

        // 4. Bottom List: Recent Critical Alerts
        const criticalList = document.getElementById('recent-critical-list');
        if (criticalList) {
            criticalList.innerHTML = '';
            if (data.charts.recent_critical.length === 0) {
                criticalList.innerHTML = `<div style="text-align: center; font-size: 12px; color: var(--text-muted); padding: 10px;">No recent critical alerts.</div>`;
            }
            data.charts.recent_critical.forEach(alert => {
                const item = document.createElement('div');
                item.className = 'pulse-item';
                item.innerHTML = `
                    <div class="pulse-indicator"></div>
                    <div class="pulse-info">
                        <span class="pulse-title">${alert.alert_type}</span>
                        <p class="pulse-desc">IP: <code>${alert.ip_address}</code> | ${alert.description}</p>
                    </div>
                    <div class="pulse-time">${formatDate(alert.timestamp).split(', ')[1]}</div>
                `;
                criticalList.appendChild(item);
            });
        }
    })
    .catch(err => console.error("Error loading alerts list data:", err));
}

function updateAlertStatusAJAX(id, status) {
    fetch('/api/update-alert-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id, status: status })
    })
    .then(res => res.json())
    .then(data => {
        showToast(`Alert status updated to ${status}`, 'success');
        // Refresh alert charts
        applyAlertsFilters();
    })
    .catch(err => showToast("Failed to update status", "error"));
}

function renderAlertsPagination(totalAlerts, page, perPage) {
    const pagesContainer = document.getElementById('alerts-pagination-pages');
    const labelSpan = document.getElementById('alerts-pagination-label');
    
    if (!pagesContainer || !labelSpan) return;
    
    const startIdx = (page - 1) * perPage + 1;
    const endIdx = Math.min(page * perPage, totalAlerts);
    labelSpan.innerText = totalAlerts > 0 ? `Showing ${startIdx} to ${endIdx} of ${totalAlerts} alerts` : `Showing 0 to 0 of 0 alerts`;
    
    pagesContainer.innerHTML = '';
    
    // Previous button
    const prevBtn = document.createElement('button');
    prevBtn.className = 'pagination-btn';
    prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
    prevBtn.disabled = page === 1;
    prevBtn.addEventListener('click', () => {
        if (alertPageCurrentPage > 1) {
            alertPageCurrentPage--;
            applyAlertsFilters();
        }
    });
    pagesContainer.appendChild(prevBtn);
    
    // Page index buttons
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(alertPageTotalPages, page + 2);
    
    for (let p = startPage; p <= endPage; p++) {
        const pBtn = document.createElement('button');
        pBtn.className = `pagination-btn ${p === page ? 'active' : ''}`;
        pBtn.innerText = p;
        pBtn.addEventListener('click', () => {
            alertPageCurrentPage = p;
            applyAlertsFilters();
        });
        pagesContainer.appendChild(pBtn);
    }
    
    // Next button
    const nextBtn = document.createElement('button');
    nextBtn.className = 'pagination-btn';
    nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
    nextBtn.disabled = page === alertPageTotalPages || alertPageTotalPages === 0;
    nextBtn.addEventListener('click', () => {
        if (alertPageCurrentPage < alertPageTotalPages) {
            alertPageCurrentPage++;
            applyAlertsFilters();
        }
    });
    pagesContainer.appendChild(nextBtn);
}


// ==========================================
// PAGE CONTROLLER: EVENT LOGS
// ==========================================
let logsPageCurrentPage = 1;
let logsPageTotalPages = 1;
let logsActiveQuickFilter = 'All';

function initLogsPage() {
    const searchInput = document.getElementById('search-logs-input');
    const applyBtn = document.getElementById('apply-logs-filters');
    const resetBtn = document.getElementById('reset-logs-filters');
    const exportBtn = document.getElementById('export-logs-csv-btn');
    
    if (applyBtn) {
        applyBtn.addEventListener('click', function(e) {
            e.preventDefault();
            logsPageCurrentPage = 1;
            loadLogsData();
        });
    }
    
    if (resetBtn) {
        resetBtn.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('filter-logs-date').value = '';
            document.getElementById('filter-logs-time').value = 'All';
            document.getElementById('filter-logs-type').value = 'All';
            document.getElementById('filter-logs-status').value = 'All';
            document.getElementById('filter-logs-ip').value = '';
            document.getElementById('filter-logs-username').value = '';
            if (searchInput) searchInput.value = '';
            
            // Reset quick filters active state
            document.querySelectorAll('.quick-filter-item').forEach(item => item.classList.remove('active'));
            logsActiveQuickFilter = 'All';
            
            logsPageCurrentPage = 1;
            loadLogsData();
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', function() {
            logsPageCurrentPage = 1;
            loadLogsData();
        });
    }

    // Export CSV from main logs page
    if (exportBtn) {
        exportBtn.addEventListener('click', function(e) {
            e.preventDefault();
            exportLogsToCSV();
        });
    }

    // Setup Quick Filters
    setupLogsQuickFilters();

    loadLogsData();
}

function setupLogsQuickFilters() {
    const items = document.querySelectorAll('.quick-filter-item');
    items.forEach(item => {
        item.addEventListener('click', function() {
            const filterType = this.getAttribute('data-filter');
            
            // Toggle active visual state
            items.forEach(i => i.classList.remove('active'));
            
            if (logsActiveQuickFilter === filterType) {
                // If clicking active, disable it
                logsActiveQuickFilter = 'All';
            } else {
                this.classList.add('active');
                logsActiveQuickFilter = filterType;
            }
            
            // Sync this selection with the primary event-type select box
            const selectBox = document.getElementById('filter-logs-type');
            if (selectBox) {
                if (logsActiveQuickFilter === 'All') {
                    selectBox.value = 'All';
                } else if (logsActiveQuickFilter === 'Failed Logins') {
                    selectBox.value = 'LOGIN_FAILED';
                } else if (logsActiveQuickFilter === 'Brute Force') {
                    selectBox.value = 'BRUTE_FORCE';
                } else if (logsActiveQuickFilter === 'Malware Activity') {
                    selectBox.value = 'MALWARE_ACTIVITY';
                } else if (logsActiveQuickFilter === 'Port Scan') {
                    selectBox.value = 'PORT_SCAN';
                } else if (logsActiveQuickFilter === 'Privilege Escalation') {
                    selectBox.value = 'PRIVILEGE_ESCALATION';
                } else if (logsActiveQuickFilter === 'Suspicious Login') {
                    selectBox.value = 'SUSPICIOUS_LOGIN';
                }
            }

            logsPageCurrentPage = 1;
            loadLogsData();
        });
    });
}

function loadLogsData() {
    const dateRange = document.getElementById('filter-logs-date') ? document.getElementById('filter-logs-date').value : '';
    const timeRange = document.getElementById('filter-logs-time') ? document.getElementById('filter-logs-time').value : 'All';
    const eventType = document.getElementById('filter-logs-type') ? document.getElementById('filter-logs-type').value : 'All';
    const status = document.getElementById('filter-logs-status') ? document.getElementById('filter-logs-status').value : 'All';
    const ipAddress = document.getElementById('filter-logs-ip') ? document.getElementById('filter-logs-ip').value : '';
    const username = document.getElementById('filter-logs-username') ? document.getElementById('filter-logs-username').value : '';
    const searchVal = document.getElementById('search-logs-input') ? document.getElementById('search-logs-input').value : '';
    
    const params = new URLSearchParams({
        date: dateRange,
        time_range: timeRange,
        event_type: eventType,
        status: status,
        ip_address: ipAddress,
        username: username,
        search: searchVal,
        page: logsPageCurrentPage,
        per_page: 15
    });
    
    fetch(`/api/logs-data?${params.toString()}`)
    .then(res => res.json())
    .then(data => {
        // Update stats
        document.getElementById('stat-logs-total').innerText = data.stats.total.toLocaleString();
        document.getElementById('stat-logs-today').innerText = data.stats.today.toLocaleString();
        document.getElementById('stat-logs-failed').innerText = data.stats.failed.toLocaleString();
        document.getElementById('stat-logs-ips').innerText = data.stats.unique_ips.toLocaleString();
        document.getElementById('stat-logs-types').innerText = data.stats.event_types_count.toLocaleString();
        
        // Render table
        const logsTableBody = document.querySelector('#event-logs-table tbody');
        if (logsTableBody) {
            logsTableBody.innerHTML = '';
            if (data.logs.length === 0) {
                logsTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No logs match search filters.</td></tr>`;
            }
            data.logs.forEach(log => {
                const statusClass = log.status.toLowerCase();
                const eventClass = log.event_type.toLowerCase();
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${log.id}</strong></td>
                    <td>${formatDate(log.timestamp)}</td>
                    <td><code>${log.username}</code></td>
                    <td><code>${log.ip_address}</code></td>
                    <td><span class="badge ${eventClass}" style="border: 1px solid var(--border-color);">${log.event_type}</span></td>
                    <td><span class="badge ${statusClass}">${log.status}</span></td>
                    <td class="text-truncate" style="max-width: 250px;" title="${log.details}">${log.details}</td>
                    <td>
                        <button class="action-btn view-log-details-btn" data-info='${JSON.stringify(log)}' title="View Raw Log">
                            <i class="fas fa-eye"></i>
                        </button>
                    </td>
                `;
                logsTableBody.appendChild(row);
            });
            
            // Details Modal trigger
            document.querySelectorAll('.view-log-details-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const info = JSON.parse(this.getAttribute('data-info'));
                    const html = `
                        <div class="alert-banner low" style="margin-bottom: 15px;">
                            <i class="fas fa-terminal"></i>
                            <div class="alert-banner-content">
                                <span class="alert-banner-title">Event Class: ${info.event_type}</span>
                                <span class="alert-banner-desc">${info.details}</span>
                            </div>
                        </div>
                        <div class="detail-row"><span class="detail-label">Log Entry ID:</span><span class="detail-value"><strong>${info.id}</strong></span></div>
                        <div class="detail-row"><span class="detail-label">Timestamp:</span><span class="detail-value">${formatDate(info.timestamp)}</span></div>
                        <div class="detail-row"><span class="detail-label">Operating Username:</span><span class="detail-value"><code>${info.username}</code></span></div>
                        <div class="detail-row"><span class="detail-label">Origin IP Address:</span><span class="detail-value"><code>${info.ip_address}</code></span></div>
                        <div class="detail-row"><span class="detail-label">Execution Status:</span><span class="detail-value"><span class="badge ${info.status.toLowerCase()}">${info.status}</span></span></div>
                        <div class="detail-row"><span class="detail-label">Raw Log Message:</span><span class="detail-value"><pre style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 4px; border: 1px solid var(--border-color); font-family: monospace; white-space: pre-wrap;">{
  "id": ${info.id},
  "timestamp": "${info.timestamp}",
  "username": "${info.username}",
  "ip_address": "${info.ip_address}",
  "event_type": "${info.event_type}",
  "status": "${info.status}",
  "details": "${info.details.replace(/"/g, '\\"')}"
}</pre></span></div>
                    `;
                    openModal(`Raw Audit Log Entry #${info.id}`, html);
                });
            });
        }
        
        // Render Pagination
        logsPageTotalPages = data.total_pages;
        renderLogsPagination(data.total_logs, data.page, data.per_page);
    })
    .catch(err => console.error("Error loading logs list data:", err));
}

function renderLogsPagination(totalLogs, page, perPage) {
    const pagesContainer = document.getElementById('logs-pagination-pages');
    const labelSpan = document.getElementById('logs-pagination-label');
    
    if (!pagesContainer || !labelSpan) return;
    
    const startIdx = (page - 1) * perPage + 1;
    const endIdx = Math.min(page * perPage, totalLogs);
    labelSpan.innerText = totalLogs > 0 ? `Showing ${startIdx} to ${endIdx} of ${totalLogs} entries` : `Showing 0 to 0 of 0 entries`;
    
    pagesContainer.innerHTML = '';
    
    // Prev
    const prevBtn = document.createElement('button');
    prevBtn.className = 'pagination-btn';
    prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
    prevBtn.disabled = page === 1;
    prevBtn.addEventListener('click', () => {
        if (logsPageCurrentPage > 1) {
            logsPageCurrentPage--;
            loadLogsData();
        }
    });
    pagesContainer.appendChild(prevBtn);
    
    // Indices
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(logsPageTotalPages, page + 2);
    
    if (startPage > 1) {
        const firstBtn = document.createElement('button');
        firstBtn.className = 'pagination-btn';
        firstBtn.innerText = '1';
        firstBtn.addEventListener('click', () => { logsPageCurrentPage = 1; loadLogsData(); });
        pagesContainer.appendChild(firstBtn);
        
        if (startPage > 2) {
            const dots = document.createElement('span');
            dots.innerText = '...';
            dots.style.margin = '0 4px';
            dots.style.color = 'var(--text-muted)';
            pagesContainer.appendChild(dots);
        }
    }
    
    for (let p = startPage; p <= endPage; p++) {
        const pBtn = document.createElement('button');
        pBtn.className = `pagination-btn ${p === page ? 'active' : ''}`;
        pBtn.innerText = p;
        pBtn.addEventListener('click', () => {
            logsPageCurrentPage = p;
            loadLogsData();
        });
        pagesContainer.appendChild(pBtn);
    }
    
    if (endPage < logsPageTotalPages) {
        if (endPage < logsPageTotalPages - 1) {
            const dots = document.createElement('span');
            dots.innerText = '...';
            dots.style.margin = '0 4px';
            dots.style.color = 'var(--text-muted)';
            pagesContainer.appendChild(dots);
        }
        
        const lastBtn = document.createElement('button');
        lastBtn.className = 'pagination-btn';
        lastBtn.innerText = logsPageTotalPages;
        lastBtn.addEventListener('click', () => { logsPageCurrentPage = logsPageTotalPages; loadLogsData(); });
        pagesContainer.appendChild(lastBtn);
    }
    
    // Next
    const nextBtn = document.createElement('button');
    nextBtn.className = 'pagination-btn';
    nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
    nextBtn.disabled = page === logsPageTotalPages || logsPageTotalPages === 0;
    nextBtn.addEventListener('click', () => {
        if (logsPageCurrentPage < logsPageTotalPages) {
            logsPageCurrentPage++;
            loadLogsData();
        }
    });
    pagesContainer.appendChild(nextBtn);
}

function exportLogsToCSV() {
    const searchVal = document.getElementById('search-logs-input') ? document.getElementById('search-logs-input').value : '';
    const dateVal = document.getElementById('filter-logs-date') ? document.getElementById('filter-logs-date').value : '';
    const timeVal = document.getElementById('filter-logs-time') ? document.getElementById('filter-logs-time').value : 'All';
    const typeVal = document.getElementById('filter-logs-type') ? document.getElementById('filter-logs-type').value : 'All';
    const statusVal = document.getElementById('filter-logs-status') ? document.getElementById('filter-logs-status').value : 'All';
    const ipVal = document.getElementById('filter-logs-ip') ? document.getElementById('filter-logs-ip').value : '';
    const userVal = document.getElementById('filter-logs-username') ? document.getElementById('filter-logs-username').value : '';

    const params = new URLSearchParams({
        date: dateVal,
        time_range: timeVal,
        event_type: typeVal,
        status: statusVal,
        ip_address: ipVal,
        username: userVal,
        search: searchVal,
        export: 'csv'
    });

    window.location.href = `/api/logs-export?${params.toString()}`;
    showToast("Exporting logs matching current filters to CSV...", "info");
}


// ==========================================
// PAGE CONTROLLER: DOWNLOAD REPORT
// ==========================================
let reportActivePreset = 'All Logs';
let reportActiveFormat = 'CSV';
let reportPreviewCurrentPage = 1;
let reportPreviewTotalPages = 1;

function initReportsPage() {
    setupReportPresetSelectors();
    setupReportFormatSelectors();
    
    // Apply filters button
    const applyFiltersBtn = document.getElementById('apply-report-filters');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', function(e) {
            e.preventDefault();
            reportPreviewCurrentPage = 1;
            loadReportPreview();
        });
    }
    
    // Download report button
    const downloadReportBtn = document.getElementById('download-report-trigger-btn');
    if (downloadReportBtn) {
        downloadReportBtn.addEventListener('click', function(e) {
            e.preventDefault();
            triggerReportDownload();
        });
    }

    loadReportPreview();
}

function setupReportPresetSelectors() {
    const btns = document.querySelectorAll('.report-preset-btn');
    btns.forEach(btn => {
        btn.addEventListener('click', function() {
            btns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            reportActivePreset = this.innerText.trim();
            
            // Sync filters based on preset
            syncReportPresetToFilters(reportActivePreset);
            
            reportPreviewCurrentPage = 1;
            loadReportPreview();
        });
    });
}

function syncReportPresetToFilters(preset) {
    const typeSelect = document.getElementById('report-event-type');
    const severitySelect = document.getElementById('report-severity');
    const statusSelect = document.getElementById('report-status');
    
    if (!typeSelect || !severitySelect || !statusSelect) return;
    
    // Reset to defaults
    typeSelect.value = 'All';
    severitySelect.value = 'All';
    statusSelect.value = 'All';
    
    if (preset === 'Security Alerts') {
        // We filter for anomalies/alerts, or let the API handle the type mapping
        severitySelect.value = 'All';
    } else if (preset === 'Failed Logins') {
        typeSelect.value = 'LOGIN_FAILED';
        statusSelect.value = 'Failed';
    }
}

function setupReportFormatSelectors() {
    const cards = document.querySelectorAll('.export-format-card');
    cards.forEach(card => {
        card.addEventListener('click', function() {
            cards.forEach(c => c.classList.remove('active'));
            this.classList.add('active');
            reportActiveFormat = this.getAttribute('data-format');
            
            // Update download button label
            const downloadLabel = document.getElementById('report-download-format-label');
            if (downloadLabel) {
                downloadLabel.innerText = `Download Report (${reportActiveFormat})`;
            }
        });
    });
}

function loadReportPreview() {
    const reportType = reportActivePreset;
    const dateRange = document.getElementById('report-date-range') ? document.getElementById('report-date-range').value : '';
    const timeRange = document.getElementById('report-time-range') ? document.getElementById('report-time-range').value : '';
    const severity = document.getElementById('report-severity') ? document.getElementById('report-severity').value : '';
    const eventType = document.getElementById('report-event-type') ? document.getElementById('report-event-type').value : '';
    const status = document.getElementById('report-status') ? document.getElementById('report-status').value : '';
    const ipAddress = document.getElementById('report-ip') ? document.getElementById('report-ip').value : '';
    const username = document.getElementById('report-username') ? document.getElementById('report-username').value : '';
    const searchVal = document.getElementById('report-search') ? document.getElementById('report-search').value : '';
    
    const params = new URLSearchParams({
        preset: reportType,
        date_range: dateRange,
        time_range: timeRange,
        severity: severity,
        event_type: eventType,
        status: status,
        ip_address: ipAddress,
        username: username,
        search: searchVal,
        page: reportPreviewCurrentPage,
        per_page: 10
    });
    
    fetch(`/api/reports-preview?${params.toString()}`)
    .then(res => res.json())
    .then(data => {
        // Update stats
        document.getElementById('report-stat-records').innerText = data.total_records.toLocaleString();
        document.getElementById('report-stat-alerts').innerText = data.total_alerts.toLocaleString();
        document.getElementById('report-stat-critical').innerText = data.critical_alerts.toLocaleString();
        
        // Render preview table
        const previewTableBody = document.querySelector('#report-preview-table tbody');
        const countSpan = document.getElementById('report-preview-count');
        if (countSpan) {
            countSpan.innerText = `Records Found: ${data.total_records.toLocaleString()}`;
        }
        
        if (previewTableBody) {
            previewTableBody.innerHTML = '';
            if (data.records.length === 0) {
                previewTableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No records found matching configuration filters.</td></tr>`;
            }
            data.records.forEach(rec => {
                const severityClass = rec.severity ? rec.severity.toLowerCase() : 'low';
                const statusClass = rec.status ? rec.status.toLowerCase() : 'success';
                const severityBadge = rec.severity ? `<span class="badge ${severityClass}">${rec.severity}</span>` : `<span class="badge low">LOW</span>`;
                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><strong>${rec.id}</strong></td>
                    <td>${formatDate(rec.timestamp)}</td>
                    <td><code>${rec.username || 'system'}</code></td>
                    <td><code>${rec.ip_address}</code></td>
                    <td>${rec.event_type}</td>
                    <td>${severityBadge}</td>
                    <td><span class="badge status-${statusClass}">${rec.status}</span></td>
                    <td class="text-truncate" style="max-width: 200px;" title="${rec.details}">${rec.details}</td>
                `;
                previewTableBody.appendChild(row);
            });
        }
        
        // Pagination
        reportPreviewTotalPages = data.total_pages;
        renderReportPreviewPagination(data.total_records, data.page, data.per_page);
    })
    .catch(err => console.error("Error loading reports preview:", err));
}

function renderReportPreviewPagination(totalRecords, page, perPage) {
    const pagesContainer = document.getElementById('report-preview-pagination-pages');
    const labelSpan = document.getElementById('report-preview-pagination-label');
    
    if (!pagesContainer || !labelSpan) return;
    
    const startIdx = (page - 1) * perPage + 1;
    const endIdx = Math.min(page * perPage, totalRecords);
    labelSpan.innerText = totalRecords > 0 ? `Showing ${startIdx} to ${endIdx} of ${totalRecords} entries` : `Showing 0 to 0 of 0 entries`;
    
    pagesContainer.innerHTML = '';
    
    // Prev
    const prevBtn = document.createElement('button');
    prevBtn.className = 'pagination-btn';
    prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
    prevBtn.disabled = page === 1;
    prevBtn.addEventListener('click', () => {
        if (reportPreviewCurrentPage > 1) {
            reportPreviewCurrentPage--;
            loadReportPreview();
        }
    });
    pagesContainer.appendChild(prevBtn);
    
    // Indices
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(reportPreviewTotalPages, page + 2);
    
    for (let p = startPage; p <= endPage; p++) {
        const pBtn = document.createElement('button');
        pBtn.className = `pagination-btn ${p === page ? 'active' : ''}`;
        pBtn.innerText = p;
        pBtn.addEventListener('click', () => {
            reportPreviewCurrentPage = p;
            loadReportPreview();
        });
        pagesContainer.appendChild(pBtn);
    }
    
    // Next
    const nextBtn = document.createElement('button');
    nextBtn.className = 'pagination-btn';
    nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
    nextBtn.disabled = page === reportPreviewTotalPages || reportPreviewTotalPages === 0;
    nextBtn.addEventListener('click', () => {
        if (reportPreviewCurrentPage < reportPreviewTotalPages) {
            reportPreviewCurrentPage++;
            loadReportPreview();
        }
    });
    pagesContainer.appendChild(nextBtn);
}

function triggerReportDownload() {
    // If format is PDF, trigger standard browser printing print page or render report template view
    if (reportActiveFormat === 'PDF') {
        showToast("Opening printer-friendly report template...", "info");
        
        // We will open a printable template view page and call print
        const reportType = reportActivePreset;
        const dateRange = document.getElementById('report-date-range') ? document.getElementById('report-date-range').value : '';
        const timeRange = document.getElementById('report-time-range') ? document.getElementById('report-time-range').value : '';
        const severity = document.getElementById('report-severity') ? document.getElementById('report-severity').value : '';
        const eventType = document.getElementById('report-event-type') ? document.getElementById('report-event-type').value : '';
        const status = document.getElementById('report-status') ? document.getElementById('report-status').value : '';
        const ipAddress = document.getElementById('report-ip') ? document.getElementById('report-ip').value : '';
        const username = document.getElementById('report-username') ? document.getElementById('report-username').value : '';
        const searchVal = document.getElementById('report-search') ? document.getElementById('report-search').value : '';
        
        const params = new URLSearchParams({
            preset: reportType,
            date_range: dateRange,
            time_range: timeRange,
            severity: severity,
            event_type: eventType,
            status: status,
            ip_address: ipAddress,
            username: username,
            search: searchVal,
            print: 'true'
        });
        
        window.open(`/api/reports-pdf?${params.toString()}`, '_blank');
        return;
    }

    const reportType = reportActivePreset;
    const dateRange = document.getElementById('report-date-range') ? document.getElementById('report-date-range').value : '';
    const timeRange = document.getElementById('report-time-range') ? document.getElementById('report-time-range').value : '';
    const severity = document.getElementById('report-severity') ? document.getElementById('report-severity').value : '';
    const eventType = document.getElementById('report-event-type') ? document.getElementById('report-event-type').value : '';
    const status = document.getElementById('report-status') ? document.getElementById('report-status').value : '';
    const ipAddress = document.getElementById('report-ip') ? document.getElementById('report-ip').value : '';
    const username = document.getElementById('report-username') ? document.getElementById('report-username').value : '';
    const searchVal = document.getElementById('report-search') ? document.getElementById('report-search').value : '';
    
    const params = new URLSearchParams({
        preset: reportType,
        date_range: dateRange,
        time_range: timeRange,
        severity: severity,
        event_type: eventType,
        status: status,
        ip_address: ipAddress,
        username: username,
        search: searchVal,
        format: reportActiveFormat.toLowerCase()
    });

    showToast(`Generating and downloading ${reportActiveFormat} report file...`, "info");
    window.location.href = `/api/reports-export?${params.toString()}`;
}

// 8. User Profile Dropdown Menu
function setupProfileDropdown() {
    const userProfileBtn = document.getElementById('user-profile-menu-btn');
    const profileDropdown = document.getElementById('profile-dropdown-menu');
    if (userProfileBtn && profileDropdown) {
        userProfileBtn.addEventListener('click', function(e) {
            e.stopPropagation(); // Stop propagation so clicking the button toggles and doesn't instantly close
            profileDropdown.classList.toggle('show');
        });
        
        window.addEventListener('click', function(e) {
            if (!userProfileBtn.contains(e.target)) {
                profileDropdown.classList.remove('show');
            }
        });
    }
}
