import { createSeedDb } from "@/data/seed-data";
import type { LocalDb } from "@/data/types";

const STORAGE_KEY = "letwell_static_db_v1";

let memoryDb: LocalDb | null = null;
let ready: Promise<LocalDb> | null = null;

function persist(db: LocalDb): void {
  memoryDb = db;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export async function getDb(): Promise<LocalDb> {
  if (memoryDb) return memoryDb;
  if (!ready) {
    ready = (async () => {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as LocalDb;
          if (parsed?.version === 1 && Array.isArray(parsed.users)) {
            memoryDb = parsed;
            return parsed;
          }
        } catch {
          // Fall through to seed.
        }
      }
      const seeded = await createSeedDb();
      persist(seeded);
      return seeded;
    })();
  }
  return ready;
}

export async function updateDb(mutator: (db: LocalDb) => void): Promise<LocalDb> {
  const db = structuredClone(await getDb());
  mutator(db);
  persist(db);
  return db;
}

export async function resetDb(): Promise<LocalDb> {
  const seeded = await createSeedDb();
  persist(seeded);
  ready = Promise.resolve(seeded);
  return seeded;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
