# Job Board Starter — Saved Jobs (InsiderOne Assignment)

## 1. Project Overview

**Job Board Starter** is a lightweight full-stack Node.js web application built with zero external npm dependencies. It serves a single-page job board where users can browse and search sample internship listings, save jobs to a persistent list, view saved jobs on the same page, and remove saved jobs. Saved selections are persisted to disk in `saved-jobs.json` so they survive page refreshes and server restarts.

> Note: The job listings in `jobs.json` are fictional sample data created for the InsiderOne internship work sample.

---

## 2. Project Objectives

- Build and extend a minimal Node.js HTTP server and vanilla JavaScript frontend without third-party frameworks or packages.
- Implement full saved-jobs functionality (`save`, `list`, `remove`) backed by JSON file storage.
- Prevent duplicate saved entries and validate all inputs with clear HTTP error responses.
- Preserve saved jobs across browser refreshes and server restarts.
- Cover core search, API, validation, concurrency, and persistence behavior using Node.js's built-in test runner.

---

## 3. Features

- **Browse & Search Jobs**: Lists sample internships from `jobs.json` and filters live by title, company, or location (case-insensitive) via `GET /api/jobs?q=`.
- **Save Jobs**: Save any valid job from the main list via `POST /api/saved`.
- **Saved Jobs View**: Displays all saved jobs with full details on the same page (`GET /api/saved`), keeping button states (`Save Job` / `Saved`) synchronized.
- **Duplicate Prevention**: Saving an already-saved job does not create duplicate entries in `saved-jobs.json` or the UI.
- **Remove Saved Jobs**: Remove jobs from the saved list via `DELETE /api/saved/:jobId`.
- **Disk Persistence**: Saved job IDs are persisted in `saved-jobs.json` and restored automatically on page refresh and server restart.
- **Input & Error Handling**: Clear JSON error responses (`400`, `404`, `413`, `500`) for malformed JSON, invalid or missing `jobId`, unknown job IDs, and oversized payloads.

---

## 4. Technologies Used

- **Runtime**: Node.js (v20+ / ES Modules)
- **Backend**: Built-in `node:http`, `node:fs/promises`, `node:url`
- **Frontend**: Vanilla HTML, CSS, and browser ES Modules (`public/index.html`, `public/app.js`)
- **Storage**: Local JSON files (`jobs.json` and `saved-jobs.json`)
- **Testing**: Node.js built-in test runner (`node:test`) and `node:assert/strict`
- **Dependencies**: None (`0` external packages)

---

## 5. Project Folder Structure

```text
job-board-starter/
├── lib/
│   ├── jobs.js             # Pure functions for loading, searching, and finding jobs
│   └── saved-jobs.js       # Persistence logic for reading, saving, and removing saved job IDs
├── public/
│   ├── index.html          # Main page layout and styling
│   └── app.js              # Client-side fetch logic, search handling, and DOM updates
├── test/
│   ├── jobs.test.js        # Unit tests for job loading, searching, and lookup
│   └── saved-jobs.test.js  # Integration & persistence tests for the saved-jobs API
├── jobs.json               # Sample internship listings dataset
├── saved-jobs.json         # Persisted array of saved job IDs (e.g., ["j2", "j3"])
├── server.js               # HTTP server, routing, request validation, and static file serving
├── package.json            # Project metadata and npm scripts (start, test)
├── .gitignore              # Git exclusions for logs, OS/editor files, env files, and dependencies
└── README.md               # Project documentation
```

---

## 6. Prerequisites

- **Node.js**: Version `20.0.0` or higher (`"engines": { "node": ">=20" }`).
- **npm**: Included with Node.js (used only to run scripts; no packages need to be installed).

Check your installed Node.js version:

```bash
node -v
```

---

## 7. Installation Instructions

1. Clone or download the project repository.
2. Navigate into the project directory (where `package.json` is located):

```bash
cd job-board-starter
```

No `npm install` step is required because the project uses only built-in Node.js modules.

---

## 8. How to Run the Application

Start the HTTP server:

```bash
npm start
```

By default, the server listens on port `3000`. Open your browser at:

```text
http://localhost:3000
```

You can override the port using the `PORT` environment variable:

```bash
PORT=4000 npm start
```

---

## 9. How to Run Tests

Run the full automated test suite using Node.js's built-in test runner:

```bash
npm test
```

The tests in `test/jobs.test.js` and `test/saved-jobs.test.js` use isolated temporary directories for API and persistence tests so your existing `saved-jobs.json` data is never modified during test runs.

---

## 10. API Documentation

All API endpoints return JSON with `content-type: application/json; charset=utf-8` and `x-content-type-options: nosniff`.

| Method | Endpoint | Description | Request Body | Success Status |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Serves the main HTML page (`public/index.html`) | — | `200` |
| `GET` | `/app.js` | Serves the client-side script (`public/app.js`) | — | `200` |
| `GET` | `/api/jobs` | Lists all jobs or filters by query `?q=` | — | `200` |
| `GET` | `/api/saved` | Returns all currently saved job objects | — | `200` |
| `POST` | `/api/saved` | Saves a job by `jobId` (idempotent; no duplicates) | `{ "jobId": "j1" }` | `200` |
| `DELETE` | `/api/saved/:jobId` | Removes a saved job by its `jobId` | — | `200` |

---

## 11. Example API Requests and Responses

### List or Search Jobs (`GET /api/jobs?q=remote`)

**Request:**

```bash
curl "http://localhost:3000/api/jobs?q=remote"
```

**Response (`200 OK`):**

```json
[
  {
    "id": "j1",
    "title": "Data Analyst Intern",
    "company": "Brightlane Retail",
    "location": "Remote",
    "stipend": 12000
  },
  {
    "id": "j3",
    "title": "Content Writer Intern",
    "company": "Tarang Media",
    "location": "Remote",
    "stipend": 8000
  }
]
```

### Save a Job (`POST /api/saved`)

**Request:**

```bash
curl -X POST http://localhost:3000/api/saved \
  -H "Content-Type: application/json" \
  -d '{"jobId":"j1"}'
```

**Response (`200 OK`):**

```json
{
  "message": "Job saved successfully",
  "job": {
    "id": "j1",
    "title": "Data Analyst Intern",
    "company": "Brightlane Retail",
    "location": "Remote",
    "stipend": 12000
  }
}
```

### Get Saved Jobs (`GET /api/saved`)

**Request:**

```bash
curl http://localhost:3000/api/saved
```

**Response (`200 OK`):**

```json
[
  {
    "id": "j1",
    "title": "Data Analyst Intern",
    "company": "Brightlane Retail",
    "location": "Remote",
    "stipend": 12000
  }
]
```

### Remove a Saved Job (`DELETE /api/saved/:jobId`)

**Request:**

```bash
curl -X DELETE http://localhost:3000/api/saved/j1
```

**Response (`200 OK`):**

```json
{
  "message": "Job removed successfully"
}
```

### Error Example (`404 Not Found` for Unknown Job ID)

**Request:**

```bash
curl -X POST http://localhost:3000/api/saved \
  -H "Content-Type: application/json" \
  -d '{"jobId":"unknown-job"}'
```

**Response (`404 Not Found`):**

```json
{
  "error": "Job not found"
}
```

---

## 12. How Saved-Job Persistence Works

1. `saved-jobs.json` stores an array of saved job IDs (for example, `["j2", "j3"]`) rather than duplicating full job objects.
2. When `GET /api/saved` is called, `getSavedJobs()` reads the IDs from `saved-jobs.json`, loads the authoritative job records from `jobs.json`, and returns matching job objects in saved order.
3. When `POST /api/saved` is called, `saveJob()` verifies that the `jobId` exists in `jobs.json`, acquires an in-memory per-file lock (`withFileLock`), checks if the ID is already present, and writes the updated array back to `saved-jobs.json` only if it is not a duplicate.
4. When `DELETE /api/saved/:jobId` is called, `removeSavedJob()` acquires the same lock, removes the matching ID if present, and writes the updated array to disk.
5. If `saved-jobs.json` does not exist yet (`ENOENT`), `readSavedIds()` treats the list as empty (`[]`), and the first save creates the file cleanly.

---

## 13. Important Technical Decisions and Reasons

- **Zero External Dependencies**: Uses Node.js built-in modules (`node:http`, `node:fs/promises`, `node:test`) to stay lightweight, fast to run, and faithful to the starter architecture.
- **Storing Only Job IDs in `saved-jobs.json`**: Keeps persisted data minimal and prevents stale job details if `jobs.json` is updated.
- **Serialized File Mutation Queue (`withFileLock`)**: Prevents concurrent `POST` or `DELETE` requests from reading stale file state and overwriting each other's updates.
- **Configurable File Paths in `createApp()` and `lib/saved-jobs.js`**: Allows tests to run against isolated temporary files via `os.tmpdir()` without touching or risking the user's real `saved-jobs.json`.
- **Idempotent `POST /api/saved` (`200 OK`)**: Ensures duplicate save attempts do not create duplicate entries while returning a clean response to the UI. The frontend also disables already-saved buttons (`Saved`) and re-enables them (`Save Job`) upon removal.
- **Stale Search Request Guard**: Tracks a monotonically increasing search request ID in `public/app.js` so slow out-of-order responses never overwrite newer search results.

---

## 14. Error Handling

| Status | Condition | JSON Response Example |
| --- | --- | --- |
| `400` | Malformed JSON body | `{ "error": "Invalid JSON request body" }` |
| `400` | Missing, non-string, or blank `jobId` | `{ "error": "A valid jobId is required" }` |
| `400` | Invalid URL percent-encoding in `DELETE /api/saved/:jobId` | `{ "error": "Invalid job ID" }` |
| `404` | `jobId` does not exist in `jobs.json` (`POST /api/saved`) | `{ "error": "Job not found" }` |
| `404` | `jobId` is not currently saved (`DELETE /api/saved/:jobId`) | `{ "error": "Saved job not found" }` |
| `404` | Unknown endpoint or HTTP method | `{ "error": "Not found" }` |
| `413` | Request body exceeds 16 KB limit | `{ "error": "Request body too large" }` |
| `500` | Unexpected I/O or server error | `{ "error": "Something went wrong" }` |

---

## 15. Current Limitations

- **Single Shared Storage File**: All visitors share one `saved-jobs.json` file; there is no user authentication or per-user session isolation.
- **Single-Process Lock**: The in-memory promise queue prevents race conditions within a single Node.js process, not across multiple separate server processes.
- **Static Dataset**: Job listings in `jobs.json` are read-only and loaded per request without pagination or admin CRUD endpoints.
- **No Automated Browser E2E Suite**: Automated tests verify backend logic, HTTP APIs, validation, concurrency, and disk persistence; frontend DOM interactions were verified via manual/browser inspection and script checks rather than a headless browser framework.

---

## 16. Future Improvements

- Replace JSON file storage with SQLite or PostgreSQL for multi-process safety and scalability.
- Add user authentication and per-user saved job collections.
- Add pagination, sorting, and multi-criteria filtering (location, stipend range, company).
- Add end-to-end UI tests (e.g., with Playwright) covering search, save, remove, and page refresh flows.

---

## 17. AI Assistance Disclosure

AI assistance was used during the finalization of this project to review the existing codebase, identify edge cases (concurrent file writes, malformed URL encoding, payload size limits, and out-of-order search requests), expand the automated test suite, and draft/structure `README.md`. All code changes were reviewed, tested directly with `npm test`, and verified against the running application.
