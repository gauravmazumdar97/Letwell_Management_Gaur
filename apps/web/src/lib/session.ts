export type Role = "TENANT" | "MANAGER" | "ADMIN";
export type AccountStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  status: AccountStatus;
  roles: Role[];
  authSource?: "mysql" | "file";
};

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getToken(): string | null {
  return localStorage.getItem("letwell_token");
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem("letwell_token", token);
  else localStorage.removeItem("letwell_token");
}

export function getActiveRole(): Role | null {
  return (localStorage.getItem("letwell_active_role") as Role | null) ?? null;
}

export function setActiveRole(role: Role | null): void {
  if (role) localStorage.setItem("letwell_active_role", role);
  else localStorage.removeItem("letwell_active_role");
}
