// auth.js

const backendUrl = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", () => {

  // --- PASSWORD TOGGLE FOR LOGIN ---
  const togglePwdLogin = document.getElementById('togglePwd2');
  if (togglePwdLogin) {
    togglePwdLogin.addEventListener('click', function() {
      const input = document.getElementById('loginPassword');
      if (input.type === 'password') { 
        input.type = 'text'; 
        this.innerHTML = '<i class="bi bi-eye-slash"></i>'; 
      } else { 
        input.type = 'password'; 
        this.innerHTML = '<i class="bi bi-eye"></i>'; 
      }
    });
  }

  // --- PASSWORD TOGGLE FOR SIGNUP ---
  const togglePwdSignup = document.getElementById('togglePwd');
  if (togglePwdSignup) {
    togglePwdSignup.addEventListener('click', function() {
      const input = document.getElementById('password');
      if (input.type === 'password') { 
        input.type = 'text'; 
        this.innerHTML = '<i class="bi bi-eye-slash"></i>'; 
      } else { 
        input.type = 'password'; 
        this.innerHTML = '<i class="bi bi-eye"></i>'; 
      }
    });
  }

  // --- LOGIN FORM ---
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value.trim();
      
      if (!email || !password) {
        alert("Please enter both email and password.");
        return;
      }
      
      try {
        const res = await fetch(`${backendUrl}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })
        });
        
        const data = await res.json();
        
        if (res.ok) {
          localStorage.setItem('pacepro_logged_in', '1');
          localStorage.setItem('user_data', JSON.stringify(data.user));
          alert(`Welcome back, ${data.user.first_name}!`);
          window.location.href = 'index.html';
        } else {
          alert(data.error || "Login failed");
        }
      } catch(err) {
        console.error("Login error:", err);
        alert("Could not connect to server. Please check if the backend is running.");
      }
    });
  }

  // --- SIGNUP FORM ---
  const signupForm = document.getElementById('signupForm');
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const first_name = document.getElementById('firstName').value.trim();
      const last_name = document.getElementById('lastName').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value.trim();
      const mobile = document.getElementById('mobile').value.trim();
      const gender = document.getElementById('gender').value;
      const dob = document.getElementById('dob').value;
      
      // Basic validation
      if (!email || !password) {
        alert("Email and password are required.");
        return;
      }
      
      if (password.length < 8) {
        alert("Password must be at least 8 characters long.");
        return;
      }
      
      if (!first_name || !last_name) {
        alert("Please enter your first and last name.");
        return;
      }
      
      if (!dob) {
        alert("Please enter your date of birth.");
        return;
      }
      
      try {
        const res = await fetch(`${backendUrl}/signup`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ first_name, last_name, email, password, mobile, gender, dob })
        });
        
        const data = await res.json();
        
        if (res.ok) {
          alert("Account created successfully! Please log in.");
          window.location.href = "login.html";
        } else {
          alert(data.error || "Signup failed");
        }
      } catch(err) {
        console.error("Signup error:", err);
        alert("Could not connect to server. Please check if the backend is running.");
      }
    });
  }

});
