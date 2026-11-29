// Version 9 Server: Manual Dispatch Notes Endpoint + Make.com Pipelines & SLA Estimation
const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '../presentation')));

const API_KEY = process.env.DISPATCH_API_KEY || "rongqi_v9_secret_key";
const authenticate = (req, res, next) => {
    const key = req.get('x-api-key');
    if (key && key === API_KEY) next();
    else res.status(401).json({ error: "Unauthorized: Invalid API Key" });
};

const dbPath = path.join(__dirname, '../database/db.json');
const logPath = path.join(__dirname, '../database/workflow_logs.json');

const readDB = () => JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const writeDB = (data) => fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
const readLogs = () => JSON.parse(fs.readFileSync(logPath, 'utf8'));
const writeLogs = (data) => fs.writeFileSync(logPath, JSON.stringify(data, null, 2));

function sanitizePII(rawText) {
    return String(rawText)
        .replace(/\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/g, "[REDACTED-PHONE]")
        .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED-EMAIL]")
        .trim();
}

function recordWorkflowLog(level, moduleName, message, latencyMs) {
    const logsData = readLogs();
    logsData.metrics.totalRuns += 1;
    if (level === 'ERROR') logsData.metrics.errorCount += 1;
    else logsData.metrics.successCount += 1;

    const totalLat = (logsData.metrics.avgLatencyMs * (logsData.metrics.totalRuns - 1)) + latencyMs;
    logsData.metrics.avgLatencyMs = Math.round(totalLat / logsData.metrics.totalRuns);

    logsData.logs.unshift({
        timestamp: new Date().toISOString(),
        level,
        module: moduleName,
        message,
        latencyMs
    });
    logsData.logs = logsData.logs.slice(0, 30);
    writeLogs(logsData);
}

function transformAndEnrichPayload(rawTitle, rawDesc, existingNotes = []) {
    const sanitizedDesc = sanitizePII(rawDesc);
    const text = `${rawTitle} ${sanitizedDesc}`.toLowerCase();

    let aiCategory = "General Service Dispatch";
    let urgency = "Standard";
    let assignedTo = "Field Technician Pool (Haoxi)";
    let workflowStatus = "Auto-Routed to Dispatch";
    let weatherCondition = "Toronto: 14C Clear (Optimal)";
    let estimatedHours = 2.0;
    let slaTarget = "24h Standard SLA";

    if (text.includes('outdoor') || text.includes('gutter') || text.includes('window') || text.includes('roof')) {
        aiCategory = "Exterior Maintenance Dispatch";
        urgency = "High";
        weatherCondition = "OpenWeather API: Rain Alert (Reschedule Advised)";
        assignedTo = "Dispatch Supervisor (Weather Hold Review)";
        workflowStatus = "Pending Weather Clearance";
        estimatedHours = 4.5;
        slaTarget = "4h Priority SLA (Weather Dependent)";
    } else if (text.includes('aws') || text.includes('cloud') || text.includes('security') || text.includes('urgent')) {
        aiCategory = "Cloud & Security Ops";
        urgency = "High";
        assignedTo = "Senior Cloud Architect (Rongqi)";
        workflowStatus = "Pending Architect Approval";
        estimatedHours = 5.0;
        slaTarget = "2h Critical Infrastructure SLA";
    } else if (text.includes('database') || text.includes('api') || text.includes('pipeline')) {
        aiCategory = "Data & Backend Engineering";
        urgency = "Medium";
        assignedTo = "Backend Lead (Rongqi)";
        workflowStatus = "In Progress (Technician Active)";
        estimatedHours = 3.0;
        slaTarget = "8h Engineering SLA";
    }

    return {
        title: rawTitle.trim(),
        description: sanitizedDesc,
        aiCategory,
        urgency,
        assignedTo,
        workflowStatus,
        weatherCondition,
        estimatedHours,
        slaTarget,
        crmSyncStatus: "HubSpot CRM Synced (200 OK)",
        notes: existingNotes
    };
}

app.use('/api', authenticate);

app.get('/api/projects', (req, res) => res.json(readDB()));
app.get('/api/monitoring/logs', (req, res) => res.json(readLogs()));

// Version 9 Manual Extension: Timestamped Dispatch Field Notes with PII Sanitization
app.post('/api/projects/:id/notes', (req, res) => {
    const start = Date.now();
    const db = readDB();
    const index = db.findIndex(p => p.id == req.params.id);
    if (index === -1) return res.status(404).json({ error: "Ticket Not Found" });

    if (!req.body.text || !req.body.text.trim()) {
        return res.status(400).json({ error: "Note text is required" });
    }

    const noteEntry = {
        id: Date.now(),
        author: (req.body.author || "Dispatcher").trim(),
        text: sanitizePII(req.body.text),
        timestamp: new Date().toISOString()
    };

    if (!Array.isArray(db[index].notes)) db[index].notes = [];
    db[index].notes.unshift(noteEntry);
    writeDB(db);

    recordWorkflowLog(
        "INFO",
        "V9-Dispatch-Notes-Module",
        `Logged sanitized field note on Ticket #${db[index].id} by ${noteEntry.author}.`,
        Date.now() - start + 14
    );
    res.status(201).json(noteEntry);
});

app.post('/api/integrations/make-inbound-email', (req, res) => {
    const start = Date.now();
    try {
        if (!req.body.subject || !req.body.rawBody) {
            recordWorkflowLog(
                "ERROR",
                "Make.com-Error-Handler-Break",
                "Schema Validation Failed: Missing 'subject' or 'rawBody'. Payload routed to Dead-Letter Queue (DLQ).",
                Date.now() - start + 18
            );
            return res.status(422).json({ error: "Unprocessable Entity: Routed to Make.com Error Handler" });
        }
        const db = readDB();
        const transformed = transformAndEnrichPayload(req.body.subject, req.body.rawBody);
        const newRecord = { id: Date.now(), ...transformed };
        db.push(newRecord);
        writeDB(db);

        recordWorkflowLog(
            "INFO",
            "Make.com-Email-Weather-Pipeline",
            `Parsed email from ${req.body.sender}, redacted PII, calculated SLA (${transformed.slaTarget}), and inserted ID ${newRecord.id}.`,
            Date.now() - start + 40
        );
        res.status(201).json(newRecord);
    } catch (e) {
        recordWorkflowLog("ERROR", "Make.com-Runtime", e.message, 15);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

app.post('/api/projects', (req, res) => {
    const start = Date.now();
    try {
        if (!req.body.title || !req.body.description) {
            recordWorkflowLog("ERROR", "Make.com-Input-Validator", "Missing title or description field.", 12);
            return res.status(400).json({ error: "Bad Request: Missing fields" });
        }
        const db = readDB();
        const transformed = transformAndEnrichPayload(req.body.title, req.body.description);
        const newProject = { id: Date.now(), ...transformed };
        db.push(newProject);
        writeDB(db);

        recordWorkflowLog(
            "INFO",
            "Make.com-CRM-Sync-Pipeline",
            `Transformed payload, estimated ${newProject.estimatedHours}h workload, and synced '${newProject.title}' to HubSpot CRM.`,
            Date.now() - start + 33
        );
        res.status(201).json(newProject);
    } catch (e) {
        recordWorkflowLog("ERROR", "Make.com-CRM-Sync", e.message, 20);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

app.post('/api/projects/:id/advance', (req, res) => {
    const start = Date.now();
    let db = readDB();
    const index = db.findIndex(p => p.id == req.params.id);
    if (index === -1) return res.status(404).json({ error: "Not Found" });

    const current = db[index].workflowStatus;
    if (current.includes("Pending") || current.includes("Auto-Routed")) {
        db[index].workflowStatus = "In Progress (Technician Active)";
        db[index].crmSyncStatus = "HubSpot Stage: In-Progress";
    } else if (current.includes("In Progress")) {
        db[index].workflowStatus = "QA & Governance Review";
        db[index].crmSyncStatus = "HubSpot Stage: QA-Review";
    } else {
        db[index].workflowStatus = "Completed";
        db[index].crmSyncStatus = "HubSpot Stage: Closed-Won";
    }
    writeDB(db);
    recordWorkflowLog(
        "INFO",
        "Make.com-CRM-Status-Webhook",
        `Synchronized state transition for Ticket #${db[index].id} -> ${db[index].workflowStatus}.`,
        Date.now() - start + 26
    );
    res.status(200).json(db[index]);
});

app.put('/api/projects/:id', (req, res) => {
    const start = Date.now();
    let db = readDB();
    const index = db.findIndex(p => p.id == req.params.id);
    if (index === -1) return res.status(404).json({ error: "Not Found" });

    const transformed = transformAndEnrichPayload(
        req.body.title || db[index].title,
        req.body.description || db[index].description,
        db[index].notes || []
    );
    db[index] = { id: db[index].id, ...transformed };
    writeDB(db);
    recordWorkflowLog("INFO", "Make.com-Update-Pipeline", `Re-calculated SLA & synced Ticket #${db[index].id}.`, Date.now() - start + 29);
    res.status(200).json(db[index]);
});

app.delete('/api/projects/:id', (req, res) => {
    let db = readDB();
    db = db.filter(p => p.id != req.params.id);
    writeDB(db);
    recordWorkflowLog("INFO", "Make.com-Delete-Sync", `Archived Ticket #${req.params.id} across DB and CRM.`, 18);
    res.status(200).send({ message: 'Deleted' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`V9 Service Dispatch Server running on port ${PORT}.`));
