import "dotenv/config";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { ObjectId } from "mongodb";
import { connectToDatabase } from "./db.js";

const app = express();
const port = Number(process.env.PORT || 3000);
const sessionCookieName = "elevate_session";
const sessionDurationSeconds = 7 * 24 * 60 * 60;
const sessionDurationMs = sessionDurationSeconds * 1000;
const passwordHashBytes = 64;
const scryptAsync = promisify(scrypt);
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);
const defaultLocalOrigins = ["http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174"];
const corsOrigins = [...new Set([...allowedOrigins, ...defaultLocalOrigins])];

app.use(helmet());
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || corsOrigins.includes(origin)) {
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
  message: { error: "Too many account attempts. Please try again later." }
});

function readText(value, field, { required = false, max = 500 } = {}) {
  if (typeof value !== "string") {
    return { value: null, error: required ? `${field} is required.` : null };
  }
  const text = value.trim();
  if (required && !text) return { value: null, error: `${field} is required.` };
  if (text.length > max) return { value: null, error: `${field} must be ${max} characters or fewer.` };
  return { value: text, error: null };
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function documentId(value) {
  return /^[a-f\d]{24}$/i.test(value) ? new ObjectId(value) : null;
}

function respondWithValidationError(res, result) {
  if (!result.error) return false;
  res.status(400).json({ error: result.error });
  return true;
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const derivedKey = await scryptAsync(password, salt, passwordHashBytes);
  return { salt, hash: Buffer.from(derivedKey).toString("hex") };
}

async function verifyPassword(password, salt, expectedHash) {
  const derivedKey = await scryptAsync(password, salt, passwordHashBytes);
  const actual = Buffer.from(derivedKey);
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function readSessionToken(req) {
  const cookie = (req.headers.cookie || "")
    .split(";")
    .map(value => value.trim())
    .find(value => value.startsWith(`${sessionCookieName}=`));
  return cookie ? cookie.slice(sessionCookieName.length + 1) : null;
}

function setSessionCookie(res, token) {
  const cookieOptions = process.env.NODE_ENV === "production"
    ? "; Secure; SameSite=None"
    : "; SameSite=Lax";
  res.setHeader("Set-Cookie", `${sessionCookieName}=${token}; HttpOnly; Path=/; Max-Age=${sessionDurationSeconds}${cookieOptions}`);
}

function clearSessionCookie(res) {
  const cookieOptions = process.env.NODE_ENV === "production"
    ? "; Secure; SameSite=None"
    : "; SameSite=Lax";
  res.setHeader("Set-Cookie", `${sessionCookieName}=; HttpOnly; Path=/; Max-Age=0${cookieOptions}`);
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    dashboardAccess: Array.isArray(user.dashboardAccess) ? user.dashboardAccess : []
  };
}

function requireDashboardAccess(page) {
  return async (req, res, next) => {
    try {
      const token = readSessionToken(req);
      if (!token) {
        res.status(401).json({ error: "Sign in to access this dashboard." });
        return;
      }
      const db = await connectToDatabase();
      const session = await db.collection("auth_sessions").findOne({
        tokenHash: hashSessionToken(token),
        expiresAt: { $gt: new Date() }
      });
      if (!session) {
        res.status(401).json({ error: "Your session has expired. Please sign in again." });
        return;
      }
      const user = await db.collection("users").findOne({ _id: session.userId });
      if (!user || !Array.isArray(user.dashboardAccess) || !user.dashboardAccess.includes(page)) {
        res.status(403).json({ error: "This account does not have access to this dashboard." });
        return;
      }
      req.dashboardUser = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

function formatPrice(price) {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return "Price unavailable";
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)} L`;
  return `₹${amount.toLocaleString("en-IN")}`;
}

function mapAdminProperty(property) {
  return {
    id: property._id.toString(),
    title: property.title,
    location: property.location,
    type: property.type,
    bedrooms: property.bedrooms,
    mode: property.mode,
    priceLabel: property.priceLabel || formatPrice(property.price),
    status: property.isActive ? "Live" : "Archived"
  };
}

function mapAdminEnquiry(enquiry) {
  return {
    id: enquiry._id.toString(),
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone || null,
    interest: enquiry.interest,
    property: enquiry.property || enquiry.interest || "General enquiry",
    message: enquiry.message || "—",
    receivedAt: enquiry.createdAt,
    status: enquiry.status === "Reviewed" ? "Reviewed" : "New"
  };
}

function mapOwnerListing(owner) {
  const status = String(owner.status || "pending").toLowerCase();
  const statusLabels = { pending: "Pending", approved: "Approved", declined: "Declined" };
  return {
    id: owner._id.toString(),
    name: owner.name,
    email: owner.email,
    phone: owner.phone || null,
    property: `${owner.areaSqFt ? `${owner.areaSqFt} sq ft ` : ""}${owner.propertyType || "Property"}`,
    location: owner.location,
    expectedPrice: formatPrice(owner.expectedPrice),
    submittedAt: owner.createdAt,
    status: statusLabels[status] || "Pending"
  };
}

function mapSalesLead(lead) {
  return {
    id: lead._id.toString(),
    name: lead.name,
    email: lead.email,
    phone: lead.phone || null,
    property: lead.property || lead.interest || "General enquiry",
    budget: Number(lead.budget) || 0,
    stage: lead.salesStage || "New",
    agent: lead.agent || "Unassigned",
    nextStep: lead.nextStep || "Review enquiry",
    followUp: lead.followUp || lead.createdAt,
    createdAt: lead.createdAt || null
  };
}

function omitContactDetails(record) {
  const { email, phone, ...sharedRecord } = record;
  return sharedRecord;
}

function mapOrganizationMember(member) {
  return {
    id: member._id.toString(),
    name: member.name,
    email: member.email,
    team: member.team,
    role: member.role,
    status: member.status,
    lastActive: member.lastActive || "—"
  };
}

async function createSession(db, user, res) {
  const token = randomBytes(32).toString("base64url");
  await db.collection("auth_sessions").insertOne({
    userId: user._id,
    tokenHash: hashSessionToken(token),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + sessionDurationMs)
  });
  setSessionCookie(res, token);
}

app.get("/api/health", async (req, res) => {
  const db = await connectToDatabase();
  await db.command({ ping: 1 });
  res.json({ status: "ok", database: "connected", provider: "mongodb" });
});

app.post("/api/auth/register", authLimit, async (req, res) => {
  const nameResult = readText(req.body?.name, "Name", { required: true, max: 120 });
  if (respondWithValidationError(res, nameResult)) return;
  const name = nameResult.value;
  if (name.length < 2) {
    res.status(400).json({ error: "Name must be at least 2 characters." });
    return;
  }
  const emailResult = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  const email = emailResult.value;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const password = req.body?.password;
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: "Password must be between 8 and 128 characters." });
    return;
  }

  const db = await connectToDatabase();
  const normalizedEmail = normalizeEmail(email);
  const credentials = await hashPassword(password);
  const createdAt = new Date();
  let user;
  try {
    const result = await db.collection("users").insertOne({
      name,
      email: normalizedEmail,
      passwordSalt: credentials.salt,
      passwordHash: credentials.hash,
      dashboardAccess: [],
      createdAt
    });
    user = { _id: result.insertedId, name, email: normalizedEmail };
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    throw error;
  }

  await createSession(db, user, res);
  res.status(201).json({ user: publicUser(user) });
});

app.post("/api/auth/login", authLimit, async (req, res) => {
  const emailResult = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  const email = emailResult.value;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const password = req.body?.password;
  if (typeof password !== "string" || password.length < 1 || password.length > 128) {
    res.status(400).json({ error: "Enter a valid email address and password." });
    return;
  }

  const db = await connectToDatabase();
  const user = await db.collection("users").findOne({ email: normalizeEmail(email) });
  const valid = user
    ? await verifyPassword(password, user.passwordSalt, user.passwordHash)
    : await verifyPassword(password, "elevate-realty-dummy-salt", "0".repeat(passwordHashBytes * 2));
  if (!valid || !user) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }

  await createSession(db, user, res);
  res.json({ user: publicUser(user) });
});

app.get("/api/auth/me", async (req, res) => {
  const token = readSessionToken(req);
  if (!token) {
    res.json({ user: null });
    return;
  }
  const db = await connectToDatabase();
  const session = await db.collection("auth_sessions").findOne({
    tokenHash: hashSessionToken(token),
    expiresAt: { $gt: new Date() }
  });
  if (!session) {
    res.json({ user: null });
    return;
  }
  const user = await db.collection("users").findOne({ _id: session.userId });
  res.json({ user: user ? publicUser(user) : null });
});

app.post("/api/auth/logout", async (req, res) => {
  const token = readSessionToken(req);
  if (token) {
    const db = await connectToDatabase();
    await db.collection("auth_sessions").deleteOne({ tokenHash: hashSessionToken(token) });
  }
  clearSessionCookie(res);
  res.json({ message: "Signed out." });
});

app.get("/api/properties", async (req, res) => {
  const { mode } = req.query;
  if (mode && mode !== "Buy" && mode !== "Rent") {
    res.status(400).json({ error: "mode must be Buy or Rent." });
    return;
  }
  const db = await connectToDatabase();
  const filter = { isActive: true, ...(mode ? { mode } : {}) };
  const properties = await db.collection("properties")
    .find(filter)
    .sort({ createdAt: -1, _id: 1 })
    .toArray();
  res.json({
    properties: properties.map(({ _id, ...property }) => ({ ...property, id: _id.toString() }))
  });
});

app.get("/api/dashboard/admin", requireDashboardAccess("admin"), async (req, res) => {
  const db = await connectToDatabase();
  const [properties, enquiries, owners] = await Promise.all([
    db.collection("properties").find().sort({ createdAt: -1 }).limit(500).toArray(),
    db.collection("enquiries").find().sort({ createdAt: -1 }).limit(500).toArray(),
    db.collection("owner_listings").find().sort({ createdAt: -1 }).limit(500).toArray()
  ]);
  res.json({
    workspace: {
      properties: properties.map(mapAdminProperty),
      enquiries: enquiries.map(mapAdminEnquiry),
      owners: owners.map(mapOwnerListing)
    }
  });
});

app.post("/api/dashboard/admin/properties", requireDashboardAccess("admin"), async (req, res) => {
  const titleResult = readText(req.body?.title, "Title", { required: true, max: 100 });
  if (respondWithValidationError(res, titleResult)) return;
  const locationResult = readText(req.body?.location, "Location", { required: true, max: 80 });
  if (respondWithValidationError(res, locationResult)) return;
  const typeResult = readText(req.body?.type, "Type", { required: true, max: 40 });
  if (respondWithValidationError(res, typeResult)) return;
  const bedroomsResult = readText(req.body?.bedrooms, "Bedrooms", { required: true, max: 20 });
  if (respondWithValidationError(res, bedroomsResult)) return;
  const modeResult = readText(req.body?.mode, "Listing mode", { required: true, max: 10 });
  if (respondWithValidationError(res, modeResult)) return;
  if (!["Apartment", "Villa", "Plot", "Commercial"].includes(typeResult.value)) {
    res.status(400).json({ error: "Choose a valid property type." });
    return;
  }
  if (!["Buy", "Rent"].includes(modeResult.value)) {
    res.status(400).json({ error: "Choose Buy or Rent for the listing mode." });
    return;
  }
  const price = Number(req.body?.price);
  if (!Number.isFinite(price) || price < 100000 || price > 1000000000000) {
    res.status(400).json({ error: "Enter a valid price in rupees." });
    return;
  }

  const title = titleResult.value;
  const db = await connectToDatabase();
  const inserted = await db.collection("properties").insertOne({
    slug: `${title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "property"}-${Date.now().toString(36)}`,
    title,
    location: locationResult.value,
    type: typeResult.value,
    bedrooms: bedroomsResult.value,
    mode: modeResult.value,
    price,
    priceLabel: formatPrice(price),
    image: "photo-one",
    photos: "01 / 01",
    isActive: true,
    createdAt: new Date()
  });
  const property = await db.collection("properties").findOne({ _id: inserted.insertedId });
  res.status(201).json({ property: mapAdminProperty(property) });
});

app.patch("/api/dashboard/admin/:collection/:id", requireDashboardAccess("admin"), async (req, res) => {
  const id = documentId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "A valid record ID is required." });
    return;
  }
  const status = req.body?.status;
  let collectionName;
  let update;
  if (req.params.collection === "properties" && ["Live", "Archived"].includes(status)) {
    collectionName = "properties";
    update = { isActive: status === "Live" };
  } else if (req.params.collection === "enquiries" && ["New", "Reviewed"].includes(status)) {
    collectionName = "enquiries";
    update = { status };
  } else if (req.params.collection === "owners" && ["Pending", "Approved", "Declined"].includes(status)) {
    collectionName = "owner_listings";
    update = { status: status.toLowerCase() };
  } else {
    res.status(400).json({ error: "The requested record status is invalid." });
    return;
  }

  const result = await (await connectToDatabase()).collection(collectionName).updateOne(
    { _id: id },
    { $set: { ...update, updatedAt: new Date() } }
  );
  if (!result.matchedCount) {
    res.status(404).json({ error: "Dashboard record not found." });
    return;
  }
  res.json({ message: "Dashboard record updated." });
});

app.get("/api/dashboard/sales/leads", requireDashboardAccess("sales"), async (req, res) => {
  const leads = await (await connectToDatabase()).collection("enquiries")
    .find()
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  res.json({ leads: leads.map(mapSalesLead) });
});

app.post("/api/dashboard/sales/leads", requireDashboardAccess("sales"), async (req, res) => {
  const nameResult = readText(req.body?.name, "Name", { required: true, max: 100 });
  if (respondWithValidationError(res, nameResult)) return;
  const emailResult = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  if (!validateEmail(emailResult.value)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phoneInput = req.body?.phone;
  if (phoneInput !== undefined && phoneInput !== null && typeof phoneInput !== "string") {
    res.status(400).json({ error: "Phone number must be text." });
    return;
  }
  const phoneResult = readText(typeof phoneInput === "string" ? phoneInput : "", "Phone number", { max: 30 });
  if (respondWithValidationError(res, phoneResult)) return;
  const phone = phoneResult.value || null;
  if (phone && !/^[0-9 +()-]{8,30}$/.test(phone)) {
    res.status(400).json({ error: "Enter a valid phone number." });
    return;
  }
  const propertyResult = readText(req.body?.property, "Property", { required: true, max: 120 });
  if (respondWithValidationError(res, propertyResult)) return;
  const agentResult = readText(req.body?.agent, "Agent", { required: true, max: 120 });
  if (respondWithValidationError(res, agentResult)) return;
  const budget = Number(req.body?.budget);
  if (!Number.isFinite(budget) || budget <= 0 || budget > 100) {
    res.status(400).json({ error: "Budget must be between ₹0.01 Cr and ₹100 Cr." });
    return;
  }
  const stage = req.body?.stage;
  if (!["New", "Contacted", "Viewing", "Negotiation", "Won", "Lost"].includes(stage)) {
    res.status(400).json({ error: "Choose a valid sales stage." });
    return;
  }
  const createdAt = new Date();
  const followUp = new Date(createdAt);
  followUp.setDate(followUp.getDate() + 1);
  const db = await connectToDatabase();
  const inserted = await db.collection("enquiries").insertOne({
    name: nameResult.value,
    email: normalizeEmail(emailResult.value),
    phone,
    interest: "Sales lead",
    property: propertyResult.value,
    budget,
    salesStage: stage,
    agent: agentResult.value,
    nextStep: "First contact",
    followUp,
    status: "New",
    source: "sales_dashboard",
    createdAt
  });
  const lead = await db.collection("enquiries").findOne({ _id: inserted.insertedId });
  res.status(201).json({ lead: mapSalesLead(lead) });
});

app.patch("/api/dashboard/sales/leads/:id", requireDashboardAccess("sales"), async (req, res) => {
  const id = documentId(req.params.id);
  const stage = req.body?.stage;
  if (!id || !["New", "Contacted", "Viewing", "Negotiation", "Won", "Lost"].includes(stage)) {
    res.status(400).json({ error: "A valid lead ID and sales stage are required." });
    return;
  }
  const result = await (await connectToDatabase()).collection("enquiries").updateOne(
    { _id: id },
    { $set: { salesStage: stage, updatedAt: new Date() } }
  );
  if (!result.matchedCount) {
    res.status(404).json({ error: "Sales lead not found." });
    return;
  }
  res.json({ message: "Sales lead updated." });
});

app.get("/api/dashboard/organization/members", requireDashboardAccess("organization"), async (req, res) => {
  const members = await (await connectToDatabase()).collection("organization_members")
    .find()
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  res.json({ members: members.map(mapOrganizationMember) });
});

app.get("/api/dashboard/organization/shared-data", requireDashboardAccess("organization"), async (req, res) => {
  const db = await connectToDatabase();
  const [properties, enquiries, owners] = await Promise.all([
    db.collection("properties").find().sort({ createdAt: -1 }).limit(500).toArray(),
    db.collection("enquiries").find().sort({ createdAt: -1 }).limit(500).toArray(),
    db.collection("owner_listings").find().sort({ createdAt: -1 }).limit(500).toArray()
  ]);
  res.json({
    workspace: {
      properties: properties.map(mapAdminProperty),
      enquiries: enquiries.map(enquiry => omitContactDetails(mapAdminEnquiry(enquiry))),
      owners: owners.map(owner => omitContactDetails(mapOwnerListing(owner))),
      salesLeads: enquiries.map(enquiry => omitContactDetails(mapSalesLead(enquiry)))
    }
  });
});

app.post("/api/dashboard/organization/members", requireDashboardAccess("organization"), async (req, res) => {
  const nameResult = readText(req.body?.name, "Name", { required: true, max: 100 });
  if (respondWithValidationError(res, nameResult)) return;
  const emailResult = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  if (!validateEmail(emailResult.value)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const teamResult = readText(req.body?.team, "Team", { required: true, max: 80 });
  if (respondWithValidationError(res, teamResult)) return;
  const role = req.body?.role;
  if (!["Owner", "Admin", "Agent", "Viewer"].includes(role)) {
    res.status(400).json({ error: "Choose a valid organization role." });
    return;
  }

  const member = {
    name: nameResult.value,
    email: normalizeEmail(emailResult.value),
    team: teamResult.value,
    role,
    status: "Invited",
    lastActive: "—",
    createdAt: new Date()
  };
  try {
    const result = await (await connectToDatabase()).collection("organization_members").insertOne(member);
    res.status(201).json({ member: mapOrganizationMember({ ...member, _id: result.insertedId }) });
  } catch (error) {
    if (error.code === 11000) {
      res.status(409).json({ error: "This email already has an organization entry." });
      return;
    }
    throw error;
  }
});

app.patch("/api/dashboard/organization/members/:id", requireDashboardAccess("organization"), async (req, res) => {
  const id = documentId(req.params.id);
  if (!id) {
    res.status(400).json({ error: "A valid member ID is required." });
    return;
  }
  const update = {};
  if (req.body?.role !== undefined) {
    if (!["Owner", "Admin", "Agent", "Viewer"].includes(req.body.role)) {
      res.status(400).json({ error: "Choose a valid organization role." });
      return;
    }
    update.role = req.body.role;
  }
  if (req.body?.status !== undefined) {
    if (!["Active", "Inactive"].includes(req.body.status)) {
      res.status(400).json({ error: "Choose Active or Inactive for member status." });
      return;
    }
    update.status = req.body.status;
    if (req.body.status === "Active") update.lastActive = "Just now";
  }
  if (!Object.keys(update).length) {
    res.status(400).json({ error: "Provide a role or status update." });
    return;
  }
  const result = await (await connectToDatabase()).collection("organization_members").updateOne(
    { _id: id },
    { $set: { ...update, updatedAt: new Date() } }
  );
  if (!result.matchedCount) {
    res.status(404).json({ error: "Organization member not found." });
    return;
  }
  res.json({ message: "Organization member updated." });
});

app.post("/api/enquiries", submissionLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const nameResult = readText(body.name, "Name", { required: true, max: 120 });
  if (respondWithValidationError(res, nameResult)) return;
  const name = nameResult.value;
  const emailResult = readText(body.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  const email = emailResult.value;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phoneResult = readText(body.phone, "Phone number", { required: true, max: 30 });
  if (respondWithValidationError(res, phoneResult)) return;
  const phone = phoneResult.value;
  if (!/^[0-9 +()-]{8,30}$/.test(phone)) {
    res.status(400).json({ error: "Enter a valid phone number." });
    return;
  }
  const interestResult = readText(body.interest, "Interest", { required: true, max: 80 });
  if (respondWithValidationError(res, interestResult)) return;
  const interest = interestResult.value;
  const messageResult = readText(body.message, "Message", { max: 3000 });
  if (respondWithValidationError(res, messageResult)) return;
  const message = messageResult.value;

  const createdAt = new Date();
  const result = await (await connectToDatabase()).collection("enquiries").insertOne({
    name,
    email: normalizeEmail(email),
    phone,
    interest,
    message: message || null,
    property: interest,
    budget: null,
    salesStage: "New",
    agent: "Unassigned",
    nextStep: "Review enquiry",
    followUp: createdAt,
    status: "New",
    source: "website",
    createdAt
  });
  res.status(201).json({
    message: "Enquiry received.",
    enquiry: { id: result.insertedId.toString(), createdAt }
  });
});

app.post("/api/newsletter", submissionLimit, async (req, res) => {
  const emailResult = readText(req.body?.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  const email = emailResult.value;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const normalizedEmail = email.toLowerCase();
  await (await connectToDatabase()).collection("newsletter_subscribers").updateOne(
    { email: normalizedEmail },
    { $set: { email: normalizedEmail, subscribedAt: new Date() } },
    { upsert: true }
  );
  res.status(201).json({ message: "Subscription saved." });
});

app.post("/api/owner-listings", submissionLimit, async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const nameResult = readText(body.name, "Name", { required: true, max: 120 });
  if (respondWithValidationError(res, nameResult)) return;
  const name = nameResult.value;
  const emailResult = readText(body.email, "Email", { required: true, max: 254 });
  if (respondWithValidationError(res, emailResult)) return;
  const email = emailResult.value;
  if (!validateEmail(email)) {
    res.status(400).json({ error: "Enter a valid email address." });
    return;
  }
  const phoneResult = readText(body.phone, "Phone number", { required: true, max: 30 });
  if (respondWithValidationError(res, phoneResult)) return;
  const phone = phoneResult.value;
  if (!/^[0-9 +()-]{8,30}$/.test(phone)) {
    res.status(400).json({ error: "Enter a valid phone number." });
    return;
  }
  const locationResult = readText(body.location, "Location", { required: true, max: 100 });
  if (respondWithValidationError(res, locationResult)) return;
  const location = locationResult.value;
  const propertyTypeResult = readText(body.type, "Property type", { required: true, max: 40 });
  if (respondWithValidationError(res, propertyTypeResult)) return;
  const propertyType = propertyTypeResult.value;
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
  const messageResult = readText(body.message, "Message", { max: 3000 });
  if (respondWithValidationError(res, messageResult)) return;
  const message = messageResult.value;
  if (body.consent !== true) {
    res.status(400).json({ error: "Confirm that you are authorized to list this property and agree to be contacted." });
    return;
  }
  const reference = `ELV-S-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const createdAt = new Date();
  const result = await (await connectToDatabase()).collection("owner_listings").insertOne({
    reference,
    name,
    email: email.toLowerCase(),
    phone,
    location,
    propertyType,
    areaSqFt: area,
    expectedPrice: price,
    message: message || null,
    status: "pending",
    createdAt
  });
  res.status(201).json({
    message: "Listing submitted for review.",
    listing: { id: result.insertedId.toString(), reference, status: "pending", createdAt }
  });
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

async function startServer() {
  const db = await connectToDatabase();
  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("auth_sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("auth_sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("organization_members").createIndex({ email: 1 }, { unique: true })
  ]);
  app.listen(port, () => {
    console.log(`Elevate Realty API connected to MongoDB and listening on http://localhost:${port}`);
  });
}

startServer().catch(error => {
  console.error("Could not connect to MongoDB:", error);
  process.exitCode = 1;
});
