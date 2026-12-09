import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  ApiError,
  type AuthUser,
  type Role,
  getActiveRole,
  setActiveRole,
  setToken,
} from "@/lib/api";

type RegisterInput = {
  name: string;
  email: string;
  password: string;
  asTenant: boolean;
  asManager: boolean;
  managerMessage?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  activeRole: Role | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser | null>;
  logout: () => void;
  refresh: () => Promise<void>;
  selectRole: (role: Role) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function applyRoleDefaults(user: AuthUser): Role | null {
  const stored = getActiveRole();
  if (stored && user.roles.includes(stored)) return stored;
  if (user.roles.length === 1) {
    setActiveRole(user.roles[0]);
    return user.roles[0];
  }
  return stored && user.roles.includes(stored) ? stored : user.roles[0] ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRole, setActiveRoleState] = useState<Role | null>(getActiveRole());

  const refresh = useCallback(async () => {
    const token = localStorage.getItem("letwell_token");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api<{ user: AuthUser }>("/api/auth/me");
      setUser(data.user);
      setActiveRoleState(applyRoleDefaults(data.user));
    } catch {
      setToken(null);
      setActiveRole(null);
      setActiveRoleState(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ token: string; user: AuthUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    setActiveRoleState(applyRoleDefaults(data.user));
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await api<{ user: AuthUser; message: string; token?: string }>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    // File-mode demo accounts are approved immediately and return a session token.
    if (data.token && data.user.status === "APPROVED") {
      setToken(data.token);
      setUser(data.user);
      setActiveRoleState(applyRoleDefaults(data.user));
      return data.user;
    }
    return null;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setActiveRole(null);
    setActiveRoleState(null);
    setUser(null);
  }, []);

  const selectRole = useCallback(
    (role: Role) => {
      if (!user?.roles.includes(role)) {
        throw new Error("That workspace is not granted for this account");
      }
      setActiveRole(role);
      setActiveRoleState(role);
    },
    [user],
  );

  const value = useMemo(
    () => ({ user, loading, activeRole, login, register, logout, refresh, selectRole }),
    [user, loading, activeRole, login, register, logout, refresh, selectRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const details = error.details as
      | { fieldErrors?: Record<string, string[] | undefined> }
      | null
      | undefined;
    const fieldErrors = details?.fieldErrors;
    if (fieldErrors) {
      const first = Object.values(fieldErrors).flat().find(Boolean);
      if (first) return first;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}
