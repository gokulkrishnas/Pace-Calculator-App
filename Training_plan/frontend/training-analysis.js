const API = {
  MARATHONS: "/api/training/marathons",
  GENERATE: "/api/training/generate",
  GET_SAVED: "/api/training/saved",
  SAVE: "/api/training/save",
  DELETE: "/api/training/delete",
};

function getUserEmail() {
  return localStorage.getItem("user_email");
}

let currentPlan = null;

async function apiFetch(url, options = {}) {
  const email = getUserEmail();

  if (!email) {
    throw new Error("User not logged in");
  }

  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-User-Email": email,
      ...(options.headers || {}),
    },
  });

  let data = {};
  try {
    data = await res.json();
  } catch (_) {}

  if (!res.ok || data.success === false) {
    throw new Error(data.message || `Request failed (${res.status})`);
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

const savePlanBtn = el("savePlanBtn");
const viewSavedPlanBtn = el("viewSavedPlanBtn");
const viewSavedPlanBtnTop = el("viewSavedPlanBtnTop");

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
  daysToRaceEl.textContent =
    typeof plan.meta?.daysToRace === "number"
      ? `${plan.meta.daysToRace} days`
      : "—";

  peakMileageEl.textContent =
    plan.meta?.peakMileage
      ? `${plan.meta.peakMileage} mi/week`
      : "—";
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

  const metaParts = [
    plan.event.city,
    plan.event.country_code,
    plan.event.event_date,
  ].filter(Boolean);

  marathonMeta.textContent = metaParts.join(" • ");

  renderSummary(plan);

  weeklyScheduleBody.innerHTML = renderWeeklyTableBody(plan.weekly_schedule);
  progressionBody.innerHTML = renderProgressionTableBody(plan.progression);

  resultsContainer.style.display = "block";
  resultsContainer.scrollIntoView({ behavior: "smooth" });
}

function renderSavedPlanModal(savedRow) {
  const weeklyRows = renderWeeklyTableBody(savedRow.weekly_schedule);
  const progressionRows = renderProgressionTableBody(savedRow.progression);

  savedPlanModalBody.innerHTML = `
    <h5 class="mb-3">Saved Training Plan</h5>

    <p><strong>Event ID:</strong> ${savedRow.event_id}</p>
    <p><strong>Training Days:</strong> ${savedRow.training_days ?? "-"}</p>
    <p><strong>Cross Training:</strong> ${savedRow.cross_training ?? "None"}</p>

    <h6 class="mt-4">Weekly Schedule</h6>
    <div class="table-responsive">
      <table class="table table-dark table-hover table-sm">
        <thead>
          <tr>
            <th>Day</th>
            <th>Workout</th>
            <th>Distance</th>
            <th>Intensity</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          ${weeklyRows}
        </tbody>
      </table>
    </div>

    <h6 class="mt-4">Progression</h6>
    <div class="table-responsive">
      <table class="table table-dark table-hover table-sm">
        <thead>
          <tr>
            <th>Week</th>
            <th>Focus</th>
            <th>Mileage</th>
            <th>Long Run</th>
            <th>Key Workout</th>
          </tr>
        </thead>
        <tbody>
          ${progressionRows}
        </tbody>
      </table>
    </div>
  `;
}

async function loadMarathons() {
  if (!getUserEmail()) {
    authWarning?.classList.remove("d-none");
    marathonSelect.innerHTML =
      `<option disabled selected>Please log in first</option>`;
    return;
  }

  const data = await apiFetch(API.MARATHONS);

  marathonSelect.innerHTML =
    `<option disabled selected>Choose a marathon...</option>`;

  if (!data.marathons.length) {
    marathonSelect.innerHTML =
      `<option disabled>No marathons available</option>`;
    return;
  }

  data.marathons.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = `${m.name} — ${m.city || ""}`;
    marathonSelect.appendChild(opt);
  });
}

trainingForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const eventId = marathonSelect.value;
  if (!eventId) return alert("Please select a marathon.");

  try {
    const data = await apiFetch(API.GENERATE, {
      method: "POST",
      body: JSON.stringify({
        event_id: Number(eventId),
        training_days: Number(trainingDaysSelect.value) || null,
        cross_training: crossTrainingSelect.value || null,
      }),
    });

    renderGeneratedPlan(data.plan);
  } catch (err) {
    alert(err.message);
  }
});

savePlanBtn?.addEventListener("click", async () => {
  if (!currentPlan) return alert("Generate a plan first.");

  const existing = await apiFetch(API.GET_SAVED);
  if (existing.exists) {
    overrideModal?.show();
    return;
  }

  await apiFetch(API.SAVE, {
    method: "POST",
    body: JSON.stringify({ plan: currentPlan }),
  });

  alert("Training plan saved!");
});

confirmOverrideBtn?.addEventListener("click", async () => {
  await apiFetch(API.SAVE, {
    method: "POST",
    body: JSON.stringify({ plan: currentPlan }),
  });

  overrideModal?.hide();
  alert("Saved plan updated!");
});

async function openSavedPlan() {
  const saved = await apiFetch(API.GET_SAVED);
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

  renderGeneratedPlan(reconstructedPlan);

  renderSavedPlanModal(savedRow);
  savedPlanModal?.show();
}

viewSavedPlanBtn?.addEventListener("click", openSavedPlan);
viewSavedPlanBtnTop?.addEventListener("click", openSavedPlan);

deleteSavedPlanBtn?.addEventListener("click", async () => {
  if (!confirm("Delete saved plan?")) return;

  await apiFetch(API.DELETE, { method: "DELETE" });
  savedPlanModal?.hide();
  alert("Saved plan deleted.");
});

document.addEventListener("DOMContentLoaded", () => {
  const email = getUserEmail();

  if (!email) {
    alert("Please log in to access training plans.");
    window.location.href = "/login.html";
    return;
  }

  loadMarathons().catch(err => alert(err.message));
});
