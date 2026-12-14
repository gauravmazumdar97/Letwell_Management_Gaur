import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/auth-context";
import { useState } from "react";

type ManagerApplication = {
  id: string;
  status: string;
  message: string;
  user: { id: string; name: string; email: string; status: string };
};

type ManagerProperty = {
  id: string;
  title: string;
  status: string;
  neighbourhood: string;
  city: string;
};

export function AdminModerationPage() {
  const { logout, user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const appsQuery = useQuery({
    queryKey: ["admin-manager-apps"],
    queryFn: () => api<{ items: ManagerApplication[] }>("/api/admin/manager-applications"),
  });
  const propertiesQuery = useQuery({
    queryKey: ["admin-properties"],
    queryFn: () => api<{ items: ManagerProperty[] }>("/api/manager/properties"),
  });

  const [reminderNote, setReminderNote] = useState<string | null>(null);

  const actionMutation = useMutation({
    mutationFn: async (input: { path: string }) => api(input.path, { method: "POST", body: "{}" }),
    onSuccess: async () => {
      setError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-manager-apps"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-properties"] }),
        queryClient.invalidateQueries({ queryKey: ["properties"] }),
        queryClient.invalidateQueries({ queryKey: ["me-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-overview"] }),
      ]);
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Action failed");
    },
  });

  const reminderMutation = useMutation({
    mutationFn: () =>
      api<{ created: number; skipped: number; scanned: number }>("/api/invoices/reminders/overdue", {
        method: "POST",
        body: "{}",
      }),
    onSuccess: (result) => {
      setError(null);
      setReminderNote(
        `Overdue reminders · scanned ${result.scanned}, created ${result.created}, skipped ${result.skipped}`,
      );
    },
    onError: (err) => {
      setReminderNote(null);
      setError(err instanceof ApiError ? err.message : "Reminder generation failed");
    },
  });

  return (
    <main className="min-h-screen bg-[#f3f6f5]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Admin moderation · {user?.name}</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/admin">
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

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        <section>
          <h1 className="font-serif text-4xl text-ink">Moderation</h1>
          <p className="mt-2 text-sm text-ink/65">
            Approve manager applications and listings. Suspension removes a home from public search
            and blocks new bookings.
          </p>
          {error ? (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          {reminderNote ? (
            <p className="mt-4 text-sm text-teal-900" role="status">
              {reminderNote}
            </p>
          ) : null}
          <div className="mt-6">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={reminderMutation.isPending}
              onClick={() => reminderMutation.mutate()}
            >
              Generate overdue invoice reminders
            </Button>
            <p className="mt-2 text-xs text-ink/50">
              Safe to run twice: eligible invoices get one reminder each.
            </p>
          </div>
        </section>

        <section>
          <h2 className="font-serif text-2xl text-ink">Manager applications</h2>
          <ul className="mt-4 space-y-3">
            {(appsQuery.data?.items ?? []).map((item) => (
              <li key={item.id} className="rounded-2xl border border-ink/10 bg-white p-4">
                <p className="font-medium">
                  {item.user.name} · {item.user.email}
                </p>
                <p className="mt-1 text-sm text-ink/60">{item.message}</p>
                <p className="mt-1 text-xs text-ink/45">Status: {item.status}</p>
                {item.status === "PENDING" ? (
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        actionMutation.mutate({
                          path: `/api/admin/manager-applications/${item.id}/approve`,
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        actionMutation.mutate({
                          path: `/api/admin/manager-applications/${item.id}/reject`,
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-serif text-2xl text-ink">Listings</h2>
          <ul className="mt-4 space-y-3">
            {(propertiesQuery.data?.items ?? []).map((property) => (
              <li key={property.id} className="rounded-2xl border border-ink/10 bg-white p-4">
                <p className="font-medium">{property.title}</p>
                <p className="mt-1 text-sm text-ink/60">
                  {property.neighbourhood}, {property.city} · {property.status}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {property.status === "PENDING_APPROVAL" ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          actionMutation.mutate({
                            path: `/api/admin/properties/${property.id}/approve`,
                          })
                        }
                      >
                        Approve listing
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          actionMutation.mutate({
                            path: `/api/admin/properties/${property.id}/reject`,
                          })
                        }
                      >
                        Reject listing
                      </Button>
                    </>
                  ) : null}
                  {property.status === "APPROVED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        actionMutation.mutate({
                          path: `/api/admin/properties/${property.id}/suspend`,
                        })
                      }
                    >
                      Suspend (hide from public)
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
