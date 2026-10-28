// Version 6 Server: LCNC Backend + Simulated n8n AI-Powered iBPM Engine
const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '../presentation')));

app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] [iBPM-Audit-Log] ${req.method} ${req.url}`);
    next();
});

const API_KEY = "rongqi_v6_secret_key";
const authenticate = (req, res, next) => {
    const key = req.get('x-api-key');
    if (key && key === API_KEY) next();
    else res.status(401).json({ error: "Unauthorized: Invalid API Key" });
};

const dbPath = path.join(__dirname, '../database/db.json');
const readDB = () => JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const writeDB = (data) => fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));

// AI-Powered iBPM Triage Classifier (Simulates n8n OpenAI Node)
function runAiWorkflowTriage(title, description) {
    const text = `${title} ${description}`.toLowerCase();
    if (text.includes('aws') || text.includes('cloud') || text.includes('security') || text.includes('urgent') || text.includes('outage')) {
        return {
            aiCategory: "Cloud & Security Ops",
            urgency: "High",
            assignedTo: "Senior Cloud Architect (Human-in-the-Loop Review)",
            workflowStatus: "Pending Architect Approval"
        };
    } else if (text.includes('database') || text.includes('api') || text.includes('sql') || text.includes('pipeline')) {
        return {
            aiCategory: "Data & Backend Engineering",
            urgency: "Medium",
            assignedTo: "Backend Lead (Rongqi)",
            workflowStatus: "Assigned - In Progress"
        };
    } else {
        return {
            aiCategory: "General Service Dispatch",
            urgency: "Standard",
            assignedTo: "Field Technician Pool (Haoxi)",
            workflowStatus: "Auto-Routed to Dispatch"
        };
    }
}

app.use('/api/projects', authenticate);

app.get('/api/projects', (req, res) => res.json(readDB()));

app.post('/api/projects', (req, res) => {
    try {
        if (!req.body.title || !req.body.description) {
            return res.status(400).json({ error: "Bad Request: Missing fields" });
        }
        const db = readDB();
        const aiRouting = runAiWorkflowTriage(req.body.title, req.body.description);
        const newProject = {
            id: Date.now(),
            title: req.body.title,
            description: req.body.description,
            ...aiRouting
        };
        db.push(newProject);
        writeDB(db);
        res.status(201).json(newProject);
    } catch (e) {
        res.status(500).json({ error: "Internal Server Error" });
    }
});

// Multi-Participant State Transition Endpoint
app.post('/api/projects/:id/advance', (req, res) => {
    let db = readDB();
    const index = db.findIndex(p => p.id == req.params.id);
    if (index === -1) return res.status(404).json({ error: "Not Found" });

    const current = db[index].workflowStatus;
    if (current.includes("Pending") || current.includes("Auto-Routed")) {
        db[index].workflowStatus = "In Progress (Technician Active)";
        db[index].assignedTo = "Field Specialist (Active Execution)";
    } else if (current.includes("In Progress")) {
        db[index].workflowStatus = "QA & Governance Review";
        db[index].assignedTo = "Dispatch Supervisor (QA)";
    } else {
        db[index].workflowStatus = "Completed";
        db[index].assignedTo = "Archived (Audit Logged)";
    }
    writeDB(db);
    res.status(200).json(db[index]);
});

app.put('/api/projects/:id', (req, res) => {
    let db = readDB();
    const index = db.findIndex(p => p.id == req.params.id);
    if (index === -1) return res.status(404).json({ error: "Not Found" });

    db[index].title = req.body.title || db[index].title;
    db[index].description = req.body.description || db[index].description;
    const aiRouting = runAiWorkflowTriage(db[index].title, db[index].description);
    db[index] = { ...db[index], ...aiRouting };
    writeDB(db);
    res.status(200).json(db[index]);
});

app.delete('/api/projects/:id', (req, res) => {
    let db = readDB();
    db = db.filter(p => p.id != req.params.id);
    writeDB(db);
    res.status(200).send({ message: 'Deleted' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`V6 LCNC+iBPM Server running on port ${PORT}.`));
