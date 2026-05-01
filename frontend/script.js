const messageBox = document.getElementById("message");
const welcomeUser = document.getElementById("welcome-user");
const authoritySelect = document.getElementById("authority-id");
const applicationList = document.getElementById("application-list");
const notificationList = document.getElementById("notification-list");

const tokenKey = "rti_token";
const userKey = "rti_user";

function showMessage(msg, isError = true) {
  messageBox.textContent = msg;
  messageBox.style.color = isError ? "#b42318" : "#166534";
}

function getToken() {
  return localStorage.getItem(tokenKey);
}

function getUser() {
  const value = localStorage.getItem(userKey);
  return value ? JSON.parse(value) : null;
}

function setSession(token, user) {
  localStorage.setItem(tokenKey, token);
  localStorage.setItem(userKey, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(userKey);
}

async function api(path, options = {}) {
  const token = getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data;
}

function renderApplications(items) {
  if (!items.length) {
    applicationList.innerHTML = "<p>No RTI applications filed yet.</p>";
    return;
  }

  applicationList.innerHTML = items
    .map(
      (item) => `
      <div class="item">
        <div><strong>RTI ID:</strong> ${item.rti_id}</div>
        <div><strong>Subject:</strong> ${item.subject}</div>
        <div><strong>Authority:</strong> ${item.authority_name} (${item.department})</div>
        <div><strong>Filed:</strong> ${item.filed_date?.slice(0, 10) || ""}</div>
        <div><strong>Due:</strong> ${item.due_date?.slice(0, 10) || ""}</div>
        <div class="status"><strong>Status:</strong> ${item.status}</div>
        <div><strong>Response Date:</strong> ${item.response_date?.slice(0, 10) || "-"}</div>
        <div><strong>Reply:</strong> ${item.reply || "-"}</div>
      </div>
    `
    )
    .join("");
}

function renderNotifications(items) {
  if (!items.length) {
    notificationList.innerHTML = "<p>No notifications yet.</p>";
    return;
  }

  notificationList.innerHTML = items
    .map(
      (n) => `
      <div class="item">
        <div><strong>RTI ID:</strong> ${n.rti_id}</div>
        <div>${n.message}</div>
        <div><small>${new Date(n.created_at).toLocaleString()}</small></div>
      </div>
    `
    )
    .join("");
}

async function loadAuthorities() {
  const rows = await api("/api/authorities");
  authoritySelect.innerHTML = '<option value="">Select authority</option>';
  rows.forEach((a) => {
    const option = document.createElement("option");
    option.value = a.authority_id;
    option.textContent = `${a.name} - ${a.department}`;
    authoritySelect.appendChild(option);
  });
}

async function loadDashboardData() {
  const [applications, notifications] = await Promise.all([
    api("/api/my-applications"),
    api("/api/my-notifications"),
  ]);
  renderApplications(applications);
  renderNotifications(notifications);
}

async function enterApp() {
  const user = getUser();
  welcomeUser.textContent = `Welcome, ${user?.name || "Applicant"}`;
  await loadAuthorities();
  await loadDashboardData();
}

document.getElementById("rti-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  showMessage("");
  try {
    await api("/api/rti", {
      method: "POST",
      body: JSON.stringify({
        authority_id: Number(document.getElementById("authority-id").value),
        subject: document.getElementById("rti-subject").value.trim(),
      }),
    });
    showMessage("RTI application filed successfully.", false);
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    showMessage(err.message);
  }
});

document.getElementById("refresh-btn").addEventListener("click", async () => {
  try {
    await loadDashboardData();
    showMessage("Data refreshed.", false);
  } catch (err) {
    showMessage(err.message);
  }
});

document.getElementById("logout-btn").addEventListener("click", () => {
  clearSession();
  window.location.href = "login.html";
});

window.addEventListener("load", async () => {
  if (!getToken()) {
    window.location.href = "login.html";
    return;
  }
  try {
    await enterApp();
  } catch (_err) {
    clearSession();
    window.location.href = "login.html";
  }
});
