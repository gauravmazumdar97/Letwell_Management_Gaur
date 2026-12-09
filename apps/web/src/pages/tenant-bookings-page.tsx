import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatGbpFromPence, pricingUnitLabel } from "@/lib/utils";
import type { BookingRecord, RentalRecord } from "@/lib/bookings";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/auth-context";

export function TenantBookingsPage() {
  const { logout, user } = useAuth();
  const bookingsQuery = useQuery({
    queryKey: ["tenant-bookings"],
    queryFn: () => api<{ items: BookingRecord[] }>("/api/bookings?scope=tenant"),
  });
  const rentalsQuery = useQuery({
    queryKey: ["tenant-rentals"],
    queryFn: () => api<{ items: RentalRecord[] }>("/api/rentals"),
  });

  return (
    <main className="min-h-screen bg-[#f7f4ef]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Tenant bookings · {user?.name}</p>
          </div>
          <div className="flex gap-2">
            <Link to="/app/tenant">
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
          <h1 className="font-serif text-4xl text-ink">Your bookings</h1>
          <p className="mt-2 text-sm text-ink/65">
            Requests stay visible after refresh because they are stored in MySQL through the API.
          </p>
          {bookingsQuery.isLoading ? <p className="mt-6 text-sm text-ink/60">Loading bookings...</p> : null}
          {bookingsQuery.isError ? (
            <p className="mt-6 text-sm text-red-700" role="alert">
              Could not load bookings.
            </p>
          ) : null}
          <ul className="mt-6 space-y-4">
            {(bookingsQuery.data?.items ?? []).map((booking) => (
              <li key={booking.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink">{booking.property.title}</p>
                    <p className="mt-1 text-sm text-ink/60">
                      {booking.startDate} to {booking.endDate} · Quote{" "}
                      {formatGbpFromPence(booking.quotedPricePence)} ·{" "}
                      {pricingUnitLabel(booking.pricingUnit)} pricing
                    </p>
                  </div>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-xs font-medium text-ink/70">
                    {booking.status}
                  </span>
                </div>
                {booking.rental ? (
                  <div className="mt-4 rounded-xl bg-[#f3f6f5] p-4 text-sm">
                    <p className="font-medium text-ink">
                      Rental {booking.rental.id.slice(0, 8)} · {booking.rental.status}
                    </p>
                    <ul className="mt-2 space-y-1 text-ink/70">
                      {booking.rental.invoices.map((invoice) => (
                        <li key={invoice.id}>
                          Invoice {invoice.periodStart} to {invoice.periodEnd}:{" "}
                          {formatGbpFromPence(invoice.amountPence)} · {invoice.status}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {!bookingsQuery.isLoading && (bookingsQuery.data?.items.length ?? 0) === 0 ? (
            <p className="mt-6 text-sm text-ink/60">
              No bookings yet.{" "}
              <Link to="/search" className="text-teal-800 underline">
                Browse homes
              </Link>
            </p>
          ) : null}
        </section>

        <section>
          <h2 className="font-serif text-3xl text-ink">Active rentals</h2>
          <p className="mt-2 text-sm text-ink/65">
            Appear here after a manager approves a booking.
          </p>
          <ul className="mt-6 space-y-4">
            {(rentalsQuery.data?.items ?? []).map((rental) => (
              <li key={rental.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
                <p className="font-medium text-ink">{rental.property.title}</p>
                <p className="mt-1 text-sm text-ink/60">
                  {rental.startDate} to {rental.endDate} · Agreed{" "}
                  {formatGbpFromPence(rental.agreedPricePence)}
                </p>
                <ul className="mt-3 space-y-1 text-sm text-ink/70">
                  {rental.invoices.map((invoice) => (
                    <li key={invoice.id}>
                      Due {invoice.dueDate}: {formatGbpFromPence(invoice.amountPence)} ·{" "}
                      {invoice.status}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {!rentalsQuery.isLoading && (rentalsQuery.data?.items.length ?? 0) === 0 ? (
            <p className="mt-6 text-sm text-ink/60">No active rentals yet.</p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
