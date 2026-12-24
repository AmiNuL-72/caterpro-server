import { MongoClient } from "mongodb";
import { mkdir } from "node:fs/promises";
let uri = process.env.MONGODB_URI;
if (!uri) {
  if (process.env.NODE_ENV === "production") throw Error("Set MONGODB_URI");
  const { MongoMemoryServer } = await import("mongodb-memory-server-core");
  await mkdir(".data", { recursive: true });
  const local = await MongoMemoryServer.create({
    instance: { dbPath: ".data", storageEngine: "wiredTiger" },
  });
  uri = local.getUri();
}
export const client = await new MongoClient(uri).connect();
export const db = client.db("caterpro");
export const users = db.collection("user"),
  packages = db.collection("packages"),
  bookings = db.collection("bookings"),
  categories = db.collection("categories");
await users.createIndex({ email: 1 }, { unique: true });
await categories.createIndex({ name: 1 }, { unique: true });
export const inquiries = db.collection("inquiries");
