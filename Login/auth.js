const API = "http://localhost:5000";


// ========================================
// UPDATE NAVBAR ON EVERY PAGE
// ========================================
async function updateHeaderUser() {
  try {
    const res = await fetch(`${API}/session`, {
      method: "GET",
      credentials: "include"
    });

    const data = await res.json();

    const navBtns = document.querySelector(".d-flex.gap-2");
    if (!navBtns) return;

    if (data.loggedIn) {
      navBtns.innerHTML = `
        <span class="text-brand fw-bold me-3">
          Hello, ${data.user.firstName}
        </span>
        <a class="btn btn-outline-light" href="profile.html">My Details</a>
        <button class="btn btn-brand" id="logoutBtn">Logout</button>
      `;

      document.getElementById("logoutBtn").onclick = async () => {
        await fetch(`${API}/logout`, { method: "GET", credentials: "include" });
        location.reload();
      };

    } else {
      navBtns.innerHTML = `
        <a class="btn btn-outline-light" href="login.html">Login</a>
        <a class="btn btn-brand" href="signup.html">Sign Up</a>
      `;
    }
  } catch (err) {
    console.error("Navbar update error:", err);
  }
}

updateHeaderUser();


// ========================================
// LOGIN
// ========================================
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const res = await fetch(`${API}/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: loginEmail.value,
        password: loginPassword.value
      })
    });

    const data = await res.json();

    if (!data.success) {
      alert(data.message);
      if (data.message.includes("does not exist")) {
        setTimeout(() => window.location.assign("signup.html"), 50);
      }
      return;
    }

    setTimeout(() => window.location.assign("login.html"), 50);
  });
}


// ========================================
// SIGNUP
// ========================================
const signupForm = document.getElementById("signupForm");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const res = await fetch(`${API}/signup`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firstName: firstName.value,
        lastName: lastName.value,
        email: email.value,
        password: password.value
      })
    });

    const data = await res.json();

    if (!data.success) return alert(data.message);

    alert("Signup successful! Redirecting to login…");

    // 🔥 FIX — reliable redirect
    setTimeout(() => window.location.assign("login.html"), 50);
  });
}

// ========================================
// FORGOT PASSWORD
// ========================================
const forgotForm = document.getElementById("forgotForm");
if (forgotForm) {
  forgotForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const res = await fetch(`${API}/forgot-password`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: forgotEmail.value })
    });

    const data = await res.json();

    if (data.success) {
      alert("If this email exists, a reset link has been sent.");
      window.location.href = "login.html";
    } else {
      alert("Failed to send reset email.");
    }
  });
}


// ========================================
// RESET PASSWORD
// ========================================
const resetForm = document.getElementById("resetForm");
if (resetForm) {
  resetForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get("token");

    if (!token) return alert("Missing or invalid reset link");

    const res = await fetch(`${API}/reset-password`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        password: newPassword.value
      })
    });

    const data = await res.json();

    if (data.success) {
      alert("Password updated! Please login.");
      window.location.href = "login.html";
    } else {
      alert(data.message);
    }
  });
}


// ========================================
// PROFILE PAGE LOADER
// ========================================
async function loadUserDetails() {
  const container = document.getElementById("profileContainer");
  if (!container) return;

  const res = await fetch(`${API}/user-details`, {
    method: "GET",
    credentials: "include"
  });

  const data = await res.json();

  if (!data.success) {
    container.innerHTML = "<p>You must be logged in to view this page.</p>";
    return;
  }

  container.innerHTML = `
    <h2 class="text-brand">My Profile</h2>
    <p><strong>Email:</strong> ${data.user.email}</p>
    <p><strong>First Name:</strong> ${data.user.firstName}</p>
    <p><strong>Last Name:</strong> ${data.user.lastName}</p>
  `;
}

loadUserDetails();