// V8 AI-Assisted Enhancements + Make.com Integration & Telemetry Logic
const API_URL = '/api/projects';
const API_KEY = 'rongqi_v8_secret_key';

const headers = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY
};

// Cached state for instant client-side filtering & SLA calculation
let allProjectsCache = [];

// AI Use Case 3: Persistent Accessible Dark Mode Toggle
const themeBtn = document.getElementById('theme-toggle-btn');
const savedTheme = localStorage.getItem('dispatch_theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeButtonLabel(savedTheme);

themeBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const nextTheme = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('dispatch_theme', nextTheme);
    updateThemeButtonLabel(nextTheme);
});

function updateThemeButtonLabel(theme) {
    const isDark = theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(isDark));
    themeBtn.textContent = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
}

// External GitHub API Fetch
document.getElementById('fetch-github-btn').addEventListener('click', async () => {
    const container = document.getElementById('github-container');
    container.innerHTML = '<p>Fetching from GitHub API...</p>';
    try {
        const res = await fetch('https://api.github.com/users/github/repos?per_page=2');
        const repos = await res.json();
        container.innerHTML = '';
        repos.forEach(repo => {
            container.innerHTML += `<div class="github-card">
                <div><strong>${escapeHtml(repo.name)}</strong><br><small>${escapeHtml(repo.description || 'No description')}</small></div>
            </div>`;
        });
    } catch (e) {
        container.innerHTML = '<p style="color:red;">Error fetching external API.</p>';
    }
});

// Simulate Make.com Inbound Email Parsing + Weather Enrichment Webhook
document.getElementById('simulate-email-btn').addEventListener('click', async () => {
    await fetch('/api/integrations/make-inbound-email', {
        method: 'POST',
        headers,
        body: JSON.stringify({
            sender: "ops@torontoclean.ca",
            subject: "Urgent Exterior Window & Roof Gutter Dispatch",
            rawBody: "Client phone 416-555-0199 needs urgent outdoor gutter maintenance at Downtown Toronto site."
        })
    });
    fetchProjects();
    fetchTelemetry();
});

// Simulate Malformed Payload to Test Error Handler & DLQ Fallback
document.getElementById('simulate-error-btn').addEventListener('click', async () => {
    await fetch('/api/integrations/make-inbound-email', {
        method: 'POST',
        headers,
        body: JSON.stringify({ malformedPayload: true })
    });
    fetchTelemetry();
});

document.getElementById('refresh-logs-btn').addEventListener('click', () => fetchTelemetry());

const form = document.getElementById('add-project-form');
const container = document.getElementById('projects-container');

// AI Use Case 1: Event Listeners for Real-Time Search & Multi-Select Filtering
document.getElementById('search-input').addEventListener('input', renderFilteredProjects);
document.getElementById('urgency-filter').addEventListener('change', renderFilteredProjects);
document.getElementById('status-filter').addEventListener('change', renderFilteredProjects);

// Helper to prevent XSS & quote-breaking bugs (Refined during Step 4 Debugging)
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// AI Use Case 2: Dynamic SLA & Technician Workload Calculation
function updateSlaAnalytics(projects) {
    const active = projects.filter(p => p.workflowStatus !== 'Completed');
    const highUrgency = active.filter(p => p.urgency === 'High');
    const weatherHolds = active.filter(p => (p.weatherCondition || '').toLowerCase().includes('rain'));

    const totalHours = active.reduce((sum, p) => {
        const hrs = Number(p.estimatedHours) || (p.urgency === 'High' ? 4.5 : p.urgency === 'Medium' ? 3.0 : 1.5);
        return sum + hrs;
    }, 0);

    document.getElementById('kpi-total').textContent = active.length;
    document.getElementById('kpi-high').textContent = highUrgency.length;
    document.getElementById('kpi-hours').textContent = `${totalHours.toFixed(1)} hrs`;
    document.getElementById('kpi-weather').textContent = weatherHolds.length;
}

function renderFilteredProjects() {
    const query = document.getElementById('search-input').value.trim().toLowerCase();
    const urgencyVal = document.getElementById('urgency-filter').value;
    const statusVal = document.getElementById('status-filter').value;

    const filtered = allProjectsCache.filter(project => {
        const matchesQuery =
            project.title.toLowerCase().includes(query) ||
            project.description.toLowerCase().includes(query) ||
            (project.assignedTo || '').toLowerCase().includes(query);

        const matchesUrgency = urgencyVal === 'ALL' || project.urgency === urgencyVal;
        const matchesStatus = statusVal === 'ALL' || (project.workflowStatus || '').includes(statusVal);

        return matchesQuery && matchesUrgency && matchesStatus;
    });

    container.innerHTML = '';
    if (filtered.length === 0) {
        container.innerHTML = '<p>No dispatch tickets match the current filter criteria.</p>';
        return;
    }

    filtered.forEach(project => {
        const el = document.createElement('div');
        el.className = 'project-card';
        const estHrs = project.estimatedHours || (project.urgency === 'High' ? 4.5 : 2.0);
        const slaTarget = project.slaTarget || (project.urgency === 'High' ? '4h Response SLA' : '24h Standard SLA');

        el.innerHTML = `
            <div>
                <h3 style="margin:0 0 5px 0;">${escapeHtml(project.title)}</h3>
                <p style="margin:0 0 8px 0;">${escapeHtml(project.description)}</p>
                <div>
                    <span class="badge badge-ai">Category: ${escapeHtml(project.aiCategory)} (${escapeHtml(project.urgency)})</span>
                    <span class="badge badge-sla">SLA: ${escapeHtml(slaTarget)} (~${estHrs}h)</span>
                    <span class="badge badge-weather">Weather API: ${escapeHtml(project.weatherCondition || 'N/A')}</span>
                    <span class="badge badge-crm">CRM Sync: ${escapeHtml(project.crmSyncStatus || 'Synced')}</span>
                    <span class="badge badge-status">Status: ${escapeHtml(project.workflowStatus)}</span>
                </div>
            </div>
            <div class="action-btns">
                <button class="advance-btn" data-id="${project.id}">Advance & Sync CRM</button>
                <button class="edit-btn" data-id="${project.id}">Edit</button>
                <button class="delete-btn" data-id="${project.id}">Delete</button>
            </div>
        `;

        el.querySelector('.advance-btn').addEventListener('click', () => advanceWorkflow(project.id));
        el.querySelector('.edit-btn').addEventListener('click', () => editProject(project.id));
        el.querySelector('.delete-btn').addEventListener('click', () => deleteProject(project.id));

        container.appendChild(el);
    });
}

async function fetchProjects() {
    try {
        const response = await fetch(API_URL, { headers });
        if (!response.ok) throw new Error('Auth failed');
        allProjectsCache = await response.json();
        updateSlaAnalytics(allProjectsCache);
        renderFilteredProjects();
    } catch (error) {
        container.innerHTML = '<p style="color:red;">Error: Unauthorized or server down.</p>';
    }
}

async function fetchTelemetry() {
    try {
        const res = await fetch('/api/monitoring/logs', { headers });
        const data = await res.json();
        document.getElementById('metrics-bar').innerHTML = `
            <span>Total Executions: ${data.metrics.totalRuns}</span> |
            <span style="color:#28a745;">Successful: ${data.metrics.successCount}</span> |
            <span style="color:#dc3545;">Errors Caught (Fallback): ${data.metrics.errorCount}</span> |
            <span>Avg Latency: ${data.metrics.avgLatencyMs} ms</span>
        `;
        const logsBox = document.getElementById('logs-container');
        logsBox.innerHTML = data.logs.map(l =>
            `<div class="${l.level === 'ERROR' ? 'log-err' : ''}">[${l.timestamp}] [${l.level}] [${l.module}] ${escapeHtml(l.message)} (Latency: ${l.latencyMs}ms)</div>`
        ).join('');
    } catch (e) {
        console.error(e);
    }
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const payload = {
        title: document.getElementById('title').value,
        description: document.getElementById('description').value
    };

    if (id) {
        await fetch(`${API_URL}/${id}`, { method: 'PUT', headers, body: JSON.stringify(payload) });
        document.getElementById('submit-btn').innerText = 'Submit & Execute Make.com Pipeline (POST)';
        document.getElementById('cancel-edit-btn').style.display = 'none';
        document.getElementById('edit-id').value = '';
    } else {
        await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify(payload) });
    }
    form.reset();
    fetchProjects();
    fetchTelemetry();
});

async function advanceWorkflow(id) {
    await fetch(`${API_URL}/${id}/advance`, { method: 'POST', headers });
    fetchProjects();
    fetchTelemetry();
}

function editProject(id) {
    const target = allProjectsCache.find(p => p.id === id);
    if (!target) return;
    document.getElementById('edit-id').value = target.id;
    document.getElementById('title').value = target.title;
    document.getElementById('description').value = target.description;
    document.getElementById('submit-btn').innerText = 'Update & Re-Sync Make.com Pipeline (PUT)';
    document.getElementById('cancel-edit-btn').style.display = 'inline-block';
}

document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('submit-btn').innerText = 'Submit & Execute Make.com Pipeline (POST)';
    document.getElementById('cancel-edit-btn').style.display = 'none';
});

async function deleteProject(id) {
    await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers });
    fetchProjects();
    fetchTelemetry();
}

fetchProjects();
fetchTelemetry();
