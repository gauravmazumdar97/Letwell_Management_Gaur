import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { formatGbpFromPence } from "@/lib/utils";
import type { BookingRecord } from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/auth-context";
import { useState } from "react";

export function ManagerBookingsPage() {
  const { logout, user } = useAuth();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ["manager-bookings"],
    queryFn: () => api<{ items: BookingRecord[] }>("/api/bookings?scope=manager"),
  });

  const decideMutation = useMutation({
    mutationFn: async (input: { id: string; action: "approve" | "reject" }) =>
      api<{ booking: BookingRecord; created?: boolean }>(`/api/bookings/${input.id}/${input.action}`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ["manager-bookings"] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : "Action failed");
    },
  });

  return (
    <main className="min-h-screen bg-[#f4efe8]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Manager booking queue · {user?.name}</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/manager">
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
        <h1 className="font-serif text-4xl text-ink">Booking requests</h1>
        <p className="mt-2 text-sm text-ink/65">
          Approve once to create the rental and invoice schedule. Approving again returns the same
          records.
        </p>
        {actionError ? (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {actionError}
          </p>
        ) : null}
        {bookingsQuery.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading queue...</p> : null}
        <ul className="mt-6 space-y-4">
          {(bookingsQuery.data?.items ?? []).map((booking) => (
            <li key={booking.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">{booking.property.title}</p>
                  <p className="mt-1 text-sm text-ink/60">
                    {booking.tenant.name} · {booking.startDate} to {booking.endDate}
                  </p>
                  <p className="mt-1 text-sm text-ink/60">
                    Quote {formatGbpFromPence(booking.quotedPricePence)}
                  </p>
                </div>
                <span className="rounded-full bg-ink/5 px-3 py-1 text-xs font-medium text-ink/70">
                  {booking.status}
                </span>
              </div>
              {booking.status === "PENDING" ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={decideMutation.isPending}
                    onClick={() => decideMutation.mutate({ id: booking.id, action: "approve" })}
                  >
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={decideMutation.isPending}
                    onClick={() => decideMutation.mutate({ id: booking.id, action: "reject" })}
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
              {booking.rental ? (
                <p className="mt-3 text-sm text-teal-900">
                  Rental created with {booking.rental.invoices.length}{" "}
                  {booking.rental.invoices.length === 1 ? "invoice" : "invoices"}.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        {!bookingsQuery.isLoading && (bookingsQuery.data?.items.length ?? 0) === 0 ? (
          <p className="mt-6 text-sm text-ink/60">No booking requests for your listings yet.</p>
        ) : null}
      </div>
    </main>
  );
}
