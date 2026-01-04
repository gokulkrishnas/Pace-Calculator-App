const API = {
  MARATHONS: "/api/training/marathons",
  GENERATE: "/api/training/generate",
  GET_SAVED: "/api/training/saved",
  SAVE: "/api/training/save",
  DELETE: "/api/training/delete",
};

let currentPlan = null;

function getToken() {
  return (
    localStorage.getItem("jwt_token") ||
    localStorage.getItem("access_token") ||
    localStorage.getItem("token") ||
    localStorage.getItem("jwt") ||
    sessionStorage.getItem("jwt_token") ||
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

  let data = {};
  try {
    data = await res.json();
  } catch (_) {}

  if (!res.ok || data.success === false) {
    const msg = data.message || data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

const el = (id) => document.getElementById(id);

const authWarning = el("authWarning");
const marathonSelect = el("marathonSelect");
const trainingDaysSelect = el("trainingDays");
const crossTrainingSelect = el("crossTraining");
const trainingForm = el("trainingForm");

const resultsContainer = el("resultsContainer");
const marathonName = el("marathonName");
const marathonMeta = el("marathonMeta");
const weeklyScheduleBody = el("weeklySchedule");
const progressionBody = el("trainingProgression");

const daysToRaceEl = el("daysToRace");
const peakMileageEl = el("peakMileage");
const terrainBadgeEl = el("terrainBadge");

const savePlanBtn = el("savePlanBtn");
const viewSavedPlanBtn = el("viewSavedPlanBtn");

const savedPlanModalEl = el("savedPlanModal");
const savedPlanModalBody = el("savedPlanModalBody");
const deleteSavedPlanBtn = el("deleteSavedPlanBtn");

const overrideModalEl = el("overrideModal");
const confirmOverrideBtn = el("confirmOverrideBtn");

const savedPlanModal =
  savedPlanModalEl ? new bootstrap.Modal(savedPlanModalEl) : null;
const overrideModal =
  overrideModalEl ? new bootstrap.Modal(overrideModalEl) : null;

function renderSummary(plan) {
  const dtr = plan.meta?.daysToRace;
  daysToRaceEl.textContent =
    typeof dtr === "number" ? `${dtr} days` : "—";

  peakMileageEl.textContent =
    plan.meta?.peakMileage ? `${plan.meta.peakMileage} mi/week` : "—";

  if (terrainBadgeEl) {
    terrainBadgeEl.textContent = plan.event?.terrain || "—";
  }
}

function renderWeeklyTableBody(weekly_schedule) {
  return (weekly_schedule || [])
    .map(
      (d) => `
      <tr>
        <td><strong>${d.day}</strong></td>
        <td>${d.type}</td>
        <td>${d.distance}</td>
        <td>${d.pace}</td>
        <td>${d.details}</td>
      </tr>
    `
    )
    .join("");
}

function renderProgressionTableBody(progression) {
  return (progression || [])
    .map(
      (w) => `
      <tr>
        <td><strong>Week ${w.week}</strong></td>
        <td>${w.focus}</td>
        <td>${w.mileage} miles</td>
        <td>${w.longRun}</td>
        <td>${w.keyWorkout}</td>
      </tr>
    `
    )
    .join("");
}

function renderGeneratedPlan(plan) {
  currentPlan = plan;

  marathonName.textContent = plan.event.name;

  const parts = [
    plan.event.city || null,
    plan.event.country_code || null,
    plan.event.event_date || null,
  ].filter(Boolean);
  marathonMeta.textContent = parts.join(" • ");

  renderSummary(plan);

  weeklyScheduleBody.innerHTML = renderWeeklyTableBody(plan.weekly_schedule);
  progressionBody.innerHTML = renderProgressionTableBody(plan.progression);

  resultsContainer.style.display = "block";
  resultsContainer.scrollIntoView({ behavior: "smooth" });
}

function renderSavedPlanModal(savedRow) {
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
          ${renderWeeklyTableBody(schedule)}
        </tbody>
      </table>
    </div>

    <h5 class="text-light mb-3">
      <i class="bi bi-bar-chart-line text-brand me-2"></i>Week Progression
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
          ${renderProgressionTableBody(progression)}
        </tbody>
      </table>
    </div>
  `;
}

async function loadMarathons() {
  const token = getToken();
  if (!token) {
    if (authWarning) authWarning.classList.remove("d-none");
    marathonSelect.innerHTML =
      `<option value="" selected disabled>Please login first</option>`;
    return;
  }

  const data = await apiFetch(API.MARATHONS, { method: "GET" });

  marathonSelect.innerHTML =
    `<option value="" selected disabled>Choose a marathon...</option>`;

  if (!data.marathons.length) {
    marathonSelect.innerHTML =
      `<option value="" selected disabled>No marathon events found</option>`;
    return;
  }

  data.marathons.forEach((m) => {
    const opt = document.createElement("option");
    const label = `${m.name} — ${m.city || ""} (${m.event_date || "Date TBC"})`;
    opt.value = String(m.id);
    opt.textContent = label;
    marathonSelect.appendChild(opt);
  });
}

trainingForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const eventId = marathonSelect.value;
  if (!eventId) return alert("Please select a marathon.");

  const trainingDays = trainingDaysSelect.value
    ? parseInt(trainingDaysSelect.value, 10)
    : null;
  const crossTraining = crossTrainingSelect.value || null;

  try {
    const data = await apiFetch(API.GENERATE, {
      method: "POST",
      body: JSON.stringify({
        event_id: Number(eventId),
        training_days: trainingDays,
        cross_training: crossTraining,
      }),
    });

    renderGeneratedPlan(data.plan);
  } catch (err) {
    alert(err.message);
  }
});

savePlanBtn?.addEventListener("click", async () => {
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

confirmOverrideBtn?.addEventListener("click", async () => {
  if (!currentPlan) return alert("Generate a plan first.");

  try {
    await apiFetch(API.SAVE, {
      method: "POST",
      body: JSON.stringify({ plan: currentPlan }),
    });

    bootstrap.Modal.getInstance(overrideModalEl)?.hide();
    alert("Saved plan updated!");
  } catch (err) {
    alert(err.message);
  }
});

async function openSavedPlan() {
  try {
    const saved = await apiFetch(API.GET_SAVED, { method: "GET" });
    if (!saved.exists) return alert("No saved plan found.");

    const savedRow = saved.saved;

    const reconstructedPlan = {
      event: {
        id: savedRow.event_id,
        name: "Saved event",
        venue: "",
        city: "",
        country_code: "",
        event_date: "",
        terrain: savedRow.terrain || "mixed",
      },
      meta: {
        trainingDays: savedRow.training_days,
        crossTraining: savedRow.cross_training,
        daysToRace: null,
        peakMileage: null,
      },
      weekly_schedule: savedRow.weekly_schedule || [],
      progression: savedRow.progression || [],
    };

    renderSavedPlanModal(savedRow);
    savedPlanModal?.show();
  } catch (err) {
    alert(err.message);
  }
}

viewSavedPlanBtn?.addEventListener("click", openSavedPlan);

deleteSavedPlanBtn?.addEventListener("click", async () => {
  if (!confirm("Delete saved plan?")) return;

  try {
    await apiFetch(API.DELETE, { method: "DELETE" });
    savedPlanModal?.hide();
    alert("Saved plan deleted.");
  } catch (err) {
    alert(err.message);
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const token = getToken();

  if (!token) {
    authWarning?.classList.remove("d-none");
    marathonSelect.innerHTML =
      `<option value="" selected disabled>Please login first</option>`;
    return;
  }

  loadMarathons().catch((err) => {
    marathonSelect.innerHTML =
      `<option value="" selected disabled>Failed to load marathons</option>`;
    alert(err.message);
  });
});
