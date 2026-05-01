require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const pool = require("./db");
const { authRequired } = require("./middleware");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/signup", async (req, res) => {
  const { name, pass, address, email, phone } = req.body;
  if (!name || !pass || !email) {
    return res.status(400).json({ message: "name, pass, email are required" });
  }
  if (pass.length > 20) {
    return res.status(400).json({ message: "Password must be at most 20 characters" });
  }

  try {
    const [result] = await pool.execute(
      "INSERT INTO APPLICANT (name, pass, address, email, phone) VALUES (?, ?, ?, ?, ?)",
      [name, pass, address || null, email, phone || null]
    );

    return res.status(201).json({
      message: "Signup successful",
      applicant_id: result.insertId,
    });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      if (String(err.message).includes("APPLICANT.email")) {
        return res.status(409).json({ message: "Email already exists. Please login instead." });
      }
      if (String(err.message).includes("APPLICANT.pass")) {
        return res.status(409).json({
          message:
            "This password is already used by another account (because pass is UNIQUE in schema). Please choose a different password.",
        });
      }
      return res.status(409).json({ message: "Duplicate value found. Please change email/password." });
    }
    if (err.code === "ER_DATA_TOO_LONG") {
      return res.status(400).json({ message: "One of the fields is too long for database limits." });
    }
    return res.status(500).json({ message: "Signup failed", error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, pass } = req.body;
  if (!email || !pass) {
    return res.status(400).json({ message: "email and pass are required" });
  }

  try {
    const [rows] = await pool.execute(
      "SELECT applicant_id, name, email FROM APPLICANT WHERE email = ? AND pass = ?",
      [email, pass]
    );

    if (!rows.length) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const applicant = rows[0];
    const token = jwt.sign(
      {
        applicant_id: applicant.applicant_id,
        name: applicant.name,
        email: applicant.email,
      },
      process.env.JWT_SECRET || "rti_secret",
      { expiresIn: "12h" }
    );

    return res.json({ token, user: applicant });
  } catch (err) {
    return res.status(500).json({ message: "Login failed", error: err.message });
  }
});

app.get("/api/authorities", authRequired, async (_req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT authority_id, name, department FROM AUTHORITY ORDER BY name"
    );
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch authorities", error: err.message });
  }
});

app.post("/api/rti", authRequired, async (req, res) => {
  const { authority_id, subject } = req.body;
  if (!authority_id || !subject) {
    return res.status(400).json({ message: "authority_id and subject are required" });
  }

  try {
    const [result] = await pool.execute(
      "INSERT INTO RTI_APPLICATION (applicant_id, authority_id, subject, filed_date) VALUES (?, ?, ?, CURDATE())",
      [req.user.applicant_id, authority_id, subject]
    );

    return res.status(201).json({
      message: "RTI application filed successfully",
      rti_id: result.insertId,
    });
  } catch (err) {
    return res.status(500).json({ message: "Failed to file RTI", error: err.message });
  }
});

app.get("/api/my-applications", authRequired, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT 
        r.rti_id,
        r.subject,
        r.filed_date,
        r.due_date,
        r.status,
        a.name AS authority_name,
        a.department,
        rr.response_date,
        rr.reply
      FROM RTI_APPLICATION r
      JOIN AUTHORITY a ON r.authority_id = a.authority_id
      LEFT JOIN RTI_RESPONSE rr ON r.rti_id = rr.rti_id
      WHERE r.applicant_id = ?
      ORDER BY r.rti_id DESC`,
      [req.user.applicant_id]
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch applications", error: err.message });
  }
});

app.get("/api/my-notifications", authRequired, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT notification_id, rti_id, message, created_at, is_read
       FROM NOTIFICATION
       WHERE recipient_type = 'Applicant' AND recipient_id = ?
       ORDER BY notification_id DESC`,
      [req.user.applicant_id]
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: "Failed to fetch notifications", error: err.message });
  }
});

app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
});

app.listen(PORT, () => {
  console.log(`RTI app running on http://localhost:${PORT}`);
});
