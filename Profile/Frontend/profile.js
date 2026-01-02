/* =========================
   Profile Dashboard (EISS)
   API routes via nginx:
   GET    /api/profile/me           -> backend /me
   PUT    /api/profile/me           -> backend /me
   GET    /api/profile/pace-history -> backend /pace-history
   GET    /api/profile/pace-stats   -> backend /pace-stats
   POST   /api/profile/picture      -> backend /picture
   DELETE /api/profile/picture      -> backend /picture
========================= */

(() => {
  // ---------- CONFIG ----------
  const API_BASE = "/api/profile";
  const TOKEN_KEY = "jwt_token";

  // ---------- HELPERS ----------
  const $ = (id) => document.getElementById(id);

  function setText(id, value) {
    const el = $(id);
    if (!el) return;
    el.textContent = value;
  }

  function setHtml(id, value) {
    const el = $(id);
    if (!el) return;
    el.innerHTML = value;
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function requireLogin() {
    const t = getToken();
    if (!t) {
      alert("Please login first.");
      window.location.href = "/login.html";
      return false;
    }
    return true;
  }

  async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = options.headers ? { ...options.headers } : {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    return fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  }

  function safeText(v, fallback = "-") {
    if (v === null || v === undefined || v === "") return fallback;
    return String(v);
  }

  function setLoading() {
    setText("profile-fullname", "Loading...");
    setText("profile-email", "Loading...");
  }

  function formatDate(isoLike) {
    if (!isoLike) return "—";
    try {
      const d = new Date(isoLike);
      if (Number.isNaN(d.getTime())) return isoLike;
      return d.toLocaleDateString("en-GB", {
        year: "numeric",
        month: "short",
        day: "2-digit",
      });
    } catch {
      return isoLike;
    }
  }

  // ---------- STATE ----------
  let profile = null;
  let stats = { total: 0, best_pace: "--:--", avg_pace: "--:--" };
  let paceHistory = [];

  // ---------- MODAL ----------
  function openAvatarOptions() {
    const modal = $("avatar-options-modal");
    if (!modal) return;
    modal.classList.add("show");

    const uploadText = $("upload-option-text");
    const removeBtn = $("remove-option-btn");

    if (uploadText) uploadText.textContent = profile?.profile_picture ? "Change Photo" : "Upload Photo";
    if (removeBtn) removeBtn.style.display = profile?.profile_picture ? "flex" : "none";
  }

  function closeAvatarOptions() {
    const modal = $("avatar-options-modal");
    if (!modal) return;
    modal.classList.remove("show");
  }

  function openFilePicker() {
    closeAvatarOptions();
    const input = $("avatar-input");
    if (input) input.click();
  }

  // ---------- TABS ----------
  function switchTab(tabName) {
    document.querySelectorAll(".profile-tab-btn").forEach((btn) => btn.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach((pane) => pane.classList.remove("active"));

    // We have 3 tabs: overview/history/edit
    const btns = document.querySelectorAll(".profile-tab-btn");
    const map = { overview: 0, history: 1, edit: 2 };
    const idx = map[tabName];
    if (idx !== undefined && btns[idx]) btns[idx].classList.add("active");

    const pane = document.getElementById(`tab-${tabName}`);
    if (pane) pane.classList.add("active");
  }

  // ---------- RENDER ----------
  function updateGreeting(firstName) {
    const hour = new Date().getHours();

    let timeOfDay = "Day";
    let icon = "bi-sun";

    if (hour < 12) timeOfDay = "Morning";
    else if (hour < 17) timeOfDay = "Afternoon";
    else {
      timeOfDay = "Evening";
      icon = "bi-moon";
    }

    setHtml("profile-greeting", `<i class="bi ${icon}"></i> Good ${timeOfDay}${firstName ? `, ${firstName}` : ""}!`);
  }

  function renderProfile() {
    // Avatar
    const avatar = $("profile-avatar");
    if (avatar) {
      if (profile?.profile_picture) {
        avatar.style.backgroundImage = `url(${profile.profile_picture})`;
        avatar.innerHTML = "";
      } else {
        avatar.style.backgroundImage = "none";
        const initial = (profile?.first_name?.[0] || "?").toUpperCase();
        avatar.innerHTML = `<span style="color:#ffffff;">${initial}</span>`;
      }
    }

    const fullName =
      `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim() || "User";

    setText("profile-fullname", fullName);
    setText("profile-email", safeText(profile?.email));

    // These ids may or may not exist depending on your navbar/auth.js
    // So keep safe:
    setText("nav-user-name", profile?.first_name || "Account");

    setText("overview-fullname", fullName);
    setText("overview-email", safeText(profile?.email));
    setText("overview-mobile", safeText(profile?.mobile));
    setText("overview-gender", safeText(profile?.gender));
    setText("overview-dob", safeText(profile?.dob));

    setText("account-since", profile?.created_at ? formatDate(profile.created_at) : "—");

    // Edit form
    const fn = $("edit-firstname"); if (fn) fn.value = profile?.first_name || "";
    const ln = $("edit-lastname");  if (ln) ln.value = profile?.last_name || "";
    const em = $("edit-email");     if (em) em.value = profile?.email || "";
    const ph = $("edit-phone");     if (ph) ph.value = profile?.mobile || "";
    const gd = $("edit-gender");    if (gd) gd.value = profile?.gender || "";
    const db = $("edit-dob");       if (db) db.value = profile?.dob || "";

    updateGreeting(profile?.first_name);
  }

  function renderStats() {
    setText("stat-total-races", stats.total ?? 0);
    setText("stat-best-pace", stats.best_pace ?? "--:--");
    setText("stat-avg-pace", stats.avg_pace ?? "--:--");
  }

  function renderHistory() {
    const tbody = $("race-history-body");
    const empty = $("no-history-message");
    if (!tbody || !empty) return;

    if (!paceHistory || paceHistory.length === 0) {
      tbody.innerHTML = "";
      empty.style.display = "block";
      return;
    }

    empty.style.display = "none";

    tbody.innerHTML = paceHistory
      .map((r) => {
        const date = r.created_at ? formatDate(r.created_at) : "—";
        const name = r.prev_event_name || `Event ${r.event_id ?? ""}` || "—";
        const cat = r.race_category ? ` (${r.race_category})` : "";
        const time = r.predicted_total_time || "—";
        const pace = r.avg_pace_str ? `${r.avg_pace_str}/km` : "—";
        const temp = r.temperature_c ?? "—";
        const notes = r.weather_summary || "";

        return `
          <tr>
            <td>${date}</td>
            <td>${name}${cat}</td>
            <td>${time}</td>
            <td>${pace}</td>
            <td>${temp}</td>
            <td class="text-secondary">${notes}</td>
          </tr>
        `;
      })
      .join("");
  }

  // ---------- API LOADERS ----------
  async function loadProfile() {
    const res = await apiFetch("/me", { method: "GET" });

    if (res.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      alert("Session expired. Please login again.");
      window.location.href = "/login.html";
      return false;
    }

    const data = await res.json().catch(() => ({}));
    if (!data.success) throw new Error(data.message || "Failed to load profile");

    profile = data.profile || null;

    renderProfile();
    return true;
  }

  async function loadStats() {
    const res = await apiFetch("/pace-stats", { method: "GET" });
    if (res.status === 401) return;

    const data = await res.json().catch(() => ({}));
    if (!data.success) {
      stats = { total: 0, best_pace: "--:--", avg_pace: "--:--" };
    } else {
      stats = {
        total: data.total ?? 0,
        best_pace: data.best_pace ?? "--:--",
        avg_pace: data.avg_pace ?? "--:--",
      };
    }

    renderStats();
  }

  async function loadHistory(limit = 50) {
    const res = await apiFetch(`/pace-history?limit=${encodeURIComponent(limit)}`, { method: "GET" });
    if (res.status === 401) return;

    const data = await res.json().catch(() => ({}));
    if (!data.success) paceHistory = [];
    else paceHistory = data.items || [];

    renderHistory();
  }

  // ---------- ACTIONS ----------
  async function saveProfile() {
    const payload = {
      first_name: ($("edit-firstname")?.value || "").trim(),
      last_name: ($("edit-lastname")?.value || "").trim(),
      mobile: ($("edit-phone")?.value || "").trim(),
      gender: $("edit-gender")?.value || "",
      dob: $("edit-dob")?.value || "",
    };

    const res = await apiFetch("/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!data.success) {
      alert(data.message || "Update failed");
      return;
    }

    alert("Profile updated!");
    await loadProfile();
    switchTab("overview");
  }

  async function handleAvatarUpload(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Max 5MB image allowed.");
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("profile_picture", file);

    const token = getToken();
    const res = await fetch(`${API_BASE}/picture`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!data.success) {
      alert(data.message || "Upload failed");
      event.target.value = "";
      return;
    }

    if (!profile) profile = {};
    profile.profile_picture = data.profile_picture;

    renderProfile();
    closeAvatarOptions();
    event.target.value = "";
  }

  async function removeAvatar() {
    if (!confirm("Remove profile picture?")) return;

    const res = await apiFetch("/picture", { method: "DELETE" });
    const data = await res.json().catch(() => ({}));

    if (!data.success) {
      alert(data.message || "Remove failed");
      return;
    }

    if (profile) profile.profile_picture = null;
    renderProfile();
    closeAvatarOptions();
  }

  // ---------- LOGOUT ----------
  function setupLogout() {
    const btn = $("logout-btn"); // may not exist (auth.js might handle)
    if (!btn) return;

    btn.addEventListener("click", () => {
      if (!confirm("Are you sure you want to logout?")) return;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("eiss_user");
      window.location.href = "/";
    });
  }

  // ---------- INIT ----------
  async function init() {
    if (!requireLogin()) return;
    setLoading();

    try {
      const ok = await loadProfile();
      if (ok) {
        await loadStats();
        await loadHistory(50);
      }

      $("avatar-options-modal")?.addEventListener("click", function (e) {
        if (e.target === this) closeAvatarOptions();
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeAvatarOptions();
      });

      setupLogout();
    } catch (e) {
      console.error(e);
      alert("Failed to load profile.");
    }
  }

  // ---------- EXPORT GLOBALS (onclick in HTML) ----------
  window.openAvatarOptions = openAvatarOptions;
  window.closeAvatarOptions = closeAvatarOptions;
  window.openFilePicker = openFilePicker;
  window.handleAvatarUpload = handleAvatarUpload;
  window.removeAvatar = removeAvatar;
  window.switchTab = switchTab;
  window.saveProfile = saveProfile;

  document.addEventListener("DOMContentLoaded", init);
})();
