const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");

let savedJobIds = new Set();
let latestSearchId = 0;

function formatJobText(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function syncSaveButtons() {
  const buttons = list.querySelectorAll("button[data-job-id]");
  for (const button of buttons) {
    const isSaved = savedJobIds.has(button.dataset.jobId);
    button.disabled = isSaved;
    button.textContent = isSaved ? "Saved" : "Save Job";
  }
}

// Display all available jobs
async function show(query = "") {
  const requestId = ++latestSearchId;

  try {
    const res = await fetch(
      `/api/jobs?q=${encodeURIComponent(query)}`
    );

    if (!res.ok) {
      throw new Error("Unable to load jobs");
    }

    const jobs = await res.json();

    if (requestId !== latestSearchId) {
      return;
    }

    list.innerHTML = "";

    if (jobs.length === 0) {
      list.textContent = "No jobs found.";
      return;
    }

    for (const job of jobs) {
      const li = document.createElement("li");

      const details = document.createElement("p");
      details.textContent = formatJobText(job);

      const button = document.createElement("button");
      button.type = "button";
      button.dataset.jobId = job.id;
      button.addEventListener("click", () => saveJob(job.id));

      li.append(details, button);
      list.append(li);
    }

    syncSaveButtons();
  } catch (error) {
    if (requestId !== latestSearchId) {
      return;
    }
    console.error(error);
    list.textContent = "Unable to load jobs.";
  }
}

// Save a job
async function saveJob(jobId) {
  try {
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ jobId })
    });

    const result = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(result.error || "Unable to save job");
      return;
    }

    await showSavedJobs();
  } catch (error) {
    console.error(error);
    alert("Unable to save job.");
  }
}

// Display saved jobs
async function showSavedJobs() {
  try {
    const res = await fetch("/api/saved");

    if (!res.ok) {
      throw new Error("Unable to load saved jobs");
    }

    const jobs = await res.json();
    savedJobIds = new Set(jobs.map((job) => job.id));
    savedList.innerHTML = "";

    if (jobs.length === 0) {
      savedList.textContent = "No saved jobs yet.";
      syncSaveButtons();
      return;
    }

    for (const job of jobs) {
      const li = document.createElement("li");

      const details = document.createElement("p");
      details.textContent = formatJobText(job);

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.textContent = "Remove";

      removeButton.addEventListener("click", () => removeJob(job.id));

      li.append(details, removeButton);
      savedList.append(li);
    }

    syncSaveButtons();
  } catch (error) {
    console.error(error);
    savedList.textContent = "Unable to load saved jobs.";
  }
}

// Remove a saved job
async function removeJob(jobId) {
  try {
    const res = await fetch(
      `/api/saved/${encodeURIComponent(jobId)}`,
      { method: "DELETE" }
    );

    const result = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(result.error || "Unable to remove job");
      return;
    }

    await showSavedJobs();
  } catch (error) {
    console.error(error);
    alert("Unable to remove job.");
  }
}

// Search functionality
search.addEventListener("input", () => {
  show(search.value);
});

// Initial loading
show();
showSavedJobs();
