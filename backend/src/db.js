import { MongoClient } from "mongodb";

const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "elevate_realty";

if (!mongoUri) {
  throw new Error("Configure MONGODB_URI in the server environment or backend/.env.");
}

let client;
let databasePromise;

export function connectToDatabase() {
  if (!mongoUri) {
    throw new Error("Configure MONGODB_URI in the server environment or backend/.env.");
  }
  if (!client) client = new MongoClient(mongoUri);
  if (!databasePromise) {
    databasePromise = client.connect()
      .then(() => client.db(databaseName))
      .catch(error => {
        databasePromise = undefined;
        throw error;
      });
  }
  return databasePromise;
}

export async function closeDatabase() {
  if (client) await client.close();
  client = undefined;
  databasePromise = undefined;
}
