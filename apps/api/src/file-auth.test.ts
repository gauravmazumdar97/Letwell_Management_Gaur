import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { registerSchema } from "./validation/auth.js";

describe("file-mode registration validation", () => {
  it("accepts tenant-only registration payloads", () => {
    const parsed = registerSchema.safeParse({
      email: "demo.tenant@letwell.test",
      password: "Password123!",
      name: "Demo Tenant",
      asTenant: true,
      asManager: false,
    });
    assert.equal(parsed.success, true);
  });

  it("normalises through email validation", () => {
    const parsed = registerSchema.safeParse({
      email: "not-an-email",
      password: "Password123!",
      name: "Demo Tenant",
      asTenant: true,
    });
    assert.equal(parsed.success, false);
  });
});
