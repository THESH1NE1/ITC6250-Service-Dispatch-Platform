# Intelligent Cloud-Based Service Dispatch Platform — Version 9
**Author:** Rongqi Wei  
**Lab:** 11.6 Lab Exercise 9 — Comparing Manual and AI-Assisted Development

---

## 1. Planned Feature Extension (Step 1)
To extend Version 8 into Version 9 based on dispatcher workflow needs, I planned and implemented two interconnected features:
1. **Timestamped Dispatch Field Notes & Audit Drawer:** Allows dispatch supervisors and technicians to log timestamped operational notes directly inside each ticket (persisted in `db.json` via a new `POST /api/projects/:id/notes` endpoint with automatic PII redaction) and search across note contents.
2. **Filtered CSV Dispatch Report Export & Search Optimization:** Allows supervisors to export the currently filtered ticket view into an Excel-compatible RFC-4180 `.csv` report, combined with debounced search input and keyboard shortcuts (`/` to focus search, `Escape` to clear).

---

## 2. Manual vs. AI-Assisted Development Breakdown (Steps 2 & 3)

### Manual Implementation (Traditional HTML, CSS & Modular Vanilla JS)
* **Semantic HTML5 Refactor (`index.html`):** Replaced generic `<div>` wrappers with semantic `<article>`, `<details>`, `<summary>`, and screen-reader-only `<label class="sr-only">` tags for the ticket cards and expandable notes drawers.
* **Structured CSS (`style.css`):** Manually styled the collapsible `.notes-drawer`, `.note-item`, and responsive `.form-actions` using existing CSS custom properties so both Light and Dark themes remained consistent.
* **Backend & Core State Logic (`server.js`, `script.js`):** Manually wrote the `POST /api/projects/:id/notes` Express route, extracted a reusable `sanitizePII()` helper so field notes also redact phone numbers/emails, preserved existing `notes` arrays during `PUT` edits, and wired the note submission form with a double-submit button lock.

### Selective AI-Assisted Enhancements (GitHub Copilot / ChatGPT)
* **Boilerplate Generation:** Used AI to draft the RFC-4180 CSV field-escaping logic (`escapeCsvField`) handling embedded commas, quotes, and newlines.
* **Learning Unfamiliar Patterns:** Consulted AI on adding a UTF-8 Byte Order Mark (`\uFEFF`) to the client-side `Blob` so exported CSV files open cleanly in Microsoft Excel without encoding glitches, and using `URL.revokeObjectURL()` to prevent memory leaks.
* **Code Optimization:** Used AI to implement a clean `debounce()` utility (180 ms) on the search input listener and global keyboard shortcuts (`/` and `Escape`) that safely ignore keystrokes when typing inside other input fields.
* **Debugging:** Used AI to troubleshoot why `PUT /api/projects/:id` initially wiped out existing ticket notes on edit (fixed by passing `db[index].notes || []` into `transformAndEnrichPayload()`).

---

## 3. How to Run and Test Version 9

### Prerequisites
* Node.js (v18+ recommended) and `express` installed (`npm install express`).

### Running the Application
```bash
cd codebase/application
node server.js
```
Open a browser and navigate to `http://localhost:3000`.

### Testing Checklist
1. **Test Dispatch Field Notes & PII Redaction (Manual Feature):**
   * Click **Dispatch Field Notes** on Ticket #101 to expand the `<details>` drawer.
   * Enter a note containing a phone number, e.g., `Called client at 416-555-0199 to confirm 9 AM window.` and click **Add Note**.
   * Verify the note appears immediately with a timestamp, the phone number is redacted to `[REDACTED-PHONE]`, and the telemetry log at the bottom records a `V9-Dispatch-Notes-Module` event.
   * Refresh the page to confirm the note persists in `codebase/database/db.json`.
2. **Test Note Preservation on Ticket Edit:**
   * Click **Edit** on Ticket #101, update the title, and submit. Verify that previously logged field notes remain intact.
3. **Test Debounced Search, Keyboard Shortcuts & CSV Export (AI-Assisted Feature):**
   * Press `/` on your keyboard (outside any text input) and confirm focus jumps to the search bar.
   * Type a keyword that only appears inside a field note (e.g., `staging`) or filter by **High Urgency**. Confirm the ticket count banner updates dynamically.
   * Click **Export Filtered CSV** and open the downloaded `dispatch_report_YYYY-MM-DD.csv` file in Excel or a text editor to confirm only the filtered rows were exported with properly escaped commas and quotes.
   * Press `Escape` while focused in the search box to clear the filter.
