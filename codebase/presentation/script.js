// Version 9: Modular Vanilla JS (Manual Core + AI-Assisted CSV Export & Debounce Optimization)
const API_URL = '/api/projects';
const API_KEY = 'rongqi_v9_secret_key';

const headers = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY
};

// Application state cache
let allProjectsCache = [];
let currentFilteredProjects = [];

// --- Utility Module ---
function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// AI-Assisted Optimization: Debounce helper to prevent redundant DOM reflows on rapid typing
function debounce(fn, delayMs = 180) {
    let timerId;
    return (...args) => {
        clearTimeout(timerId);
        timerId = setTimeout(() => fn(...args), delayMs);
    };
}

// AI-Assisted Boilerplate: RFC-4180 CSV escaping & UTF-8 BOM download utility
function exportFilteredTicketsToCSV(tickets) {
    if (!tickets.length) {
        alert('No filtered tickets available to export.');
        return;
    }
    const columns = [
        'ID', 'Title', 'Description', 'AI Category', 'Urgency',
        'Assigned To', 'Workflow Status', 'SLA Target', 'Est Hours',
        'Weather Condition', 'CRM Sync', 'Notes Count'
    ];

    const escapeCsvField = (val) => {
        const str = String(val ?? '');
        return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const rows = tickets.map(t => [
        t.id, t.title, t.description, t.aiCategory, t.urgency,
        t.assignedTo, t.workflowStatus, t.slaTarget || '', t.estimatedHours || '',
        t.weatherCondition || '', t.crmSyncStatus || '', (t.notes || []).length
    ].map(escapeCsvField).join(','));

    // Prefix UTF-8 BOM (\uFEFF) so Excel opens special characters cleanly
    const csvContent = '\uFEFF' + [columns.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `dispatch_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// --- Theme Module (Manual Refactor) ---
const themeBtn = document.getElementById('theme-toggle-btn');
const savedTheme = localStorage.getItem('dispatch_theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
updateThemeButtonLabel(savedTheme);

themeBtn.addEventListener('click', () => {
    const nextTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('dispatch_theme', nextTheme);
    updateThemeButtonLabel(nextTheme);
});

function updateThemeButtonLabel(theme) {
    const isDark = theme === 'dark';
    themeBtn.setAttribute('aria-pressed', String(isDark));
    themeBtn.textContent = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
}

// --- Keyboard Shortcut Module (AI-Assisted Accessibility Enhancement) ---
document.addEventListener('keydown', (e) => {
    const searchInput = document.getElementById('search-input');
    const tag = document.activeElement.tagName;
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchInput.focus();
    } else if (e.key === 'Escape' && document.activeElement === searchInput) {
        searchInput.value = '';
        renderFilteredProjects();
        searchInput.blur();
    }
});

// --- External Triggers & Telemetry ---
document.getElementById('fetch-github-btn').addEventListener('click', async () => {
    const container = document.getElementById('github-container');
    container.innerHTML = '<p>Fetching from GitHub API...</p>';
    try {
        const res = await fetch('https://api.github.com/users/github/repos?per_page=2');
        const repos = await res.json();
        container.innerHTML = repos.map(repo => `
            <div class="github-card">
                <strong>${escapeHtml(repo.name)}</strong><br>
                <small>${escapeHtml(repo.description || 'No description')}</small>
            </div>
        `).join('');
    } catch {
        container.innerHTML = '<p style="color:red;">Error fetching external API.</p>';
    }
});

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

document.getElementById('simulate-error-btn').addEventListener('click', async () => {
    await fetch('/api/integrations/make-inbound-email', {
        method: 'POST',
        headers,
        body: JSON.stringify({ malformedPayload: true })
    });
    fetchTelemetry();
});

document.getElementById('refresh-logs-btn').addEventListener('click', fetchTelemetry);
document.getElementById('export-csv-btn').addEventListener('click', () => exportFilteredTicketsToCSV(currentFilteredProjects));

// --- Core Dispatch & Notes Module (Manual Implementation) ---
const form = document.getElementById('add-project-form');
const container = document.getElementById('projects-container');
const filterStatusMsg = document.getElementById('filter-status-msg');

const debouncedRender = debounce(renderFilteredProjects, 180);
document.getElementById('search-input').addEventListener('input', debouncedRender);
document.getElementById('urgency-filter').addEventListener('change', renderFilteredProjects);
document.getElementById('status-filter').addEventListener('change', renderFilteredProjects);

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

    currentFilteredProjects = allProjectsCache.filter(project => {
        const notesText = (project.notes || []).map(n => n.text).join(' ').toLowerCase();
        const matchesQuery =
            project.title.toLowerCase().includes(query) ||
            project.description.toLowerCase().includes(query) ||
            (project.assignedTo || '').toLowerCase().includes(query) ||
            notesText.includes(query);

        const matchesUrgency = urgencyVal === 'ALL' || project.urgency === urgencyVal;
        const matchesStatus = statusVal === 'ALL' || (project.workflowStatus || '').includes(statusVal);

        return matchesQuery && matchesUrgency && matchesStatus;
    });

    filterStatusMsg.textContent = `Showing ${currentFilteredProjects.length} of ${allProjectsCache.length} dispatch ticket(s).`;
    container.innerHTML = '';

    if (currentFilteredProjects.length === 0) {
        container.innerHTML = '<p>No dispatch tickets match the current filter criteria.</p>';
        return;
    }

    currentFilteredProjects.forEach(project => {
        const card = document.createElement('article');
        card.className = 'project-card';
        const estHrs = project.estimatedHours || (project.urgency === 'High' ? 4.5 : 2.0);
        const slaTarget = project.slaTarget || (project.urgency === 'High' ? '4h Response SLA' : '24h Standard SLA');
        const notes = project.notes || [];

        const notesHtml = notes.length
            ? notes.map(n => `
                <li class="note-item">
                    <span class="note-meta">${escapeHtml(n.author || 'Supervisor')} &bull; ${escapeHtml(new Date(n.timestamp).toLocaleString())}</span>
                    ${escapeHtml(n.text)}
                </li>
            `).join('')
            : '<li class="note-item">No field notes logged yet.</li>';

        card.innerHTML = `
            <div class="card-main-row">
                <div class="card-content">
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
                    <button type="button" class="advance-btn">Advance &amp; Sync CRM</button>
                    <button type="button" class="edit-btn">Edit</button>
                    <button type="button" class="delete-btn">Delete</button>
                </div>
            </div>
            <details class="notes-drawer">
                <summary>Dispatch Field Notes (${notes.length})</summary>
                <ul class="notes-list">${notesHtml}</ul>
                <form class="note-form">
                    <input type="text" class="note-input" placeholder="Add timestamped field note or audit update..." required />
                    <button type="submit" class="note-submit-btn">Add Note</button>
                </form>
            </details>
        `;

        card.querySelector('.advance-btn').addEventListener('click', () => advanceWorkflow(project.id));
        card.querySelector('.edit-btn').addEventListener('click', () => editProject(project.id));
        card.querySelector('.delete-btn').addEventListener('click', () => deleteProject(project.id));

        // Manual V9 Feature: Attach handler for submitting a dispatch field note (with double-submit guard)
        const noteForm = card.querySelector('.note-form');
        const noteInput = card.querySelector('.note-input');
        const noteBtn = card.querySelector('.note-submit-btn');

        noteForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const text = noteInput.value.trim();
            if (!text) return;
            noteBtn.disabled = true;
            try {
                await addTicketNote(project.id, text);
            } finally {
                noteBtn.disabled = false;
            }
        });

        container.appendChild(card);
    });
}

async function fetchProjects() {
    try {
        const response = await fetch(API_URL, { headers });
        if (!response.ok) throw new Error('Auth failed');
        allProjectsCache = await response.json();
        updateSlaAnalytics(allProjectsCache);
        renderFilteredProjects();
    } catch {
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

async function addTicketNote(id, text) {
    await fetch(`${API_URL}/${id}/notes`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ author: 'Dispatch Supervisor (Rongqi)', text })
    });
    await fetchProjects();
    await fetchTelemetry();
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
