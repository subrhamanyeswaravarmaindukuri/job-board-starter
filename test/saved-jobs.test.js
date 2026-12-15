import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function startTestServer(options = {}) {
  const server = createApp(options);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`
  };
}

async function closeServer(server) {
  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

test("Saved jobs API", async (t) => {
  const tempDir = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const savedFile = join(tempDir, "saved-jobs.json");
  await writeFile(savedFile, "[]", "utf8");

  const { server, baseUrl } = await startTestServer({ savedFile });

  try {
    await t.test("GET /api/jobs searches and lists jobs", async () => {
      const response = await fetch(`${baseUrl}/api/jobs?q=remote`);
      const jobs = await response.json();

      assert.equal(response.status, 200);
      assert.deepEqual(jobs.map((j) => j.id), ["j1", "j3", "j6", "j8"]);
    });

    await t.test("POST saves a valid job", async () => {
      const response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1" })
      });

      const result = await response.json();

      assert.equal(response.status, 200);
      assert.equal(result.job.id, "j1");
      assert.equal(result.message, "Job saved successfully");
    });

    await t.test("GET returns saved jobs", async () => {
      const response = await fetch(`${baseUrl}/api/saved`);
      const jobs = await response.json();

      assert.equal(response.status, 200);
      assert.equal(jobs.length, 1);
      assert.equal(jobs[0].id, "j1");
    });

    await t.test("Duplicate saves create only one copy", async () => {
      const response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1" })
      });
      assert.equal(response.status, 200);

      const getResponse = await fetch(`${baseUrl}/api/saved`);
      const jobs = await getResponse.json();

      assert.equal(jobs.length, 1);
    });

    await t.test("Unknown job ID returns 404", async () => {
      const response = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "unknown-job" })
      });

      const result = await response.json();

      assert.equal(response.status, 404);
      assert.equal(result.error, "Job not found");
    });

    await t.test("Invalid request bodies return 400 or 413", async () => {
      const missingField = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      assert.equal(missingField.status, 400);

      const blankJobId = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "   " })
      });
      assert.equal(blankJobId.status, 400);

      const nonStringJobId = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: 123 })
      });
      assert.equal(nonStringJobId.status, 400);

      const malformedJson = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad json"
      });
      assert.equal(malformedJson.status, 400);

      const oversizedBody = await fetch(`${baseUrl}/api/saved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: "j1", extra: "a".repeat(20000) })
      });
      assert.equal(oversizedBody.status, 413);
    });

    await t.test("DELETE removes a saved job", async () => {
      const response = await fetch(`${baseUrl}/api/saved/j1`, {
        method: "DELETE"
      });

      const result = await response.json();

      assert.equal(response.status, 200);
      assert.equal(result.message, "Job removed successfully");

      const getResponse = await fetch(`${baseUrl}/api/saved`);
      const jobs = await getResponse.json();

      assert.equal(jobs.length, 0);
    });

    await t.test("DELETE returns 404 for an unsaved job and 400 for invalid ID", async () => {
      const missingRes = await fetch(`${baseUrl}/api/saved/j1`, {
        method: "DELETE"
      });
      assert.equal(missingRes.status, 404);

      const badEncodingRes = await fetch(`${baseUrl}/api/saved/%E0%A4%A`, {
        method: "DELETE"
      });
      assert.equal(badEncodingRes.status, 400);

      const blankIdRes = await fetch(`${baseUrl}/api/saved/%20%20`, {
        method: "DELETE"
      });
      assert.equal(blankIdRes.status, 400);
    });

    await t.test("Concurrent saves do not overwrite each other", async () => {
      const [res1, res2] = await Promise.all([
        fetch(`${baseUrl}/api/saved`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: "j2" })
        }),
        fetch(`${baseUrl}/api/saved`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: "j4" })
        })
      ]);

      assert.equal(res1.status, 200);
      assert.equal(res2.status, 200);

      const getResponse = await fetch(`${baseUrl}/api/saved`);
      const jobs = await getResponse.json();
      assert.deepEqual(jobs.map((j) => j.id).sort(), ["j2", "j4"]);
    });
  } finally {
    await closeServer(server);
    await rm(tempDir, { recursive: true, force: true });
  }
});

test("Saved jobs persist to disk across server restarts and handle missing file", async () => {
  const tempDir = await mkdtemp(join(tmpdir(), "job-board-persist-"));
  const savedFile = join(tempDir, "saved-jobs.json");

  let instance1;
  let instance2;

  try {
    // First server starts before saved-jobs.json exists on disk.
    instance1 = await startTestServer({ savedFile });

    const initialRes = await fetch(`${instance1.baseUrl}/api/saved`);
    assert.equal(initialRes.status, 200);
    assert.deepEqual(await initialRes.json(), []);

    const saveRes = await fetch(`${instance1.baseUrl}/api/saved`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: "j5" })
    });
    assert.equal(saveRes.status, 200);

    await closeServer(instance1.server);
    instance1 = null;

    // Verify JSON file on disk directly.
    const storedIds = JSON.parse(await readFile(savedFile, "utf8"));
    assert.deepEqual(storedIds, ["j5"]);

    // Second server instance reads persisted state from disk.
    instance2 = await startTestServer({ savedFile });
    const persistedRes = await fetch(`${instance2.baseUrl}/api/saved`);
    const persistedJobs = await persistedRes.json();

    assert.equal(persistedRes.status, 200);
    assert.equal(persistedJobs.length, 1);
    assert.equal(persistedJobs[0].id, "j5");
    assert.equal(persistedJobs[0].title, "UI/UX Design Intern");
  } finally {
    if (instance1) await closeServer(instance1.server);
    if (instance2) await closeServer(instance2.server);
    await rm(tempDir, { recursive: true, force: true });
  }
});
