// =====================================================
// API endpoints (use relative paths behind nginx)
// =====================================================
const TRAINING_BASE_URL = "http://localhost:5001";

const API = {
  MARATHONS: `${TRAINING_BASE_URL}/api/training/marathons`,
  GENERATE:  `${TRAINING_BASE_URL}/api/training/generate`,
  GET_SAVED: `${TRAINING_BASE_URL}/api/training/saved`,
  SAVE:      `${TRAINING_BASE_URL}/api/training/save`,
  DELETE:    `${TRAINING_BASE_URL}/api/training/delete`,
};


let currentPlan = null;

// =====================================================
// Token helper (matches common patterns in your project)
// =====================================================
function getToken() {
  return (
    localStorage.getItem("access_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwt") ||
    sessionStorage.getItem("access_token") ||
    sessionStorage.getItem("token") ||
    sessionStorage.getItem("jwt")
  );
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const msg = data.message || data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

// =====================================================
// DOM
// =====================================================
const authWarning = document.getElementById("authWarning");
const marathonSelect = document.getElementById("marathonSelect");
const trainingDaysSelect = document.getElementById("trainingDays");
const crossTrainingSelect = document.getElementById("crossTraining");
const trainingForm = document.getElementById("trainingForm");

const resultsContainer = document.getElementById("resultsContainer");
const marathonName = document.getElementById("marathonName");
const marathonMeta = document.getElementById("marathonMeta");
const weeklyScheduleBody = document.getElementById("weeklySchedule");
const progressionBody = document.getElementById("trainingProgression");

const daysToRaceEl = document.getElementById("daysToRace");
const peakMileageEl = document.getElementById("peakMileage");
const terrainBadgeEl = document.getElementById("terrainBadge");

const savePlanBtn = document.getElementById("savePlanBtn");
const viewSavedPlanBtn = document.getElementById("viewSavedPlanBtn");
const viewSavedPlanBtnTop = document.getElementById("viewSavedPlanBtnTop");

const savedPlanModalEl = document.getElementById("savedPlanModal");
const savedPlanModalBody = document.getElementById("savedPlanModalBody");
const deleteSavedPlanBtn = document.getElementById("deleteSavedPlanBtn");

const overrideModalEl = document.getElementById("overrideModal");
const confirmOverrideBtn = document.getElementById("confirmOverrideBtn");

const savedPlanModal = savedPlanModalEl ? new bootstrap.Modal(savedPlanModalEl) : null;
const overrideModal = overrideModalEl ? new bootstrap.Modal(overrideModalEl) : null;

// =====================================================
// Render helpers
// =====================================================
function renderSummary(plan) {
  const dtr = plan.meta?.daysToRace;
  daysToRaceEl.textContent = (typeof dtr === "number") ? `${dtr} days` : "—";
  peakMileageEl.textContent = plan.meta?.peakMileage ? `${plan.meta.peakMileage} mi/week` : "—";
  terrainBadgeEl.textContent = plan.event?.terrain || "—";
}

function renderGeneratedPlan(plan) {
  currentPlan = plan;

  marathonName.textContent = plan.event.name;
  const parts = [
    plan.event.city ? plan.event.city : null,
    plan.event.country_code ? plan.event.country_code : null,
    plan.event.event_date ? plan.event.event_date : null,
  ].filter(Boolean);
  marathonMeta.textContent = parts.join(" • ");

  renderSummary(plan);

  weeklyScheduleBody.innerHTML = plan.weekly_schedule.map(d => `
    <tr>
      <td><strong>${d.day}</strong></td>
      <td>${d.type}</td>
      <td>${d.distance}</td>
      <td>${d.pace}</td>
      <td>${d.details}</td>
    </tr>
  `).join("");

  progressionBody.innerHTML = plan.progression.map(w => `
    <tr>
      <td><strong>Week ${w.week}</strong></td>
      <td>${w.focus}</td>
      <td>${w.mileage} miles</td>
      <td>${w.longRun}</td>
      <td>${w.keyWorkout}</td>
    </tr>
  `).join("");

  resultsContainer.style.display = "block";
  resultsContainer.scrollIntoView({ behavior: "smooth" });
}

function renderSavedPlanModal(savedRow) {
  // savedRow comes straight from DB row; jsonb is already decoded by psycopg2 RealDictCursor as Python -> JSON in Flask output.
  const schedule = savedRow.weekly_schedule || [];
  const progression = savedRow.progression || [];

  savedPlanModalBody.innerHTML = `
    <div class="card bg-dark border-secondary mb-4">
      <div class="card-body">
        <h4 class="text-light mb-2">
          <i class="bi bi-flag-fill text-brand me-2"></i>Saved Plan
        </h4>
        <div class="row">
          <div class="col-md-4">
            <small class="text-white-50 d-block">Event ID</small>
            <strong class="text-light">${savedRow.event_id}</strong>
          </div>
          <div class="col-md-4">
            <small class="text-white-50 d-block">Training Days</small>
            <strong class="text-light">${savedRow.training_days ?? "-"}</strong>
          </div>
          <div class="col-md-4">
            <small class="text-white-50 d-block">Cross Training</small>
            <strong class="text-light">${savedRow.cross_training ?? "none"}</strong>
          </div>
        </div>
        <div class="mt-2">
          <small class="text-white-50 d-block">Terrain</small>
          <strong class="text-light">${savedRow.terrain ?? "-"}</strong>
        </div>
      </div>
    </div>

    <h5 class="text-light mb-3">
      <i class="bi bi-calendar-week text-brand me-2"></i>Weekly Training Schedule
    </h5>
    <div class="table-responsive mb-4">
      <table class="table table-dark table-hover table-sm">
        <thead>
          <tr>
            <th class="text-light">Day</th>
            <th class="text-light">Workout</th>
            <th class="text-light">Distance</th>
            <th class="text-light">Intensity</th>
            <th class="text-light">Details</th>
          </tr>
        </thead>
        <tbody>
          ${schedule.map(d => `
            <tr>
              <td><strong>${d.day}</strong></td>
              <td>${d.type}</td>
              <td>${d.distance}</td>
              <td>${d.pace}</td>
              <td>${d.details}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <h5 class="text-light mb-3">
      <i class="bi bi-bar-chart-line text-brand me-2"></i>16-Week Progression
    </h5>
    <div class="table-responsive">
      <table class="table table-dark table-hover table-sm">
        <thead>
          <tr>
            <th class="text-light">Week</th>
            <th class="text-light">Focus</th>
            <th class="text-light">Weekly Mileage</th>
            <th class="text-light">Long Run</th>
            <th class="text-light">Key Workout</th>
          </tr>
        </thead>
        <tbody>
          ${progression.map(w => `
            <tr>
              <td><strong>Week ${w.week}</strong></td>
              <td>${w.focus}</td>
              <td>${w.mileage} miles</td>
              <td>${w.longRun}</td>
              <td>${w.keyWorkout}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

// =====================================================
// Load marathons from DB into dropdown
// =====================================================
async function loadMarathons() {
  const token = getToken();
  if (!token) {
    // authWarning.classList.remove("d-none");
    // marathonSelect.innerHTML = `<option value="" selected disabled>Please login first</option>`;
    // return;
    authWarning?.classList.add("d-none");

  }
  console.log("TOKEN:", getToken());

  const data = await apiFetch(API.MARATHONS, { method: "GET" });

  marathonSelect.innerHTML = `<option value="" selected disabled>Choose a marathon...</option>`;
  data.marathons.forEach(m => {
    const label = `${m.name} — ${m.city || ""} (${m.event_date || "Date TBC"})`;
    const opt = document.createElement("option");
    opt.value = String(m.id);
    opt.textContent = label;
    marathonSelect.appendChild(opt);
  });

  if (data.marathons.length === 0) {
    marathonSelect.innerHTML = `<option value="" selected disabled>No marathon events found</option>`;
  }
}

// =====================================================
// Generate plan
// =====================================================
trainingForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const eventId = marathonSelect.value;
  if (!eventId) return alert("Please select a marathon.");

  const trainingDays = trainingDaysSelect.value ? parseInt(trainingDaysSelect.value, 10) : null;
  const crossTraining = crossTrainingSelect.value || null;

  try {
    const data = await apiFetch(API.GENERATE, {
      method: "POST",
      body: JSON.stringify({
        event_id: parseInt(eventId, 10),
        training_days: trainingDays,
        cross_training: crossTraining,
      }),
    });

    renderGeneratedPlan(data.plan);
  } catch (err) {
    alert(err.message);
  }
});

// =====================================================
// Save plan (override flow)
// =====================================================
savePlanBtn.addEventListener("click", async () => {
  if (!currentPlan) return alert("Generate a plan first.");

  try {
    const existing = await apiFetch(API.GET_SAVED, { method: "GET" });
    if (existing.exists) {
      overrideModal?.show();
      return;
    }

    await apiFetch(API.SAVE, {
      method: "POST",
      body: JSON.stringify({ plan: currentPlan }),
    });

    alert("Training plan saved!");
  } catch (err) {
    alert(err.message);
  }
});

confirmOverrideBtn.addEventListener("click", async () => {
  if (!currentPlan) return alert("Generate a plan first.");

  try {
    await apiFetch(API.SAVE, {
      method: "POST",
      body: JSON.stringify({ plan: currentPlan }),
    });

    bootstrap.Modal.getInstance(overrideModalEl)?.hide();
    alert("Saved plan overridden!");
  } catch (err) {
    alert(err.message);
  }
});

// =====================================================
// View saved plan (popup)
// =====================================================
async function openSavedPlanPopup() {
  try {
    const saved = await apiFetch(API.GET_SAVED, { method: "GET" });
    if (!saved.exists) return alert("No saved plan found.");

    renderSavedPlanModal(saved.saved);
    savedPlanModal?.show();
  } catch (err) {
    alert(err.message);
  }
}

viewSavedPlanBtn.addEventListener("click", openSavedPlanPopup);
viewSavedPlanBtnTop.addEventListener("click", openSavedPlanPopup);

// =====================================================
// Delete saved plan
// =====================================================
deleteSavedPlanBtn.addEventListener("click", async () => {
  const ok = confirm("Delete your saved training plan? This cannot be undone.");
  if (!ok) return;

  try {
    await apiFetch(API.DELETE, { method: "DELETE" });
    bootstrap.Modal.getInstance(savedPlanModalEl)?.hide();
    alert("Saved plan deleted.");
  } catch (err) {
    alert(err.message);
  }
});

// =====================================================
// Init
// =====================================================
document.addEventListener("DOMContentLoaded", async () => {
  try {
    await loadMarathons();
  } catch (err) {
    marathonSelect.innerHTML = `<option value="" selected disabled>Failed to load marathons</option>`;
    alert(err.message);
  }
});
