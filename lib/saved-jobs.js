import { readFile, writeFile } from "node:fs/promises";
import { loadJobs, findJob } from "./jobs.js";

const DEFAULT_SAVED_FILE = new URL("../saved-jobs.json", import.meta.url);
const fileQueues = new Map();

// Serialize read-modify-write operations per file path to prevent race conditions.
function withFileLock(filePath, task) {
  const key = filePath instanceof URL ? filePath.href : String(filePath);
  const previous = fileQueues.get(key) ?? Promise.resolve();
  const next = previous.then(task, task);
  const cleanup = next.finally(() => {
    if (fileQueues.get(key) === cleanup) {
      fileQueues.delete(key);
    }
  });
  fileQueues.set(key, cleanup);
  return next;
}

// Read saved job IDs from the JSON file.
async function readSavedIds(savedFile = DEFAULT_SAVED_FILE) {
  let data;
  try {
    data = await readFile(savedFile, "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const parsed = JSON.parse(data);
  if (!Array.isArray(parsed)) {
    throw new Error("saved-jobs.json must contain a JSON array");
  }

  // Deduplicate while preserving order and ignoring non-string entries.
  const seen = new Set();
  const ids = [];
  for (const item of parsed) {
    if (typeof item === "string" && item.trim() && !seen.has(item)) {
      seen.add(item);
      ids.push(item);
    }
  }
  return ids;
}

async function writeSavedIds(savedFile, ids) {
  await writeFile(savedFile, `${JSON.stringify(ids, null, 2)}\n`, "utf8");
}

// Get all saved jobs with their complete details.
export async function getSavedJobs(options = {}) {
  const { savedFile = DEFAULT_SAVED_FILE, jobsFile } = options;
  const savedIds = await readSavedIds(savedFile);
  const jobs = await loadJobs(jobsFile);

  return savedIds
    .map((id) => findJob(jobs, id))
    .filter((job) => job !== null);
}

// Save a job without creating duplicates.
export async function saveJob(jobId, options = {}) {
  if (typeof jobId !== "string" || !jobId.trim()) {
    return null;
  }

  const normalizedId = jobId.trim();
  const { savedFile = DEFAULT_SAVED_FILE, jobsFile } = options;
  const jobs = await loadJobs(jobsFile);
  const job = findJob(jobs, normalizedId);

  if (!job) {
    return null;
  }

  return withFileLock(savedFile, async () => {
    const savedIds = await readSavedIds(savedFile);

    if (!savedIds.includes(normalizedId)) {
      savedIds.push(normalizedId);
      await writeSavedIds(savedFile, savedIds);
    }

    return job;
  });
}

// Remove a saved job.
export async function removeSavedJob(jobId, options = {}) {
  if (typeof jobId !== "string" || !jobId.trim()) {
    return false;
  }

  const normalizedId = jobId.trim();
  const { savedFile = DEFAULT_SAVED_FILE } = options;

  return withFileLock(savedFile, async () => {
    const savedIds = await readSavedIds(savedFile);

    if (!savedIds.includes(normalizedId)) {
      return false;
    }

    const updatedIds = savedIds.filter((id) => id !== normalizedId);
    await writeSavedIds(savedFile, updatedIds);

    return true;
  });
}
