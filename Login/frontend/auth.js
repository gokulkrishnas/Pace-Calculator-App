/* =======================================
   CONFIG
========================================== */
const API_BASE = "http://localhost:5000";

/* =======================================
   MAIN ENTRY — On Page Load
========================================== */
document.addEventListener("DOMContentLoaded", () => {
    setupSignupHandler();
    setupLoginHandler();
    checkAuthStatus();
});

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

/* =======================================
   LOGIN HANDLER
========================================== */
function setupLoginHandler() {
    const loginForm = document.getElementById("loginForm");
    if (!loginForm) return;

    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        // These IDs MUST match login.html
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
                alert(data.message || "Invalid login.");
                return;
            }

            // Save the JWT token
            localStorage.setItem("jwt_token", data.access_token);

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

    nav.innerHTML = `
        <span class="text-light me-2">
            <i class="bi bi-person-circle"></i> ${user.first_name}
        </span>
        <a class="btn btn-outline-light" href="profile.html">My Details</a>
        <button class="btn btn-brand" onclick="logout()">Logout</button>
    `;
}

/* =======================================
   UPDATE NAVBAR UI — Logged Out
========================================== */
function showLoggedOutUI() {
    const nav = document.querySelector(".navbar .d-flex.gap-2");
    if (!nav) return;

    nav.innerHTML = `
        <a class="btn btn-outline-light" href="login.html">Login</a>
        <a class="btn btn-brand" href="signup.html">Sign Up</a>
    `;
}

/* =======================================
   LOGOUT
========================================== */
function logout() {
    localStorage.removeItem("jwt_token");
    window.location.href = "index.html";
}