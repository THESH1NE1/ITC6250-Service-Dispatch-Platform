// V7 Make.com Integration, Data Transformation & Reliability Logic
const API_URL = '/api/projects';
const API_KEY = 'rongqi_v7_secret_key';

const headers = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY
};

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
                <div><strong>${repo.name}</strong><br><small>${repo.description || 'No description'}</small></div>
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

async function fetchProjects() {
    try {
        const response = await fetch(API_URL, { headers });
        if(!response.ok) throw new Error('Auth failed');
        const data = await response.json();
        container.innerHTML = '';
        data.forEach(project => {
            const el = document.createElement('div');
            el.className = 'project-card';
            el.innerHTML = `
                <div>
                    <h3 style="margin:0 0 5px 0;">${project.title}</h3>
                    <p style="margin:0 0 8px 0;">${project.description}</p>
                    <div>
                        <span class="badge badge-ai">Category: ${project.aiCategory} (${project.urgency})</span>
                        <span class="badge badge-weather">Weather API: ${project.weatherCondition || 'N/A'}</span>
                        <span class="badge badge-crm">CRM Sync: ${project.crmSyncStatus || 'Synced'}</span>
                        <span class="badge badge-status">Status: ${project.workflowStatus}</span>
                    </div>
                </div>
                <div class="action-btns">
                    <button class="advance-btn" onclick="advanceWorkflow(${project.id})">Advance & Sync CRM</button>
                    <button class="edit-btn" onclick="editProject(${project.id}, '${project.title.replace(/'/g, "\'")}', '${project.description.replace(/'/g, "\'")}')">Edit</button>
                    <button class="delete-btn" onclick="deleteProject(${project.id})">Delete</button>
                </div>
            `;
            container.appendChild(el);
        });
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
            `<div class="${l.level === 'ERROR' ? 'log-err' : ''}">[${l.timestamp}] [${l.level}] [${l.module}] ${l.message} (Latency: ${l.latencyMs}ms)</div>`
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

window.advanceWorkflow = async (id) => {
    await fetch(`${API_URL}/${id}/advance`, { method: 'POST', headers });
    fetchProjects();
    fetchTelemetry();
};

window.editProject = (id, title, desc) => {
    document.getElementById('edit-id').value = id;
    document.getElementById('title').value = title;
    document.getElementById('description').value = desc;
    document.getElementById('submit-btn').innerText = 'Update & Re-Sync Make.com Pipeline (PUT)';
    document.getElementById('cancel-edit-btn').style.display = 'inline-block';
};

document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('submit-btn').innerText = 'Submit & Execute Make.com Pipeline (POST)';
    document.getElementById('cancel-edit-btn').style.display = 'none';
});

window.deleteProject = async (id) => {
    await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers });
    fetchProjects();
    fetchTelemetry();
};

fetchProjects();
fetchTelemetry();
