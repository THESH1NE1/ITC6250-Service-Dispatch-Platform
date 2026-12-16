// Version 10 Enterprise Client: Federated SSO JWT, RBAC UI Guards, Tenant Isolation & Observability
const API_URL = '/api/projects';

let authToken = null;
let currentSession = { role: 'admin', tenantId: 'toronto-commercial', user: 'rongqi.wei@enterprise.ca' };
let allProjectsCache = [];
let currentFilteredProjects = [];

function getAuthHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
    };
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function debounce(fn, delayMs = 180) {
    let timerId;
    return (...args) => {
        clearTimeout(timerId);
        timerId = setTimeout(() => fn(...args), delayMs);
    };
}

function exportFilteredTicketsToCSV(tickets) {
    if (!tickets.length) {
        alert('No filtered tickets available to export.');
        return;
    }
    const columns = [
        'ID', 'Tenant', 'Title', 'Description', 'AI Category', 'Urgency',
        'Recommended Tech', 'AI Fit Score', 'Workflow Status', 'SLA Target',
        'Est Hours', 'Weather Condition', 'Encrypted Ref Present', 'Notes Count'
    ];
    const escapeCsvField = (val) => {
        const str = String(val ?? '');
        return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const rows = tickets.map(t => [
        t.id, t.tenantId, t.title, t.description, t.aiCategory, t.urgency,
        t.assignedTo, t.aiRoutingScore || 'N/A', t.workflowStatus, t.slaTarget || '',
        t.estimatedHours || '', t.weatherCondition || '', t.hasEncryptedContact ? 'Yes (AES-256-GCM)' : 'No',
        (t.notes || []).length
    ].map(escapeCsvField).join(','));

    const csvContent = '\uFEFF' + [columns.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `enterprise_dispatch_${currentSession.tenantId}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// --- Theme Module ---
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

// --- Keyboard Shortcuts ---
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

// --- V10 Enterprise SSO Login & RBAC Session Management ---
async function performSSOLogin(role, tenantId) {
    const statusMsg = document.getElementById('auth-status-msg');
    try {
        const res = await fetch('/api/auth/sso-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role, tenantId })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'SSO login failed');

        authToken = data.token;
        currentSession = data.session;
        document.getElementById('session-badge').textContent =
            `Role: ${currentSession.role.toUpperCase()} | Tenant: ${currentSession.tenantId}`;
        statusMsg.textContent = `Authenticated via Federated IdP as ${currentSession.user} (JWT expires in 2h).`;

        const canCreate = ['admin', 'dispatcher'].includes(currentSession.role);
        document.getElementById('submit-btn').disabled = !canCreate;
        document.getElementById('simulate-email-btn').disabled = !canCreate;

        await fetchProjects();
        await fetchTelemetry();
    } catch (err) {
        statusMsg.textContent = `Auth Error: ${err.message}`;
    }
}

document.getElementById('sso-login-btn').addEventListener('click', () => {
    const role = document.getElementById('sso-role-select').value;
    const tenantId = document.getElementById('tenant-select').value;
    performSSOLogin(role, tenantId);
});

// --- Triggers & Observability ---
document.getElementById('simulate-email-btn').addEventListener('click', async () => {
    const res = await fetch('/api/integrations/make-inbound-email', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            sender: "ops@torontoclean.ca",
            subject: "Urgent Exterior Window & Roof Gutter Dispatch",
            rawBody: "Client phone 416-555-0199 needs urgent outdoor gutter maintenance at Downtown Toronto site.",
            contactRef: "VIP-Client-416-555-0199"
        })
    });
    if (res.status === 403) alert('RBAC Denied: Your role cannot trigger inbound ticket creation.');
    await fetchProjects();
    await fetchTelemetry();
});

document.getElementById('simulate-error-btn').addEventListener('click', async () => {
    await fetch('/api/integrations/make-inbound-email', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ malformedPayload: true })
    });
    await fetchTelemetry();
});

document.getElementById('check-health-btn').addEventListener('click', async () => {
    const box = document.getElementById('health-container');
    const [hRes, mRes] = await Promise.all([fetch('/health'), fetch('/metrics')]);
    const health = await hRes.json();
    const metricsText = await mRes.text();
    box.innerHTML = `
        <div class="health-card">
            <strong>Load Balancer Health Probe (/health):</strong> ${escapeHtml(health.status)} |
            Instance: ${escapeHtml(health.instanceId)} | Uptime: ${health.uptimeSec}s |
            Cache Hit Ratio: ${health.cacheHitRatio}%<br>
            <pre style="font-size:0.78rem; overflow-x:auto; margin-top:8px;">${escapeHtml(metricsText)}</pre>
        </div>
    `;
});

document.getElementById('refresh-logs-btn').addEventListener('click', fetchTelemetry);
document.getElementById('load-audit-btn').addEventListener('click', async () => {
    const auditBox = document.getElementById('audit-container');
    const res = await fetch('/api/admin/audit', { headers: getAuthHeaders() });
    if (res.status === 403) {
        alert('RBAC Denied: Only Enterprise Admin or Compliance Auditor can access hash-chained audit logs.');
        return;
    }
    const data = await res.json();
    auditBox.style.display = 'block';
    auditBox.innerHTML = `<strong>Tamper-Evident Audit Chain (Chain Valid: ${data.chainIntegrityValid})</strong><br>` +
        data.entries.map(e =>
            `<div>[${e.timestamp}] [${e.actorRole}] ${escapeHtml(e.action)} (Tenant: ${e.tenantId}) | Hash: ${e.hash.slice(0, 14)}...</div>`
        ).join('');
});

document.getElementById('export-csv-btn').addEventListener('click', () => exportFilteredTicketsToCSV(currentFilteredProjects));

// --- Core Dispatch & Notes ---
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
    const totalHours = active.reduce((sum, p) => sum + (Number(p.estimatedHours) || 2.0), 0);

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

    filterStatusMsg.textContent = `Showing ${currentFilteredProjects.length} of ${allProjectsCache.length} ticket(s) in workspace [${currentSession.tenantId}].`;
    container.innerHTML = '';

    if (!currentFilteredProjects.length) {
        container.innerHTML = '<p>No dispatch tickets match the current filter criteria for this tenant.</p>';
        return;
    }

    const canMutate = ['admin', 'dispatcher'].includes(currentSession.role);
    const isAdmin = currentSession.role === 'admin';
    const canAddNote = ['admin', 'dispatcher', 'technician'].includes(currentSession.role);

    currentFilteredProjects.forEach(project => {
        const card = document.createElement('article');
        card.className = 'project-card';
        const notes = project.notes || [];
        const notesHtml = notes.length
            ? notes.map(n => `
                <li class="note-item">
                    <span class="note-meta">${escapeHtml(n.author)} &bull; ${escapeHtml(new Date(n.timestamp).toLocaleString())}</span>
                    ${escapeHtml(n.text)}
                </li>`).join('')
            : '<li class="note-item">No field notes logged yet.</li>';

        card.innerHTML = `
            <div class="card-main-row">
                <div class="card-content">
                    <h3 style="margin:0 0 5px 0;">${escapeHtml(project.title)}</h3>
                    <p style="margin:0 0 8px 0;">${escapeHtml(project.description)}</p>
                    <div>
                        <span class="badge badge-ai">AI Routing: ${escapeHtml(project.assignedTo)} (Fit: ${escapeHtml(project.aiRoutingScore || '94%')})</span>
                        <span class="badge badge-sla">SLA: ${escapeHtml(project.slaTarget)} (~${project.estimatedHours}h)</span>
                        <span class="badge badge-weather">Weather: ${escapeHtml(project.weatherCondition || 'N/A')}</span>
                        <span class="badge badge-status">Status: ${escapeHtml(project.workflowStatus)}</span>
                        ${project.hasEncryptedContact ? '<span class="badge badge-sec">AES-256-GCM Encrypted Ref</span>' : ''}
                    </div>
                </div>
                <div class="action-btns">
                    <button type="button" class="advance-btn" ${canMutate ? '' : 'disabled'}>Advance &amp; Sync</button>
                    <button type="button" class="edit-btn" ${canMutate ? '' : 'disabled'}>Edit</button>
                    <button type="button" class="anonymize-btn" ${isAdmin ? '' : 'disabled'}>PIPEDA Anonymize</button>
                    <button type="button" class="delete-btn" ${isAdmin ? '' : 'disabled'}>Delete (Admin)</button>
                </div>
            </div>
            <details class="notes-drawer">
                <summary>Dispatch Field Notes (${notes.length})</summary>
                <ul class="notes-list">${notesHtml}</ul>
                ${canAddNote ? `
                <form class="note-form">
                    <input type="text" class="note-input" placeholder="Add timestamped field note..." required />
                    <button type="submit" class="note-submit-btn">Add Note</button>
                </form>` : '<p class="helper-text">Read-only compliance role cannot append notes.</p>'}
            </details>
        `;

        card.querySelector('.advance-btn').addEventListener('click', () => advanceWorkflow(project.id));
        card.querySelector('.edit-btn').addEventListener('click', () => editProject(project.id));
        card.querySelector('.anonymize-btn').addEventListener('click', () => anonymizeProject(project.id));
        card.querySelector('.delete-btn').addEventListener('click', () => deleteProject(project.id));

        const noteForm = card.querySelector('.note-form');
        if (noteForm) {
            const noteInput = card.querySelector('.note-input');
            const noteBtn = card.querySelector('.note-submit-btn');
            noteForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const text = noteInput.value.trim();
                if (!text) return;
                noteBtn.disabled = true;
                try { await addTicketNote(project.id, text); } finally { noteBtn.disabled = false; }
            });
        }
        container.appendChild(card);
    });
}

async function fetchProjects() {
    try {
        const res = await fetch(`${API_URL}?page=1&limit=50`, { headers: getAuthHeaders() });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        allProjectsCache = payload.data || [];
        updateSlaAnalytics(allProjectsCache);
        renderFilteredProjects();
    } catch (e) {
        container.innerHTML = `<p style="color:red;">Error loading tenant records: ${escapeHtml(e.message)}</p>`;
    }
}

async function fetchTelemetry() {
    try {
        const res = await fetch('/api/monitoring/logs', { headers: getAuthHeaders() });
        const data = await res.json();
        document.getElementById('metrics-bar').innerHTML = `
            <span>Total Runs: ${data.metrics.totalRuns}</span> |
            <span style="color:#28a745;">Success: ${data.metrics.successCount}</span> |
            <span style="color:#dc3545;">Errors/DLQ: ${data.metrics.errorCount}</span> |
            <span>RBAC Denials: ${data.runtime.rbacDenials}</span> |
            <span>Cache Hits: ${data.runtime.cacheHits}</span> |
            <span>Avg Latency: ${data.metrics.avgLatencyMs} ms</span>
        `;
        document.getElementById('logs-container').innerHTML = data.logs.map(l =>
            `<div class="${l.level === 'ERROR' || l.level === 'WARN' ? 'log-err' : ''}">[${l.timestamp}] [${l.level}] [${l.module}] ${escapeHtml(l.message)} (${l.latencyMs}ms)</div>`
        ).join('');
    } catch (e) {
        console.error(e);
    }
}

async function addTicketNote(id, text) {
    await fetch(`${API_URL}/${id}/notes`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ author: `${currentSession.role} (${currentSession.user})`, text })
    });
    await fetchProjects();
    await fetchTelemetry();
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const payload = {
        title: document.getElementById('title').value,
        description: document.getElementById('description').value,
        contactRef: document.getElementById('contactRef').value
    };
    const res = id
        ? await fetch(`${API_URL}/${id}`, { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(payload) })
        : await fetch(API_URL, { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(payload) });

    if (res.status === 403) {
        alert('RBAC Denied: Insufficient role permissions.');
        return;
    }
    form.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('submit-btn').innerText = 'Submit & Run Enterprise Pipeline (POST)';
    document.getElementById('cancel-edit-btn').style.display = 'none';
    await fetchProjects();
    await fetchTelemetry();
});

async function advanceWorkflow(id) {
    const res = await fetch(`${API_URL}/${id}/advance`, { method: 'POST', headers: getAuthHeaders() });
    if (res.status === 403) alert('RBAC Denied');
    await fetchProjects();
    await fetchTelemetry();
}

function editProject(id) {
    const target = allProjectsCache.find(p => p.id === id);
    if (!target) return;
    document.getElementById('edit-id').value = target.id;
    document.getElementById('title').value = target.title;
    document.getElementById('description').value = target.description;
    document.getElementById('submit-btn').innerText = 'Update & Re-Sync Pipeline (PUT)';
    document.getElementById('cancel-edit-btn').style.display = 'inline-block';
}

document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('submit-btn').innerText = 'Submit & Run Enterprise Pipeline (POST)';
    document.getElementById('cancel-edit-btn').style.display = 'none';
});

async function anonymizeProject(id) {
    const res = await fetch(`${API_URL}/${id}/anonymize`, { method: 'POST', headers: getAuthHeaders() });
    if (res.status === 403) alert('RBAC Denied: Admin role required for PIPEDA/GDPR erasure.');
    await fetchProjects();
    await fetchTelemetry();
}

async function deleteProject(id) {
    const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    if (res.status === 403) alert('RBAC Denied: Admin role required to delete tickets.');
    await fetchProjects();
    await fetchTelemetry();
}

// Auto-authenticate initial Admin session on load
performSSOLogin('admin', 'toronto-commercial');
