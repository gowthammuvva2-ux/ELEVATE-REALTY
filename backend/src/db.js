import pg from "pg";

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;
const databaseConfig = databaseUrl
  ? { connectionString: databaseUrl }
  : process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER && process.env.DB_PASSWORD
    ? {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 5432),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD
      }
    : null;

if (!databaseConfig) {
  throw new Error("Configure DATABASE_URL or DB_HOST, DB_NAME, DB_USER, and DB_PASSWORD in the backend environment.");
}

export const pool = new Pool(databaseConfig);

pool.on("error", error => {
  console.error("Unexpected PostgreSQL connection error:", error);
});
