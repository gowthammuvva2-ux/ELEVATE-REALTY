import "dotenv/config";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { pool } from "./db.js";

const app = express();
const scrypt = promisify(scryptCallback);
const port = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    const error = new Error("This website origin is not allowed by the API.");
    error.status = 403;
    callback(error);
  }
}));
app.use(express.json({ limit: "20kb" }));

const submissionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many submissions. Please try again later." }
});

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please try again later." }
});

async function hashPassword(password, salt) {
  const derivedKey = await scrypt(password, salt, 64);
  return derivedKey.toString("hex");
}

async function verifyPassword(password, salt, storedHash) {
  const derivedKey = await scrypt(password, salt, 64);
  const storedKey = Buffer.from(storedHash, "hex");
  return storedKey.length === derivedKey.length && timingSafeEqual(storedKey, derivedKey);
}

function readText(value, field, { required = false, max = 500 } = {}) {
  if (typeof value !== "string") {
    return { error: required ? `${field} is required.` : null, value: null };
  }
  const text = value.trim();
  if (required && !text) return { error: `${field} is required.`, value: null };
  if (text.length > max) return { error: `${field} must be ${max} characters or fewer.`, value: null };
  return { error: null, value: text };
}

function readTextField(res, value, field, options) {
  const result = readText(value, field, options);
  if (result.error) {
    res.status(400).json({ error: result.error });
    return null;
  }
  return result.value;
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function respondWithValidationError(res, error) {
  if (!error) return false;
  res.status(400).json({ error });
  return true;
}

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ status: "ok", database: "connected" });
});

app.get("/api/properties", async (req, res) => {
  const { mode } = req.query;
  if (mode && mode !== "Buy" && mode !== "Rent") {
    res.status(400).json({ error: "mode must be Buy or Rent." });
    return;
  }
  const result = await pool.query(
    `SELECT id, slug, title, location, property_type AS "type", bedrooms,
            mode, price, price_label AS "priceLabel", image_class AS "image",
            photo_count AS "photos"
       FROM properties
      WHERE is_active = TRUE AND ($1::text IS NULL OR mode = $1)
      ORDER BY created_at DESC, id`,
    [mode || null]
  );
  res.json({ properties: result.rows });
});

app.post("/api/enquiries", submissionLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const name = readTextField(res, body.name, "Name", { required: true, max: 120 });
  if (name === null) return;
  const email = readTextField(res, body.email, "Email", { required: true, max: 254 });
  if (email === null) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phone = readTextField(res, body.phone, "Phone number", { required: true, max: 30 });
  if (phone === null) return;
  if (!/^[0-9 +()-]{8,30}$/.test(phone)) {
    res.status(400).json({ error: "Enter a valid phone number." });
    return;
  }
  const interest = readTextField(res, body.interest, "Interest", { required: true, max: 80 });
  if (interest === null) return;
  const message = readTextField(res, body.message, "Message", { max: 3000 });

  const result = await pool.query(
    `INSERT INTO enquiries (name, email, phone, interest, message)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, created_at AS "createdAt"`,
    [name, email.toLowerCase(), phone, interest, message || null]
  );
  res.status(201).json({ message: "Enquiry received.", enquiry: result.rows[0] });
});

app.post("/api/newsletter", submissionLimit, async (req, res) => {
  const email = readTextField(res, req.body?.email, "Email", { required: true, max: 254 });
  if (email === null) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  await pool.query(
    `INSERT INTO newsletter_subscribers (email)
     VALUES ($1)
     ON CONFLICT (email) DO UPDATE SET subscribed_at = NOW()`,
    [email.toLowerCase()]
  );
  res.status(201).json({ message: "Subscription saved." });
});

app.post("/api/auth/register", authLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const name = readTextField(res, body.name, "Full name", { required: true, max: 120 });
  if (name === null) return;
  const email = readTextField(res, body.email, "Email", { required: true, max: 254 });
  if (email === null) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const password = readTextField(res, body.password, "Password", { required: true, max: 128 });
  if (password === null) return;
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters." });
    return;
  }

  const normalizedEmail = email.toLowerCase();
  const existing = await pool.query("SELECT id FROM users WHERE email = $1", [normalizedEmail]);
  if (existing.rowCount) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }

  const salt = randomBytes(16).toString("hex");
  const passwordHash = await hashPassword(password, salt);
  const result = await pool.query(
    `INSERT INTO users (name, email, password_salt, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, created_at AS "createdAt"`,
    [name, normalizedEmail, salt, passwordHash]
  );
  res.status(201).json({ message: "Your account has been created.", user: result.rows[0] });
});

app.post("/api/auth/login", authLimit, async (req, res) => {
  const email = readTextField(res, req.body?.email, "Email", { required: true, max: 254 });
  if (email === null) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const password = readTextField(res, req.body?.password, "Password", { required: true, max: 128 });
  if (password === null) return;

  const result = await pool.query(
    `SELECT id, name, email, password_salt AS "passwordSalt", password_hash AS "passwordHash"
       FROM users
      WHERE email = $1`,
    [email.toLowerCase()]
  );
  const user = result.rows[0];
  const validPassword = user ? await verifyPassword(password, user.passwordSalt, user.passwordHash) : false;
  if (!validPassword) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }

  await pool.query(
    "UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1",
    [user.id]
  );
  res.json({
    message: "Signed in successfully.",
    user: { id: user.id, name: user.name, email: user.email }
  });
});

app.post("/api/owner-listings", submissionLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const name = readTextField(res, body.name, "Name", { required: true, max: 120 });
  if (name === null) return;
  const email = readTextField(res, body.email, "Email", { required: true, max: 254 });
  if (email === null) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phone = readTextField(res, body.phone, "Phone number", { required: true, max: 30 });
  if (phone === null) return;
  const location = readTextField(res, body.location, "Location", { required: true, max: 100 });
  if (location === null) return;
  const propertyType = readTextField(res, body.type, "Property type", { required: true, max: 40 });
  if (propertyType === null) return;
  const area = Number(body.area);
  const price = Number(body.price);
  if (!Number.isFinite(area) || area < 200 || area > 50000) {
    res.status(400).json({ error: "Area must be between 200 and 50,000 sq ft." });
    return;
  }
  if (!Number.isFinite(price) || price < 100000) {
    res.status(400).json({ error: "Enter a valid expected price." });
    return;
  }
  const message = readTextField(res, body.message, "Message", { max: 3000 });
  if (body.consent !== true) {
    res.status(400).json({ error: "Confirm that you are authorized to list this property and agree to be contacted." });
    return;
  }
  const reference = `ELV-S-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const result = await pool.query(
    `INSERT INTO owner_listings (reference, name, email, phone, location, property_type, area_sq_ft, expected_price, message)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, reference, status, created_at AS "createdAt"`,
    [reference, name, email.toLowerCase(), phone, location, propertyType, area, price, message || null]
  );
  res.status(201).json({ message: "Listing submitted for review.", listing: result.rows[0] });
});

app.use((req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({ error: "Request body must be valid JSON." });
    return;
  }
  const status = Number.isInteger(error.status) ? error.status : 500;
  console.error("API request failed:", error);
  res.status(status).json({ error: status === 500 ? "The server could not complete the request." : error.message });
});

app.listen(port, () => {
  console.log(`Elevate Realty API listening on http://localhost:${port}`);
});
