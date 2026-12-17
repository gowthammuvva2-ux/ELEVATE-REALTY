import "dotenv/config";
import { closeDatabase, connectToDatabase } from "./db.js";

const allowedDashboards = new Set(["admin", "sales", "organization"]);

try {
  const [emailArgument, accessArgument] = process.argv.slice(2);
  const email = typeof emailArgument === "string" ? emailArgument.trim().toLowerCase() : "";
  if (!email || !accessArgument) {
    throw new Error("Usage: npm run staff:access -- email@example.com admin,sales,organization");
  }

  const dashboardAccess = accessArgument === "none"
    ? []
    : [...new Set(accessArgument.split(",").map(value => value.trim()).filter(Boolean))];
  if (dashboardAccess.some(page => !allowedDashboards.has(page))) {
    throw new Error("Dashboard access must use admin, sales, organization, or none.");
  }

  const db = await connectToDatabase();
  const result = await db.collection("users").updateOne(
    { email },
    { $set: { dashboardAccess, updatedAt: new Date() } }
  );
  if (!result.matchedCount) {
    throw new Error("No account found. Register the staff account on the website first.");
  }
  console.log("Dashboard access updated.");
} catch (error) {
  console.error("Could not update dashboard access:", error.message);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
