import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatGbpFromPence } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/auth-context";

type EarningsResponse = {
  totals: { grossPence: number; feePence: number; netPence: number };
  items: Array<{
    id: string;
    grossPence: number;
    feePence: number;
    netPence: number;
    propertyTitle: string;
    createdAt: string;
  }>;
};

export function EarningsPage({ role }: { role: "MANAGER" | "ADMIN" }) {
  const { logout, user } = useAuth();
  const query = useQuery({
    queryKey: ["earnings", role],
    queryFn: () => api<EarningsResponse>("/api/earnings"),
  });

  const workspace = role === "ADMIN" ? "/app/admin" : "/app/manager";

  return (
    <main className="min-h-screen bg-[#f3f6f5]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">
              {role === "ADMIN" ? "Platform" : "Manager"} earnings · {user?.name}
            </p>
          </div>
          <div className="flex gap-2">
            <Link to={workspace}>
              <Button variant="outline" size="sm">
                Workspace
              </Button>
            </Link>
            <Button type="button" size="sm" variant="outline" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="font-serif text-4xl text-ink">Earnings</h1>
        <p className="mt-2 text-sm text-ink/65">
          Gross receipts, platform fees and net manager earnings from settled Stripe payments.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { label: "Gross", value: query.data?.totals.grossPence ?? 0 },
            { label: "Platform fees", value: query.data?.totals.feePence ?? 0 },
            { label: "Net to managers", value: query.data?.totals.netPence ?? 0 },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-ink/5">
              <p className="text-xs uppercase tracking-wide text-ink/45">{card.label}</p>
              <p className="mt-2 text-3xl font-semibold">{formatGbpFromPence(card.value)}</p>
            </div>
          ))}
        </div>

        <ul className="mt-8 space-y-3">
          {(query.data?.items ?? []).map((item) => (
            <li key={item.id} className="rounded-2xl border border-ink/10 bg-white p-4">
              <p className="font-medium">{item.propertyTitle}</p>
              <p className="mt-1 text-sm text-ink/60">
                Gross {formatGbpFromPence(item.grossPence)} · Fee{" "}
                {formatGbpFromPence(item.feePence)} · Net {formatGbpFromPence(item.netPence)}
              </p>
              <p className="mt-1 text-xs text-ink/45">{item.createdAt.slice(0, 10)}</p>
            </li>
          ))}
        </ul>
        {!query.isLoading && (query.data?.items.length ?? 0) === 0 ? (
          <p className="mt-6 text-sm text-ink/60">No settled payments yet.</p>
        ) : null}
      </div>
    </main>
  );
}
