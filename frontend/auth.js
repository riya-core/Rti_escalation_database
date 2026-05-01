const tokenKey = "rti_token";
const userKey = "rti_user";
const messageBox = document.getElementById("message");

function showMessage(msg, isError = true) {
  if (!messageBox) return;
  messageBox.textContent = msg;
  messageBox.style.color = isError ? "#b42318" : "#166534";
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

function setSession(token, user) {
  localStorage.setItem(tokenKey, token);
  localStorage.setItem(userKey, JSON.stringify(user));
}

const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showMessage("");
    const payload = {
      name: document.getElementById("signup-name").value.trim(),
      pass: document.getElementById("signup-pass").value.trim(),
      address: document.getElementById("signup-address").value.trim(),
      email: document.getElementById("signup-email").value.trim(),
      phone: document.getElementById("signup-phone").value.trim(),
    };

    try {
      await api("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) });
      showMessage("Signup successful. Redirecting to login...", false);
      signupForm.reset();
      setTimeout(() => {
        window.location.href = "login.html";
      }, 900);
    } catch (err) {
      showMessage(err.message);
    }
  });
}

const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    showMessage("");
    const payload = {
      email: document.getElementById("login-email").value.trim(),
      pass: document.getElementById("login-pass").value.trim(),
    };

    try {
      const data = await api("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
      setSession(data.token, data.user);
      window.location.href = "dashboard.html";
    } catch (err) {
      showMessage(err.message);
    }
  });
}
