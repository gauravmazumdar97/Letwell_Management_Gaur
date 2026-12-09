import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/auth/auth-context";

type MaintenanceRequest = {
  id: string;
  title: string;
  description: string;
  category: string;
  urgency: string;
  status: string;
  rentalId: string;
  property: { title: string };
  worker: { id: string; name: string } | null;
  history: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    note: string | null;
    createdAt: string;
    actor: { name: string } | null;
  }>;
};

type RentalOption = { id: string; property: { title: string }; status: string };
type WorkerOption = { id: string; name: string; trade: string | null };

export function MaintenancePage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["maintenance"],
    queryFn: () => api<{ items: MaintenanceRequest[] }>("/api/maintenance"),
  });

  const rentalsQuery = useQuery({
    queryKey: ["tenant-rentals-for-maintenance"],
    queryFn: () => api<{ items: RentalOption[] }>("/api/rentals"),
    enabled: Boolean(user?.roles.includes("TENANT")),
  });

  const workersQuery = useQuery({
    queryKey: ["workers"],
    queryFn: () => api<{ items: WorkerOption[] }>("/api/workers"),
    enabled: Boolean(user?.roles.includes("ADMIN")),
  });

  const createMutation = useMutation({
    mutationFn: (body: Record<string, string>) =>
      api<{ request: MaintenanceRequest }>("/api/maintenance", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: async (result) => {
      setError(null);
      setSelectedId(result.request.id);
      await queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not create request"),
  });

  const assignMutation = useMutation({
    mutationFn: (input: { id: string; workerId: string }) =>
      api(`/api/maintenance/${input.id}/assign`, {
        method: "POST",
        body: JSON.stringify({ workerId: input.workerId }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Assign failed"),
  });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: "IN_PROGRESS" | "RESOLVED" }) =>
      api(`/api/maintenance/${input.id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: input.status }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["maintenance"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Status update failed"),
  });

  const selected =
    listQuery.data?.items.find((item) => item.id === selectedId) ?? listQuery.data?.items[0] ?? null;

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createMutation.mutate({
      rentalId: String(form.get("rentalId") ?? ""),
      title: String(form.get("title") ?? ""),
      description: String(form.get("description") ?? ""),
      category: String(form.get("category") ?? "OTHER"),
      urgency: String(form.get("urgency") ?? "MEDIUM"),
    });
  }

  if (user?.authSource === "file") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-3xl">Maintenance</h1>
        <p className="mt-3 text-sm text-ink/70" role="alert">
          Demo file accounts cannot raise repairs. Use a MySQL-backed tenant after booking approval.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-canvas">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Maintenance · {user?.name}</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-2">
        <section>
          <h1 className="font-serif text-3xl">Repair requests</h1>
          {error ? (
            <p className="mt-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <ul className="mt-6 space-y-3">
            {(listQuery.data?.items ?? []).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="w-full rounded-2xl border border-ink/10 bg-white p-4 text-left shadow-sm"
                  onClick={() => setSelectedId(item.id)}
                >
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-ink/60">
                    {item.property.title} · {item.status}
                  </p>
                </button>
              </li>
            ))}
          </ul>

          {user?.roles.includes("TENANT") ? (
            <form onSubmit={onCreate} className="mt-8 space-y-3 rounded-2xl border border-ink/10 bg-white p-5">
              <h2 className="font-serif text-xl">Raise a request</h2>
              <div>
                <Label htmlFor="rentalId">Rental</Label>
                <select
                  id="rentalId"
                  name="rentalId"
                  required
                  className="mt-2 flex h-11 w-full rounded-md border border-ink/15 bg-white px-3 text-sm"
                >
                  {(rentalsQuery.data?.items ?? [])
                    .filter((rental) => rental.status === "ACTIVE")
                    .map((rental) => (
                      <option key={rental.id} value={rental.id}>
                        {rental.property.title}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <Label htmlFor="title">Title</Label>
                <Input id="title" name="title" className="mt-2" required minLength={3} />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <textarea
                  id="description"
                  name="description"
                  required
                  minLength={10}
                  className="mt-2 min-h-24 w-full rounded-md border border-ink/15 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    name="category"
                    className="mt-2 flex h-11 w-full rounded-md border border-ink/15 px-3 text-sm"
                    defaultValue="PLUMBING"
                  >
                    {["PLUMBING", "ELECTRICAL", "HEATING", "APPLIANCE", "STRUCTURAL", "OTHER"].map(
                      (value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div>
                  <Label htmlFor="urgency">Urgency</Label>
                  <select
                    id="urgency"
                    name="urgency"
                    className="mt-2 flex h-11 w-full rounded-md border border-ink/15 px-3 text-sm"
                    defaultValue="MEDIUM"
                  >
                    {["LOW", "MEDIUM", "HIGH", "EMERGENCY"].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <Button type="submit" disabled={createMutation.isPending}>
                Submit request
              </Button>
            </form>
          ) : null}
        </section>

        <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
          {selected ? (
            <>
              <h2 className="font-serif text-2xl">{selected.title}</h2>
              <p className="mt-2 text-sm text-ink/65">{selected.description}</p>
              <p className="mt-3 text-sm">
                Status <strong>{selected.status}</strong>
                {selected.worker ? ` · Worker ${selected.worker.name}` : ""}
              </p>

              {user?.roles.includes("ADMIN") ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {selected.status === "SUBMITTED" ? (
                    <select
                      className="h-10 rounded-md border border-ink/15 px-2 text-sm"
                      defaultValue=""
                      onChange={(event) => {
                        if (!event.target.value) return;
                        assignMutation.mutate({ id: selected.id, workerId: event.target.value });
                      }}
                    >
                      <option value="">Assign worker...</option>
                      {(workersQuery.data?.items ?? []).map((worker) => (
                        <option key={worker.id} value={worker.id}>
                          {worker.name}
                          {worker.trade ? ` (${worker.trade})` : ""}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {selected.status === "ASSIGNED" ? (
                    <Button
                      size="sm"
                      onClick={() =>
                        statusMutation.mutate({ id: selected.id, status: "IN_PROGRESS" })
                      }
                    >
                      Mark in progress
                    </Button>
                  ) : null}
                  {selected.status === "IN_PROGRESS" ? (
                    <Button
                      size="sm"
                      onClick={() => statusMutation.mutate({ id: selected.id, status: "RESOLVED" })}
                    >
                      Mark resolved
                    </Button>
                  ) : null}
                </div>
              ) : null}

              <h3 className="mt-8 font-medium">History</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink/70">
                {selected.history.map((row) => (
                  <li key={row.id}>
                    {row.createdAt.slice(0, 19).replace("T", " ")} · {row.fromStatus ?? "—"} →{" "}
                    {row.toStatus}
                    {row.actor ? ` · ${row.actor.name}` : ""}
                    {row.note ? ` · ${row.note}` : ""}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-ink/60">No maintenance requests yet.</p>
          )}
        </section>
      </div>
    </main>
  );
}
