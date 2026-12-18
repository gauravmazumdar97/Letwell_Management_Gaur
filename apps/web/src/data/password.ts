export async function hashPassword(password: string): Promise<string> {
  const data = new TextEncoder().encode(`letwell-static:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  const hashed = await hashPassword(password);
  return hashed === passwordHash;
}
