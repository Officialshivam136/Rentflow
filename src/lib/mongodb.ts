import { MongoClient } from "mongodb";

const globalForMongo = globalThis as unknown as {
  __mongoClientPromise?: Promise<MongoClient>;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI);
}

export async function getMongoClient(): Promise<MongoClient | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!globalForMongo.__mongoClientPromise) {
    const client = new MongoClient(uri);
    globalForMongo.__mongoClientPromise = client.connect();
  }
  return globalForMongo.__mongoClientPromise;
}

export async function saveStoreToMongo(store: unknown): Promise<void> {
  if (!isMongoConfigured()) return;
  try {
    const client = await getMongoClient();
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB || "rentflow");
    await db
      .collection("app_state")
      .updateOne(
        { _id: "singleton" as unknown as never },
        { $set: { data: store, updatedAt: new Date().toISOString() } },
        { upsert: true }
      );
  } catch {
    // Ignore transient network errors so local state stays responsive
  }
}

export async function loadStoreFromMongo<T>(): Promise<T | null> {
  if (!isMongoConfigured()) return null;
  try {
    const client = await getMongoClient();
    if (!client) return null;
    const db = client.db(process.env.MONGODB_DB || "rentflow");
    const doc = await db
      .collection("app_state")
      .findOne({ _id: "singleton" as unknown as never });
    return (doc?.data as T) ?? null;
  } catch {
    return null;
  }
}
