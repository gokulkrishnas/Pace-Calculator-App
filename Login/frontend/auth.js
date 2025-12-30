/* =========================================
   CONFIG
========================================= */
const API_BASE = "http://localhost:5000";

/* =========================================
   PAGE LOAD
========================================= */
document.addEventListener("DOMContentLoaded", () => {
    setupSignupHandler();
    setupLoginHandler();
    setupForgotPasswordHandler();
    setupResetPasswordHandler();
    checkAuthStatus();
});

/* =========================================
   SIGNUP
========================================= */
function setupSignupHandler() {
    const form = document.getElementById("signupForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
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
            window.location.href = "login.html";

        } catch (err) {
            console.error("Signup error:", err);
            alert("Signup failed: could not reach server.");
        }
    });
}

/* =========================================
   LOGIN
========================================= */
function setupLoginHandler() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value.trim();

        try {
            const res = await fetch(`${API_BASE}/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (!data.success) {
                alert(data.message || "Invalid login credentials.");
                return;
            }

            localStorage.setItem("jwt_token", data.access_token);
            window.location.href = "index.html";

        } catch (err) {
            console.error("Login error:", err);
            alert("Login failed: could not reach server.");
        }
    });
}

/* =========================================
   AUTH STATUS / NAVBAR UPDATE
========================================= */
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

        if (!res.ok) throw new Error("Unauthorized");

        const data = await res.json();
        showLoggedInUI(data.user);

    } catch (err) {
        console.error("Auth check failed:", err);
        showLoggedOutUI();
    }
}

function showLoggedInUI(user) {
    const nav = document.querySelector(".navbar .d-flex.gap-2");
    if (!nav) return;

    nav.innerHTML = `
        <span class="text-light me-2">
            <i class="bi bi-person-circle"></i> ${user.first_name}
        </span>
        <a class="btn btn-outline-light" href="profile.html">My Details</a>
        <button class="btn btn-brand" onclick="logout()">Logout</button>
    `;
}

function showLoggedOutUI() {
    const nav = document.querySelector(".navbar .d-flex.gap-2");
    if (!nav) return;

    nav.innerHTML = `
        <a class="btn btn-outline-light" href="login.html">Login</a>
        <a class="btn btn-brand" href="signup.html">Sign Up</a>
    `;
}

function logout() {
    localStorage.removeItem("jwt_token");
    window.location.href = "index.html";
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
            window.location.href = "login.html";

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
            window.location.href = "login.html";

        } catch (err) {
            console.error("Reset password error:", err);
            alert("Could not reset password.");
        }
    });
}