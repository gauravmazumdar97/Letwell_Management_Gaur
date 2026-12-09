import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compare, hash } from "bcryptjs";
import { HttpError } from "./errors.js";
import type { AuthUser } from "../middleware/auth.js";

export type FileAccount = {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  status: "APPROVED";
  roles: ["TENANT"];
  authSource: "file";
  createdAt: string;
};

type FileStore = {
  users: FileAccount[];
};

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, "../../data");
const storePath = path.join(dataDir, "demo-accounts.json");

let writeChain: Promise<unknown> = Promise.resolve();

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function ensureStore(): Promise<void> {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    await fs.access(storePath);
  } catch {
    const empty: FileStore = { users: [] };
    await fs.writeFile(storePath, JSON.stringify(empty, null, 2), "utf8");
  }
}

async function readStore(): Promise<FileStore> {
  await ensureStore();
  let raw = "";
  try {
    raw = await fs.readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as FileStore;
    if (!parsed || !Array.isArray(parsed.users)) {
      throw new Error("Store must contain a users array");
    }
    return parsed;
  } catch (error) {
    throw new HttpError(
      500,
      `Demo account file is unreadable or malformed at ${storePath}. The existing file was left unchanged. Fix or delete it, then retry. (${error instanceof Error ? error.message : "parse error"})`,
    );
  }
}

async function writeStore(store: FileStore): Promise<void> {
  await ensureStore();
  const tempPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(store, null, 2), "utf8");
  await fs.rename(tempPath, storePath);
}

function withStoreLock<T>(operation: () => Promise<T>): Promise<T> {
  const run = writeChain.then(operation, operation);
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function isFileUserId(userId: string): boolean {
  return userId.startsWith("file_");
}

export function toAuthUser(account: FileAccount): AuthUser {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    status: account.status,
    roles: [...account.roles],
    authSource: "file",
  };
}

export async function findFileAccountById(userId: string): Promise<FileAccount | null> {
  const store = await readStore();
  return store.users.find((user) => user.id === userId) ?? null;
}

export async function findFileAccountByEmail(email: string): Promise<FileAccount | null> {
  const normalized = normalizeEmail(email);
  const store = await readStore();
  return store.users.find((user) => user.email === normalized) ?? null;
}

export async function registerFileTenant(input: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthUser> {
  return withStoreLock(async () => {
    const email = normalizeEmail(input.email);
    const store = await readStore();
    if (store.users.some((user) => user.email === email)) {
      throw new HttpError(409, "An account with that email already exists");
    }

    const passwordHash = await hash(input.password, 10);
    const account: FileAccount = {
      id: `file_${randomUUID().replace(/-/g, "")}`,
      email,
      passwordHash,
      name: input.name.trim(),
      status: "APPROVED",
      roles: ["TENANT"],
      authSource: "file",
      createdAt: new Date().toISOString(),
    };
    store.users.push(account);
    await writeStore(store);
    return toAuthUser(account);
  });
}

export async function authenticateFileAccount(
  email: string,
  password: string,
): Promise<AuthUser | null> {
  const account = await findFileAccountByEmail(email);
  if (!account) return null;
  const valid = await compare(password, account.passwordHash);
  if (!valid) return null;
  return toAuthUser(account);
}

/** Stable fingerprint for tests / diagnostics without exposing hashes. */
export function accountFingerprint(account: FileAccount): string {
  return createHash("sha256").update(account.id).digest("hex").slice(0, 12);
}
