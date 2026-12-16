import { MongoClient, type Db } from "mongodb";

import { env } from "../config/env.js";

let client: MongoClient | null = null;
let database: Db | null = null;

export async function connectMongo(uri: string = env.mongoUri): Promise<Db> {
  if (database) {
    return database;
  }

  const nextClient = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5_000,
  });
  await nextClient.connect();
  client = nextClient;
  database = nextClient.db();
  return database;
}

export function getMongoDb(): Db {
  if (!database) {
    throw new Error("MongoDB has not been connected yet.");
  }
  return database;
}

export async function closeMongo(): Promise<void> {
  await client?.close();
  client = null;
  database = null;
}

export async function ensureIndexes(db: Db): Promise<void> {
  await db
    .collection("users")
    .createIndex({ emailNormalized: 1 }, { unique: true, name: "email_unique" });

  await db.collection("sessions").createIndex(
    { tokenHash: 1 },
    { unique: true, name: "session_token_unique" },
  );
  await db.collection("sessions").createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: "session_ttl" },
  );
  await db
    .collection("sessions")
    .createIndex({ userId: 1 }, { name: "session_user" });

  await db.collection("saved_usernames").createIndex(
    { userId: 1, usernameNormalized: 1 },
    { unique: true, name: "saved_username_unique" },
  );
  await db.collection("saved_usernames").createIndex(
    { userId: 1, updatedAt: -1 },
    { name: "saved_username_list" },
  );
  await db.collection("saved_usernames").createIndex(
    { userId: 1, collection: 1, updatedAt: -1 },
    { name: "saved_username_collection" },
  );
}
