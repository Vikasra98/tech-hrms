import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { authApi } from "./api-client";
import type { AppRole } from "./constants";

// ─── Types ───────────────────────────────────────────────────────────────────
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  role: AppRole;
  employeeId?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// ─── Pre-Provisioned Demo Users (Zero-Failure Standby) ────────────────────────
export const DEMO_USERS: Record<string, AuthUser> = {
  "superadmin@techrefresh.demo": {
    id: "demo-superadmin-001",
    email: "superadmin@techrefresh.demo",
    fullName: "Arun Mehta",
    avatarUrl: null,
    role: "superadmin",
  },
  "hr@techrefresh.demo": {
    id: "demo-hr-002",
    email: "hr@techrefresh.demo",
    fullName: "Priya Nair",
    avatarUrl: null,
    role: "hr",
  },
  "accountant@techrefresh.demo": {
    id: "demo-accountant-003",
    email: "accountant@techrefresh.demo",
    fullName: "Rohit Bansal",
    avatarUrl: null,
    role: "accountant",
  },
  "operator@techrefresh.demo": {
    id: "demo-operator-004",
    email: "operator@techrefresh.demo",
    fullName: "System Operator",
    avatarUrl: null,
    role: "operator",
  },
  "employee@techrefresh.demo": {
    id: "demo-employee-005",
    email: "employee@techrefresh.demo",
    fullName: "Rahul Sharma",
    avatarUrl: null,
    role: "employee",
    employeeId: "emp-aakash-45698",
  },
};

const SESSION_STORAGE_KEY = "trs_hrms_auth_user";

// ─── Context ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    // Initial hydration from localStorage if available
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(SESSION_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.id && parsed?.role) {
            return { user: parsed, loading: false, error: null };
          }
        }
      } catch {
        // ignore
      }
    }
    return { user: null, loading: true, error: null };
  });

  /** Refresh the current user data from backend API or local cache */
  const refreshUser = useCallback(async () => {
    // 1. Check local session storage first
    let localSessionUser: AuthUser | null = null;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(SESSION_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.id && parsed?.role) {
            localSessionUser = parsed;
          }
        }
      } catch {
        // ignore
      }
    }

    // 2. Check token and fetch user from Node.js backend
    const token = typeof window !== "undefined" ? localStorage.getItem("trs_auth_token") : null;
    if (token) {
      try {
        const meRes = await authApi.getMe();
        if (meRes?.success && meRes?.user) {
          const user: AuthUser = {
            id: meRes.user.id,
            email: meRes.user.email,
            fullName: meRes.user.name || meRes.user.full_name,
            avatarUrl: meRes.user.avatar_url || null,
            role: meRes.user.role as AppRole,
            employeeId: meRes.user.employee_id || null,
          };
          if (typeof window !== "undefined") {
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
          }
          setState({ user, loading: false, error: null });
          return;
        }
      } catch (err: any) {
        // If 401 Unauthorized, token is expired or invalid - clear session and redirect!
        if (err?.response?.status === 401) {
          if (typeof window !== "undefined") {
            localStorage.removeItem("trs_auth_token");
            localStorage.removeItem(SESSION_STORAGE_KEY);
            sessionStorage.clear();
          }
          setState({ user: null, loading: false, error: "Session expired. Please log in again." });
          if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
            window.location.href = "/login";
          }
          return;
        }
      }
    }

    // 3. Fall back to local user session
    if (localSessionUser) {
      setState({ user: localSessionUser, loading: false, error: null });
      return;
    }

    setState({ user: null, loading: false, error: null });
  }, []);

  /** Login: ONLY log in when API returns 200 OK. Never log in when API returns 401! */
  const login = useCallback(
    async (email: string, password = "") => {
      setState((s) => ({ ...s, loading: true, error: null }));
      const normalizedEmail = email.trim().toLowerCase();

      let authenticatedUser: AuthUser | null = null;

      // 1. Call Node.js Backend API via Axios
      try {
        const backendRes = await authApi.login(normalizedEmail, password);
        if (backendRes?.success && backendRes?.token && backendRes?.user) {
          if (typeof window !== "undefined") {
            localStorage.setItem("trs_auth_token", backendRes.token);
          }
          authenticatedUser = {
            id: backendRes.user.id,
            email: backendRes.user.email,
            fullName: backendRes.user.name || backendRes.user.full_name,
            avatarUrl: backendRes.user.avatar_url || null,
            role: backendRes.user.role as AppRole,
            employeeId: backendRes.user.employee_id || null,
          };
        } else {
          throw new Error("Invalid response from authentication server.");
        }
      } catch (backendErr: any) {
        // STRICT RULE: If backend responded with 401 Unauthorized or any HTTP error, DO NOT LOG IN!
        if (backendErr.response) {
          const status = backendErr.response.status;
          const message =
            backendErr.response.data?.message ||
            (status === 401 ? "Invalid email or password." : `Authentication failed (${status}).`);

          if (typeof window !== "undefined") {
            localStorage.removeItem("trs_auth_token");
            localStorage.removeItem(SESSION_STORAGE_KEY);
          }
          setState({ user: null, loading: false, error: message });
          throw new Error(message);
        }

        // Only reached if network failed completely (server not running)
        console.warn("Backend API network unreachable:", backendErr.message);
        if (typeof window !== "undefined") {
          localStorage.removeItem("trs_auth_token");
          localStorage.removeItem(SESSION_STORAGE_KEY);
        }
        setState({ user: null, loading: false, error: "Authentication server unreachable." });
        throw new Error("Authentication server unreachable. Please ensure the backend is running on port 5000.");
      }

      if (!authenticatedUser) {
        setState({ user: null, loading: false, error: "Invalid credentials" });
        throw new Error("Invalid login credentials.");
      }

      // Store authenticated session ONLY on valid 200 OK
      if (typeof window !== "undefined") {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authenticatedUser));
      }

      setState({ user: authenticatedUser, loading: false, error: null });
    },
    []
  );

  /** Logout */
  const logout = useCallback(async () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem("trs_auth_token");
      try {
        Object.keys(sessionStorage)
          .filter((k) => k.startsWith("trs_popup_dismissed_"))
          .forEach((k) => sessionStorage.removeItem(k));
      } catch {
        // ignore
      }
    }
    setState({ user: null, loading: false, error: null });
  }, []);

  // Hydrate user on mount
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
