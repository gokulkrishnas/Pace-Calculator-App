/* =======================================
   CONFIG
========================================== */
// const API_BASE = "http://localhost:5000";

// new – nginx will forward /api to login-backend
const API_BASE = "/api";


/* =======================================
   COOKIE HELPERS (for PHP microservice)
========================================== */
function setCookie(name, value, days) {
    let expires = "";
    if (days) {
        const d = new Date();
        d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
        expires = "; expires=" + d.toUTCString();
    }
    document.cookie = name + "=" + value + expires + "; path=/";
}

function deleteCookie(name) {
    document.cookie = name + "=; Max-Age=0; path=/";
}

/* =======================================
   MAIN ENTRY — On Page Load
========================================== */
document.addEventListener("DOMContentLoaded", () => {
    setupPasswordVisibilityToggles();
    setupSignupHandler();
    setupLoginHandler();
    setupForgotPasswordHandler();
    setupResetPasswordHandler();
    checkAuthStatus();

});

/* =========================================
   PASSWORD VISIBILITY TOGGLES
========================================= */
function setupPasswordVisibilityToggles() {
    const pairs = [
        { toggleId: "togglePwd", inputId: "password" },
        { toggleId: "togglePwd2", inputId: "loginPassword" }
    ];

    pairs.forEach(({ toggleId, inputId }) => {
        const btn = document.getElementById(toggleId);
        const input = document.getElementById(inputId);
        if (!btn || !input) return;

        // Ensure button accessibility defaults
        if (!btn.hasAttribute("aria-label")) btn.setAttribute("aria-label", "Show password");
        btn.setAttribute("aria-pressed", "false");

        btn.addEventListener("click", () => {
            const willShow = input.type === "password";
            input.type = willShow ? "text" : "password";

            const icon = btn.querySelector("i");
            if (icon) {
                // Bootstrap Icons: bi-eye (hidden) <-> bi-eye-slash (visible)
                icon.classList.toggle("bi-eye", !willShow);
                icon.classList.toggle("bi-eye-slash", willShow);
            }

            btn.setAttribute("aria-label", willShow ? "Hide password" : "Show password");
            btn.setAttribute("aria-pressed", willShow ? "true" : "false");
        });
    });
}

/* =======================================
   SIGNUP HANDLER
========================================== */
function setupSignupHandler() {
    const signupForm = document.getElementById("signupForm");
    if (!signupForm) return;

    signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const payload = {
            first_name: document.getElementById("firstName").value.trim(),
            last_name: document.getElementById("lastName").value.trim(),
            email: document.getElementById("email").value.trim(),
            password: document.getElementById("password").value.trim(),
            mobile: document.getElementById("mobile").value.trim() || null,
            gender: document.getElementById("gender").value || null,
            dob: document.getElementById("dob").value || null
        };

        // ===== SIGNUP VALIDATION =====
        if (!payload.first_name) {
            alert("First name is required.");
            return;
        }

        if (!payload.last_name) {
            alert("Last name is required.");
            return;
        }

        if (!payload.email || !isValidEmail(payload.email)) {
            alert("Please enter a valid email address.");
            return;
        }

        if (!payload.password || !isStrongPassword(payload.password)) {
            alert(
                "Password must be at least 8 characters and include uppercase, lowercase, and a number."
            );
            return;
        }

        if (payload.mobile && !isValidPhone(payload.mobile)) {
            alert("Mobile number must be a valid UK mobile number starting with 7 along with country code (e.g. +447911123456).");
            return;
        }

        if (!payload.dob) {
            alert("Date of birth is required.");
            return;
        }

        if (new Date(payload.dob) > new Date()) {
            alert("Date of birth cannot be in the future.");
            return;
        }



        try {
            const res = await fetch(`${API_BASE}/signup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (!data.success) {
                alert(data.message || "Signup failed.");
                return;
            }

            alert("Account created successfully! Redirecting to login...");
            window.location.href = "/login.html";

        } catch (err) {
            console.error("Signup error:", err);
            alert("Signup failed: could not reach server.");
        }
    });
}

/* =======================================
   LOGIN HANDLER
========================================== */
function setupLoginHandler() {
    const loginForm = document.getElementById("loginForm");
    if (!loginForm) return;

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value.trim();

        // ===== LOGIN VALIDATION =====
        if (!email || !isValidEmail(email)) {
            alert("Please enter a valid email address.");
            return;
        }

        if (!password) {
            alert("Password is required.");
            return;
        }

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (!data.success) {
                alert(data.message || "Invalid login.");
                return;
            }

            // Save the JWT token (for Python /me endpoint)
            localStorage.setItem("jwt_token", data.access_token);

            // Save user in localStorage (handy for JS)
            if (data.user) {
                localStorage.setItem("eiss_user", JSON.stringify(data.user));
                // Also store a cookie for the PHP microservice
                setCookie("eiss_user", encodeURIComponent(JSON.stringify(data.user)), 7);
            }

            alert("Login successful!");
            window.location.href = "index.html";

        } catch (err) {
            console.error("Login error:", err);
            alert("Login failed: could not reach server.");
        }
    });
}

/* =======================================
   CHECK AUTH STATUS — Update Navbar
========================================== */
async function checkAuthStatus() {
    const token = localStorage.getItem("jwt_token");

    if (!token) {
        showLoggedOutUI();
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/me`, {
            headers: { "Authorization": `Bearer ${token}` }
        });

        const data = await res.json();

        if (!data.success) {
            showLoggedOutUI();
            return;
        }

        // Keep cookie in sync in case user details changed
        if (data.user) {
            localStorage.setItem("eiss_user", JSON.stringify(data.user));
            setCookie("eiss_user", encodeURIComponent(JSON.stringify(data.user)), 7);
        }

        showLoggedInUI(data.user);

    } catch (err) {
        console.error("Auth check failed:", err);
        showLoggedOutUI();
    }
}

/* =======================================
   UPDATE NAVBAR UI — Logged In
========================================== */
function showLoggedInUI(user) {
  const nav = document.querySelector(".navbar .d-flex.gap-2");
  if (!nav) return;

  const isAdmin = user.role && user.role.toLowerCase() === "admin";

  // --- Name / Admin area ---
  let nameBlock = "";

  if (isAdmin) {
    // Dropdown only for admin; full-size button (no btn-sm)
    nameBlock = `
      <div class="dropdown me-2">
        <button class="btn btn-outline-light dropdown-toggle" type="button"
                id="adminMenu"
                data-bs-toggle="dropdown" aria-expanded="false">
          <i class="bi bi-person-circle me-1"></i>
          ${user.first_name?.toUpperCase() || ""} ${user.last_name?.toUpperCase() || ""}
        </button>
        <ul class="dropdown-menu dropdown-menu-end" aria-labelledby="adminMenu">
          <li>
            <a class="dropdown-item" href="/pace/admin/import_events.php">
              Import Events
            </a>
          </li>
          <li>
            <a class="dropdown-item" href="/pace/admin/gpx_upload.php">
              Parse GPX
            </a>
          </li>
        </ul>
      </div>
    `;
  } else {
    // Normal user: just the name text (same as before)
    nameBlock = `
      <span class="text-light me-2">
        <i class="bi bi-person-circle"></i>
        ${user.first_name?.toUpperCase() || ""} ${user.last_name?.toUpperCase() || ""}
      </span>
    `;
  }

  // --- Keep My Details & Logout exactly as earlier (full-size buttons) ---
  nav.innerHTML = `
    ${nameBlock}
    <a class="btn btn-outline-light" href="/profile/">My Details</a>
    <button class="btn btn-brand" onclick="logout()">Logout</button>
  `;
}



/* =======================================
   UPDATE NAVBAR UI — Logged Out
========================================== */
function showLoggedOutUI() {
    const nav = document.querySelector(".navbar .d-flex.gap-2");
    if (!nav) return;

    // Clear any saved auth info
    localStorage.removeItem("eiss_user");
    deleteCookie("eiss_user");

    nav.innerHTML = `
        <a class="btn btn-outline-light" href="/login.html">Login</a>
        <a class="btn btn-brand" href="/signup.html">Sign Up</a>
    `;
}


/* =========================================
   FORGOT PASSWORD (EMAIL LINK)
========================================= */
function setupForgotPasswordHandler() {
    const form = document.getElementById("forgotForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("forgotEmail").value.trim();

        try {
            const res = await fetch(`${API_BASE}/forgot-password`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
            });

            const data = await res.json().catch(() => ({}));
            alert(data.message || "If the email exists, a reset link has been sent.");
            window.location.href = "/login.html";

        } catch (err) {
            console.error("Forgot password error:", err);
            alert("Could not process request.");
        }
    });
}

/* =========================================
   RESET PASSWORD (TOKEN)
========================================= */
function setupResetPasswordHandler() {
    const form = document.getElementById("resetForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const params = new URLSearchParams(window.location.search);
        const token = params.get("token");
        const password = document.getElementById("newPassword").value.trim();

        try {
            const res = await fetch(`${API_BASE}/reset-password`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token, password })
            });

            const data = await res.json();

            if (!data.success) {
                alert(data.message || "Password reset failed.");
                return;
            }

            alert("Password updated successfully. Please log in.");
            window.location.href = "/login.html";

        } catch (err) {
            console.error("Reset password error:", err);
            alert("Could not reset password.");
        }
    });
}


/* =======================================
   LOGOUT
========================================== */
function logout() {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("eiss_user");
    deleteCookie("eiss_user");

    // Always redirect to login frontend home
    window.location.href = "/";
}

function deleteCookie(name) {
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
}


/* =========================================
   VALIDATION HELPERS
========================================= */
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password) {
    return (
        password.length >= 8 &&
        /[A-Z]/.test(password) &&
        /[a-z]/.test(password) &&
        /[0-9]/.test(password)
    );
}

function isValidPhone(phone) {
    // UK mobile numbers with country code (+44 or 44), starting with 7
    return /^(?:\+44|44)7\d{9}$/.test(phone);
}

