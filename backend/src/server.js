import "dotenv/config";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pool } from "./db.js";

const app = express();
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

function readText(value, field, { required = false, max = 500 } = {}) {
  if (typeof value !== "string") {
    return required ? `${field} is required.` : null;
  }
  const text = value.trim();
  if (required && !text) return `${field} is required.`;
  if (text.length > max) return `${field} must be ${max} characters or fewer.`;
  return text;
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
  const name = readText(body.name, "Name", { required: true, max: 120 });
  if (respondWithValidationError(res, name)) return;
  const email = readText(body.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, email)) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phone = readText(body.phone, "Phone number", { required: true, max: 30 });
  if (respondWithValidationError(res, phone)) return;
  if (!/^[0-9 +()-]{8,30}$/.test(phone)) {
    res.status(400).json({ error: "Enter a valid phone number." });
    return;
  }
  const interest = readText(body.interest, "Interest", { required: true, max: 80 });
  if (respondWithValidationError(res, interest)) return;
  const message = readText(body.message, "Message", { max: 3000 });
  if (respondWithValidationError(res, message)) return;

  const result = await pool.query(
    `INSERT INTO enquiries (name, email, phone, interest, message)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, created_at AS "createdAt"`,
    [name, email.toLowerCase(), phone, interest, message || null]
  );
  res.status(201).json({ message: "Enquiry received.", enquiry: result.rows[0] });
});

app.post("/api/newsletter", submissionLimit, async (req, res) => {
  const email = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, email)) return;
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

app.post("/api/owner-listings", submissionLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const name = readText(body.name, "Name", { required: true, max: 120 });
  if (respondWithValidationError(res, name)) return;
  const email = readText(body.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, email)) return;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phone = readText(body.phone, "Phone number", { required: true, max: 30 });
  if (respondWithValidationError(res, phone)) return;
  const location = readText(body.location, "Location", { required: true, max: 100 });
  if (respondWithValidationError(res, location)) return;
  const propertyType = readText(body.type, "Property type", { required: true, max: 40 });
  if (respondWithValidationError(res, propertyType)) return;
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
  const message = readText(body.message, "Message", { max: 3000 });
  if (respondWithValidationError(res, message)) return;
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
