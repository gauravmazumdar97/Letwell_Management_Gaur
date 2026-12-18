import type { Role } from "@/lib/session";

export const DEMO_PASSWORD = "Password123!";

export type DemoAccount = {
  email: string;
  password: string;
  name: string;
  roles: Role[];
  label: string;
};

/** Seeded demo accounts (also present in `data/seed-data.ts`). */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: "admin@letwell.test",
    password: DEMO_PASSWORD,
    name: "Amelia Hart",
    roles: ["ADMIN"],
    label: "Admin",
  },
  {
    email: "manager.north@letwell.test",
    password: DEMO_PASSWORD,
    name: "Noah Whitfield",
    roles: ["MANAGER"],
    label: "Manager",
  },
  {
    email: "tenant.active@letwell.test",
    password: DEMO_PASSWORD,
    name: "James Okonkwo",
    roles: ["TENANT"],
    label: "Tenant",
  },
];
