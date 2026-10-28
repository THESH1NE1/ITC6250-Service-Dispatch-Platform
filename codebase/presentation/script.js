// V6 LCNC + iBPM Workflow Logic
const API_URL = '/api/projects';
const API_KEY = 'rongqi_v6_secret_key';

const headers = {
    'Content-Type': 'application/json',
    'x-api-key': API_KEY
};

// 1. External System: Fetch GitHub Repos (GET)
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

// 2. Internal System + iBPM Automation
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
            const statusClass = project.workflowStatus === 'Completed' ? 'badge-approved' : 'badge-status';
            el.innerHTML = `
                <div>
                    <h3 style="margin:0 0 5px 0;">${project.title}</h3>
                    <p style="margin:0 0 8px 0;">${project.description}</p>
                    <div>
                        <span class="badge badge-ai">AI Category: ${project.aiCategory} (${project.urgency})</span>
                        <span class="badge badge-assignee">Participant: ${project.assignedTo}</span>
                        <span class="badge ${statusClass}">Status: ${project.workflowStatus}</span>
                    </div>
                </div>
                <div class="action-btns">
                    <button class="advance-btn" onclick="advanceWorkflow(${project.id})">Advance Stage</button>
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

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const payload = {
        title: document.getElementById('title').value,
        description: document.getElementById('description').value
    };

    if (id) {
        await fetch(`${API_URL}/${id}`, { method: 'PUT', headers, body: JSON.stringify(payload) });
        document.getElementById('submit-btn').innerText = 'Submit & Trigger AI Workflow (POST)';
        document.getElementById('cancel-edit-btn').style.display = 'none';
        document.getElementById('edit-id').value = '';
    } else {
        await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify(payload) });
    }
    form.reset();
    fetchProjects();
});

window.advanceWorkflow = async (id) => {
    await fetch(`${API_URL}/${id}/advance`, { method: 'POST', headers });
    fetchProjects();
};

window.editProject = (id, title, desc) => {
    document.getElementById('edit-id').value = id;
    document.getElementById('title').value = title;
    document.getElementById('description').value = desc;
    document.getElementById('submit-btn').innerText = 'Update & Re-run AI Triage (PUT)';
    document.getElementById('cancel-edit-btn').style.display = 'inline-block';
};

document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('edit-id').value = '';
    document.getElementById('submit-btn').innerText = 'Submit & Trigger AI Workflow (POST)';
    document.getElementById('cancel-edit-btn').style.display = 'none';
});

window.deleteProject = async (id) => {
    await fetch(`${API_URL}/${id}`, { method: 'DELETE', headers });
    fetchProjects();
};

fetchProjects();
