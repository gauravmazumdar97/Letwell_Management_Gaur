import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { setActiveRole, setToken } from "@/lib/session";

export function SiteFooter() {
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  async function resetDemoData() {
    setResetting(true);
    setResetMessage(null);
    try {
      await api("/api/demo/reset", { method: "POST", body: "{}" });
      setToken(null);
      setActiveRole(null);
      setResetMessage("Demo data restored. Refreshing...");
      window.setTimeout(() => {
        window.location.assign("/");
      }, 600);
    } catch {
      setResetMessage("Could not reset demo data.");
      setResetting(false);
    }
  }

  return (
    <footer className="mt-auto border-t border-ink/10 bg-ink text-canvas">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-serif text-2xl">Letwell</p>
          <p className="mt-3 max-w-xs text-sm text-canvas/70">
            Independent lettings for considered London homes, with clear bookings and calm
            workspaces for tenants and managers.
          </p>
        </div>
        <div>
          <p className="text-sm font-medium uppercase tracking-wider text-canvas/50">Explore</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:underline" to="/search">
                Search homes
              </Link>
            </li>
            <li>
              <Link className="hover:underline" to="/sign-in">
                Sign in
              </Link>
            </li>
            <li>
              <Link className="hover:underline" to="/forgot-password">
                Forgot password
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-medium uppercase tracking-wider text-canvas/50">Storage</p>
          <p className="mt-3 text-sm text-canvas/70">
            Static frontend demo: seeded file data persists in this browser via localStorage. No
            backend or database is required.
          </p>
          <button
            type="button"
            className="mt-4 text-left text-sm text-canvas/90 underline decoration-canvas/40 underline-offset-4 hover:decoration-canvas disabled:opacity-60"
            onClick={() => void resetDemoData()}
            disabled={resetting}
          >
            {resetting ? "Resetting..." : "Reset demo data"}
          </button>
          {resetMessage ? <p className="mt-2 text-xs text-canvas/60">{resetMessage}</p> : null}
        </div>
      </div>
    </footer>
  );
}
