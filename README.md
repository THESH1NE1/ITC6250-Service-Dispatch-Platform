# Intelligent Cloud-Based Service Dispatch & Resource Optimization Platform (Version 10)

**Course:** ITC6250 — Interactive System Design & Web Development (Fall 2026, Northeastern University Toronto)  
**Assessment:** Final Assessment 2 — Group Application Development  
**Team Members:**
- **Rongqi Wei** — Project Lead, Back-End REST API, Multi-Tenant Architecture, Make.com Automation, Security (JWT/RBAC/AES-256/PIPEDA) & Docker/Nginx Scalability
- **Haoxi Yang** — Front-End UI/UX Lead, Uizard/Figma Prototyping, Responsive Light/Dark Theming, WCAG AA Accessibility (`axe DevTools`) & Client QA

---

## Project Overview

Small-to-midsize field service providers in Toronto struggle with fragmented email/spreadsheet scheduling, weather-related SLA delays on outdoor jobs, uneven crew allocation, and Canadian PIPEDA privacy exposure when forwarding raw client contact details.

Built across ten iterative versions (**V1 → V10**), this platform combines **LCNC orchestration** (Make.com, OpenWeatherMap API, HubSpot CRM, Airtable, Uizard/Figma) with a **custom full-stack Node.js/Express core** to deliver:

- **AI-Assisted Predictive Technician Routing & SLA Analytics** (92%–98% crew fit scoring, active workload hours excluding Completed jobs, weather-hold flags)
- **Multi-Tenant Workspace Isolation** (`toronto-commercial` and `gta-cloud-ops` scoped strictly via verified JWT `tenantId`)
- **Enterprise Security & PIPEDA Readiness** (Federated SSO HMAC-SHA256 JWT, 4-role RBAC matrix, AES-256-GCM encryption at rest with 12-byte IVs, Regex PII masking for phones/emails/SINs, Admin Right-to-Erasure `/api/projects/:id/anonymize`, SHA-256 hash-chained `audit_logs.json`, HSTS/CSP/rate limiting)
- **Inclusive WCAG AA Front-End UX** (Light/Dark theme persistence, `#b45309` accessible weather badges, `/` & `Escape` keyboard shortcuts, 180 ms debounced search, `<details>` notes drawer, RFC-4180 UTF-8 BOM CSV export)
- **Cloud-Ready Scalability** (Non-root `node:20-alpine` Docker image, 2 stateless replicas behind Nginx `least_conn` load balancer, 15s TTL response cache, `/health`, `/ready`, Prometheus `/metrics`, and GitHub Actions CI/CD)

---

## Repository & Project Structure

```text
├── codebase/
│   ├── presentation/         # Semantic HTML5, WCAG AA CSS3 (Light/Dark), modular Vanilla JS
│   ├── application/
│   │   ├── server.js         # Express REST API (SSO JWT, RBAC, AES-256-GCM, TTL cache, Prometheus)
│   │   └── test_v10.js       # 6-assertion automated security & scalability validation suite
│   └── database/
│       ├── db.json           # Multi-tenant service dispatch records
│       ├── workflow_logs.json# Make.com & webhook latency telemetry
│       └── audit_logs.json   # Tamper-evident SHA-256 hash-chained compliance log
├── make_workflow_exports/
│   ├── make_scenario_blueprint_v10.json  # Importable Make.com 6-module workflow blueprint
│   └── airtable_dispatch_seed.csv        # Ready-to-import Airtable multi-tenant table seed
├── nginx/nginx.conf          # Production reverse proxy (least_conn, gzip, 20r/s rate limit, HSTS/CSP)
├── Dockerfile                # Production non-root container with HEALTHCHECK
├── docker-compose.yml        # 2-replica load-balanced cluster (dispatch-app-1, dispatch-app-2, nginx)
└── .github/workflows/ci-cd.yml # Automated security audit, test_v10.js execution & Docker build
```

---

## Quick Start & Verification

### 1. Install & Run Automated Security/Scalability Tests (6/6 PASS)
```bash
npm install
npm test
```

### 2. Run Locally for Live Demo
```bash
npm start
# Open http://localhost:3000
```

### 3. Run 2-Replica Load-Balanced Cluster with Docker Compose
```bash
docker-compose up --build
# Open http://localhost
```

---

## LCNC & Workspace References

- **Make.com Scenario Blueprint:** `make_workflow_exports/make_scenario_blueprint_v10.json` (Import into Make.com → Scenarios → Import Blueprint)
- **Airtable Data Seed:** `make_workflow_exports/airtable_dispatch_seed.csv` (Import into Airtable → Create Base → CSV)
- **Live LCNC Workspace URL:** [Airtable Multi-Tenant Dispatch Workspace](https://airtable.com/invite/l?inviteId=invShwOAp42IiEScx&inviteToken=3ceb87a61b01692a27a7bf4b2eb1eaaa3cbbdbe3e858a124b404ce6187f827a8&utm_medium=email&utm_source=product_team&utm_content=transactional-alerts) (plus importable Make.com 6-node blueprint in `make_workflow_exports/make_scenario_blueprint_v10.json`)
- **GitHub Repository URL:** [https://github.com/THESH1NE1/ITC6250-Service-Dispatch-Platform](https://github.com/THESH1NE1/ITC6250-Service-Dispatch-Platform)

