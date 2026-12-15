// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { loadJobs, searchJobs } from "./lib/jobs.js";
import {
  getSavedJobs,
  saveJob,
  removeSavedJob
} from "./lib/saved-jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY_BYTES = 16 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

class PayloadTooLargeError extends Error {}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError("Request body too large");
    }
    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function createApp(options = {}) {
  const { jobsFile, savedFile } = options;

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs(jobsFile);
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "POST" && url.pathname === "/api/saved") {
        let body;

        try {
          body = await readJsonBody(req);
        } catch (error) {
          if (error instanceof PayloadTooLargeError) {
            return sendJson(res, 413, { error: "Request body too large" });
          }
          return sendJson(res, 400, { error: "Invalid JSON request body" });
        }

        if (!body || typeof body.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: "A valid jobId is required" });
        }

        const job = await saveJob(body.jobId.trim(), { jobsFile, savedFile });

        if (!job) {
          return sendJson(res, 404, { error: "Job not found" });
        }

        return sendJson(res, 200, {
          message: "Job saved successfully",
          job
        });
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        const jobs = await getSavedJobs({ jobsFile, savedFile });
        return sendJson(res, 200, jobs);
      }

      const deleteMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);

      if (req.method === "DELETE" && deleteMatch) {
        let jobId;
        try {
          jobId = decodeURIComponent(deleteMatch[1]).trim();
        } catch {
          return sendJson(res, 400, { error: "Invalid job ID" });
        }

        if (!jobId) {
          return sendJson(res, 400, { error: "A valid jobId is required" });
        }

        const removed = await removeSavedJob(jobId, { savedFile });

        if (!removed) {
          return sendJson(res, 404, {
            error: "Saved job not found"
          });
        }

        return sendJson(res, 200, {
          message: "Job removed successfully"
        });
      }

      if (req.method === "GET" && url.pathname === "/favicon.ico") {
        res.writeHead(204);
        return res.end();
      }

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, {
          "content-type": `${type}; charset=utf-8`,
          "x-content-type-options": "nosniff"
        });
        return res.end(body);
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
