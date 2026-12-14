import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";
import { api, ApiError, type AuthUser, type Role } from "@/lib/api";
import type { BookingRecord } from "@/lib/bookings";
import { formatGbpFromPence, pricingUnitLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useState } from "react";

type DashboardPayload = {
  nextActions?: string[];
  tenant?: {
    bookingCount: number;
    rentalCount: number;
    nextInvoice?: {
      id: string;
      status: string;
      dueDate: string;
      amountPence: number;
      outstandingPence: number;
      propertyTitle: string;
    } | null;
  };
  manager?: { propertyCount: number; pendingBookings: number };
  admin?: { pendingManagers: number; pendingProperties: number };
};

function useDashboard() {
  return useQuery({
    queryKey: ["me-dashboard"],
    queryFn: () => api<DashboardPayload>("/api/me/dashboard"),
  });
}

function workspacePath(role: Role): string {
  if (role === "ADMIN") return "/app/admin";
  if (role === "MANAGER") return "/app/manager";
  return "/app/tenant";
}

function RoleSwitcher({
  user,
  activeRole,
  onSelect,
  tone = "dark",
}: {
  user: AuthUser;
  activeRole: Role | null;
  onSelect: (role: Role) => void;
  tone?: "dark" | "light" | "warm";
}) {
  if (user.roles.length < 2) return null;

  const styles =
    tone === "light"
      ? {
          active: "bg-ink text-white",
          idle: "bg-ink/5 text-ink hover:bg-ink/10",
        }
      : tone === "warm"
        ? {
            active: "bg-[#2f2418] text-[#efe8dc]",
            idle: "bg-[#5c4632]/15 text-[#5c4632] hover:bg-[#5c4632]/25",
          }
        : {
            active: "bg-white text-ink",
            idle: "bg-white/10 text-white/80 hover:bg-white/20",
          };

  return (
    <div className="flex flex-wrap gap-2">
      {user.roles.map((granted) => (
        <button
          key={granted}
          type="button"
          onClick={() => onSelect(granted)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
            activeRole === granted ? styles.active : styles.idle
          }`}
        >
          {granted}
        </button>
      ))}
    </div>
  );
}

type AdminOverview = {
  users: number;
  approvedProperties: number;
  pendingManagers: number;
  activeManagers: number;
  platformFeesPence: number;
};

function AdminDashboard({
  user,
  activeRole,
  onSelectRole,
  onLogout,
}: {
  user: AuthUser;
  activeRole: Role | null;
  onSelectRole: (role: Role) => void;
  onLogout: () => void;
}) {
  const dashboard = useDashboard();
  const overview = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => api<AdminOverview>("/api/admin/overview"),
  });
  const pendingManagers = dashboard.data?.admin?.pendingManagers ?? overview.data?.pendingManagers ?? 0;
  const pendingProperties = dashboard.data?.admin?.pendingProperties ?? 0;
  const alerts = [
    ...(pendingManagers > 0
      ? [
          {
            title: "Manager applications waiting",
            body: `${pendingManagers} application${pendingManagers === 1 ? "" : "s"} need a decision`,
            tone: "watch" as const,
          },
        ]
      : []),
    ...(pendingProperties > 0
      ? [
          {
            title: "Listings waiting for approval",
            body: `${pendingProperties} listing${pendingProperties === 1 ? "" : "s"} in the moderation queue`,
            tone: "urgent" as const,
          },
        ]
      : []),
    {
      title: "Platform users",
      body: `${overview.data?.users ?? "—"} accounts in MySQL`,
      tone: "info" as const,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f3f6f5]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Admin workspace · {user.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <RoleSwitcher user={user} activeRole={activeRole} onSelect={onSelectRole} tone="light" />
            <Button type="button" size="sm" variant="outline" onClick={onLogout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-[1.75rem] bg-white px-6 py-7 shadow-sm ring-1 ring-ink/5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-teal-800">Platform overview</p>
              <h1 className="mt-2 font-serif text-4xl text-ink">Admin dashboard</h1>
              <p className="mt-2 max-w-xl text-sm text-ink/60">
                Approve people, moderate listings, and keep platform income tidy.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/app/admin/moderation">
                <Button>Open moderation</Button>
              </Link>
              <Link to="/app/admin/maintenance">
                <Button variant="outline">Maintenance queue</Button>
              </Link>
              <Link to="/app/admin/earnings">
                <Button variant="outline">Earnings</Button>
              </Link>
              <Link to="/search">
                <Button variant="outline">Open public search</Button>
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Pending manager apps",
                value: String(pendingManagers),
                hint: "Live from API",
              },
              {
                label: "Listings to check",
                value: String(pendingProperties),
                hint: "Pending approval",
              },
              {
                label: "Active managers",
                value: String(overview.data?.activeManagers ?? "—"),
                hint: "Role grants in MySQL",
              },
              {
                label: "Platform fees",
                value: overview.data
                  ? formatGbpFromPence(overview.data.platformFeesPence)
                  : "—",
                hint: "From settled earnings",
              },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-[#eef5f3] px-5 py-4">
                <p className="text-xs uppercase tracking-wide text-ink/45">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold text-ink">{stat.value}</p>
                <p className="mt-1 text-sm text-ink/55">{stat.hint}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.85fr]">
          <section className="rounded-[1.75rem] bg-white p-6 shadow-sm ring-1 ring-ink/5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-ink">Approval queue</h2>
              <span className="rounded-full bg-teal-800/10 px-3 py-1 text-xs font-medium text-teal-900">
                {pendingManagers + pendingProperties} open
              </span>
            </div>
            <p className="mt-3 text-sm text-ink/60">
              {pendingManagers} manager application{pendingManagers === 1 ? "" : "s"} ·{" "}
              {pendingProperties} listing{pendingProperties === 1 ? "" : "s"} waiting.
            </p>
            <div className="mt-6">
              <Link to="/app/admin/moderation">
                <Button type="button" size="sm">
                  Open moderation to approve
                </Button>
              </Link>
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-[1.75rem] bg-white p-6 shadow-sm ring-1 ring-ink/5">
              <h2 className="font-serif text-2xl text-ink">Platform fees</h2>
              <p className="mt-2 text-sm text-ink/60">
                Settled fee total from MySQL earnings (updates after Stripe payment confirmation)
              </p>
              <p className="mt-5 font-serif text-5xl text-teal-900">
                {overview.data ? formatGbpFromPence(overview.data.platformFeesPence) : "—"}
              </p>
              <Link to="/app/admin/earnings" className="mt-6 inline-block text-sm text-teal-900 hover:underline">
                Open earnings detail
              </Link>
            </section>

            <section className="rounded-[1.75rem] bg-white p-6 shadow-sm ring-1 ring-ink/5">
              <h2 className="font-serif text-2xl text-ink">Alerts</h2>
              <ul className="mt-5 space-y-3">
                {alerts.map((alert) => (
                  <li key={alert.title} className="rounded-2xl border border-ink/8 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{alert.title}</p>
                        <p className="mt-1 text-sm text-ink/55">{alert.body}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          alert.tone === "urgent"
                            ? "bg-red-50 text-red-700"
                            : alert.tone === "watch"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-teal-50 text-teal-900"
                        }`}
                      >
                        {alert.tone}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

function ManagerDashboard({
  user,
  activeRole,
  onSelectRole,
  onLogout,
}: {
  user: AuthUser;
  activeRole: Role | null;
  onSelectRole: (role: Role) => void;
  onLogout: () => void;
}) {
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const dashboard = useDashboard();
  const pendingBookings = dashboard.data?.manager?.pendingBookings ?? 0;
  const propertyCount = dashboard.data?.manager?.propertyCount ?? 0;
  const bookingsQuery = useQuery({
    queryKey: ["manager-bookings"],
    queryFn: () => api<{ items: BookingRecord[] }>("/api/bookings?scope=manager"),
  });
  const pendingItems = (bookingsQuery.data?.items ?? []).filter((item) => item.status === "PENDING");
  const propertiesQuery = useQuery({
    queryKey: ["manager-properties"],
    queryFn: () =>
      api<{
        items: Array<{
          id: string;
          title: string;
          status: string;
          pricingUnit: string;
          pricePence: number;
          images: Array<{ url: string; alt: string | null }>;
        }>;
      }>("/api/manager/properties"),
  });
  const earningsQuery = useQuery({
    queryKey: ["earnings", "MANAGER"],
    queryFn: () =>
      api<{ totals: { grossPence: number; feePence: number; netPence: number } }>("/api/earnings"),
  });
  const decideMutation = useMutation({
    mutationFn: async (input: { id: string; action: "approve" | "reject" }) =>
      api(`/api/bookings/${input.id}/${input.action}`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: async () => {
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["manager-bookings"] }),
        queryClient.invalidateQueries({ queryKey: ["me-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["earnings"] }),
      ]);
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : "Action failed");
    },
  });
  const portfolio = propertiesQuery.data?.items ?? [];
  const earningsTotals = earningsQuery.data?.totals;

  return (
    <div className="min-h-screen bg-[#efe8dc]">
      <div className="border-b border-[#d7cbb8] bg-[#e7dccb]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-8 sm:px-6">
          <div>
            <p className="text-sm text-[#6d5b45]">Portfolio desk</p>
            <h1 className="mt-1 font-serif text-4xl text-ink sm:text-5xl">
              Hello, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-2 max-w-md text-sm text-ink/65">
              {propertyCount} listing{propertyCount === 1 ? "" : "s"} · {pendingBookings} pending
              booking{pendingBookings === 1 ? "" : "s"} (live API counts).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <RoleSwitcher user={user} activeRole={activeRole} onSelect={onSelectRole} tone="warm" />
            <Link to="/app/manager/properties">
              <Button size="sm">Manage listings</Button>
            </Link>
            <Link to="/app/manager/bookings">
              <Button size="sm" variant="outline">
                Booking queue{pendingBookings > 0 ? ` (${pendingBookings})` : ""}
              </Button>
            </Link>
            <Link to="/app/manager/earnings">
              <Button size="sm" variant="outline">
                Earnings
              </Button>
            </Link>
            <Link to="/app/manager/maintenance">
              <Button size="sm" variant="outline">
                Maintenance
              </Button>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="border-[#5c4632]/40"
              onClick={onLogout}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-ink">Your portfolio</h2>
            <div className="flex flex-wrap gap-3 text-sm font-medium text-[#5c4632]">
              <Link to="/app/manager/properties" className="hover:underline">
                Create or submit
              </Link>
              <Link to="/search" className="hover:underline">
                See public cards
              </Link>
            </div>
          </div>
          <div className="mt-5 flex gap-4 overflow-x-auto pb-2">
            {portfolio.map((home) => (
              <article
                key={home.id}
                className="w-64 shrink-0 overflow-hidden rounded-[1.25rem] bg-[#2f2418] text-[#efe8dc] shadow-md"
              >
                <div className="aspect-[5/4] overflow-hidden">
                  <img
                    src={home.images[0]?.url ?? "/images/properties/clerkenwell-living.jpg"}
                    alt={home.images[0]?.alt ?? home.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-[#d7cbb8]">{home.status}</p>
                  <h3 className="mt-2 text-base font-medium">{home.title}</h3>
                  <p className="mt-1 text-sm text-[#d7cbb8]">
                    {formatGbpFromPence(home.pricePence)} {pricingUnitLabel(home.pricingUnit)}
                  </p>
                </div>
              </article>
            ))}
          </div>
          {propertiesQuery.isLoading ? (
            <p className="mt-4 text-sm text-ink/60">Loading portfolio...</p>
          ) : null}
          {!propertiesQuery.isLoading && portfolio.length === 0 ? (
            <p className="mt-4 text-sm text-ink/60">No listings yet for this manager account.</p>
          ) : null}
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[1.5rem] border border-[#d7cbb8] bg-[#f7f1e8] p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-ink">Booking inbox</h2>
              <Link to="/app/manager/bookings" className="text-sm font-medium text-[#5c4632] hover:underline">
                Full queue
              </Link>
            </div>
            {actionError ? (
              <p className="mt-3 text-sm text-red-700" role="alert">
                {actionError}
              </p>
            ) : null}
            {bookingsQuery.isLoading ? (
              <p className="mt-5 text-sm text-ink/60">Loading requests...</p>
            ) : null}
            <ul className="mt-5 divide-y divide-[#d7cbb8]">
              {pendingItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div>
                    <p className="font-medium text-ink">{item.tenant.name}</p>
                    <p className="text-sm text-ink/60">
                      {item.property.title} · {item.startDate} to {item.endDate}
                    </p>
                    <p className="mt-1 text-xs text-ink/45">
                      Quote {formatGbpFromPence(item.quotedPricePence)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={decideMutation.isPending}
                      onClick={() => decideMutation.mutate({ id: item.id, action: "approve" })}
                    >
                      Approve
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={decideMutation.isPending}
                      onClick={() => decideMutation.mutate({ id: item.id, action: "reject" })}
                    >
                      Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            {!bookingsQuery.isLoading && pendingItems.length === 0 ? (
              <p className="mt-5 text-sm text-ink/60">No pending booking requests.</p>
            ) : null}
          </div>

          <div className="rounded-[1.5rem] bg-[#2f2418] p-6 text-[#efe8dc]">
            <p className="text-xs uppercase tracking-[0.2em] text-[#d7cbb8]">Earnings</p>
            <p className="mt-3 font-serif text-5xl">
              {earningsTotals ? formatGbpFromPence(earningsTotals.netPence) : "£0.00"}
            </p>
            <p className="mt-2 text-sm text-[#d7cbb8]">Net from settled payments</p>
            <div className="mt-8 space-y-3 text-sm">
              <div className="flex justify-between text-[#d7cbb8]">
                <span>Gross</span>
                <span>{earningsTotals ? formatGbpFromPence(earningsTotals.grossPence) : "£0.00"}</span>
              </div>
              <div className="flex justify-between text-[#d7cbb8]">
                <span>Platform fee</span>
                <span>{earningsTotals ? formatGbpFromPence(earningsTotals.feePence) : "£0.00"}</span>
              </div>
              <Link to="/app/manager/earnings" className="inline-block pt-2 text-[#c4a574] hover:underline">
                Open earnings detail
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function TenantDashboard({
  user,
  activeRole,
  onSelectRole,
  onLogout,
}: {
  user: AuthUser;
  activeRole: Role | null;
  onSelectRole: (role: Role) => void;
  onLogout: () => void;
}) {
  const dashboard = useDashboard();
  const bookingCount = dashboard.data?.tenant?.bookingCount ?? 0;
  const rentalCount = dashboard.data?.tenant?.rentalCount ?? 0;
  const nextInvoice = dashboard.data?.tenant?.nextInvoice ?? null;
  const nextAction =
    dashboard.data?.nextActions?.[0] ??
    "Browse homes and request a booking";
  const timeline = [
    {
      title: "Bookings on file",
      detail: `${bookingCount} booking request${bookingCount === 1 ? "" : "s"} stored`,
      when: "Live",
    },
    {
      title: "Active rentals",
      detail: `${rentalCount} active rental${rentalCount === 1 ? "" : "s"}`,
      when: "Live",
    },
    {
      title: "Next invoice",
      detail: nextInvoice
        ? `${nextInvoice.propertyTitle} · ${formatGbpFromPence(nextInvoice.outstandingPence)} due ${nextInvoice.dueDate}`
        : "No outstanding invoices",
      when: nextInvoice?.status ?? "Live",
    },
    {
      title: "Next step",
      detail: nextAction,
      when: "Live",
    },
  ];

  return (
    <div className="min-h-screen bg-canvas">
      <section className="relative isolate overflow-hidden">
        <img
          src="/images/properties/clerkenwell-living.jpg"
          alt="Current shortlisted home"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,32,29,0.55)_0%,rgba(20,32,29,0.82)_100%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-10 px-4 pb-14 pt-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/" className="font-serif text-2xl text-white">
              Letwell
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <RoleSwitcher user={user} activeRole={activeRole} onSelect={onSelectRole} tone="dark" />
              <Button
                type="button"
                size="sm"
                className="bg-white text-ink hover:bg-canvas"
                onClick={onLogout}
              >
                Sign out
              </Button>
            </div>
          </div>

          <div className="max-w-xl">
            <p className="text-sm uppercase tracking-[0.22em] text-white/70">Your place</p>
            <h1 className="mt-3 font-serif text-4xl leading-tight text-white sm:text-5xl">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-4 text-base text-white/75">
              {nextAction} You currently have {bookingCount} booking
              {bookingCount === 1 ? "" : "s"} and {rentalCount} active rental
              {rentalCount === 1 ? "" : "s"}.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/search">
                <Button className="bg-teal-700 text-white hover:bg-teal-800">Browse homes</Button>
              </Link>
              <Link to="/app/tenant/bookings">
                <Button
                  variant="outline"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  My bookings
                </Button>
              </Link>
              <Link to="/app/tenant/invoices">
                <Button
                  variant="outline"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  Invoices and payments
                </Button>
              </Link>
              <Link to="/app/tenant/maintenance">
                <Button
                  variant="outline"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  Maintenance
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="rounded-[2rem] bg-teal-900 p-6 text-white shadow-sm">
          <p className="text-xs uppercase tracking-[0.2em] text-white/60">Next invoice</p>
          <p className="mt-4 font-serif text-5xl">
            {nextInvoice ? formatGbpFromPence(nextInvoice.outstandingPence) : "£0.00"}
          </p>
          <p className="mt-2 text-sm text-white/70">
            {nextInvoice
              ? `${nextInvoice.propertyTitle} · due ${nextInvoice.dueDate} · ${nextInvoice.status}`
              : `${rentalCount} active rental${rentalCount === 1 ? "" : "s"} · nothing outstanding`}
          </p>
          <div className="mt-8 space-y-3">
            {nextInvoice ? (
              <Link
                to={`/app/tenant/invoices/${nextInvoice.id}`}
                className="inline-flex rounded-md bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-canvas"
              >
                Pay invoice
              </Link>
            ) : (
              <Link
                to="/app/tenant/invoices"
                className="inline-flex rounded-md bg-white/15 px-3 py-2 text-sm font-medium text-white hover:bg-white/25"
              >
                View invoices
              </Link>
            )}
            <div className="rounded-[1.5rem] bg-white/10 p-4">
              <p className="text-sm font-medium">Maintenance</p>
              <p className="mt-1 text-sm text-white/70">
                Raise a request against an active rental when something breaks.
              </p>
              <Link
                to="/app/tenant/maintenance"
                className="mt-4 inline-block text-sm text-teal-100 underline-offset-2 hover:underline"
              >
                Open maintenance
              </Link>
            </div>
          </div>
        </aside>

        <section>
          <h2 className="font-serif text-3xl text-ink">Your recent activity</h2>
          <ol className="mt-6 space-y-0">
            {timeline.map((item, index) => (
              <li key={item.title} className="relative grid grid-cols-[1rem_1fr] gap-4 pb-8">
                <div className="relative flex justify-center">
                  <span className="mt-1 h-3 w-3 rounded-full bg-teal-700" />
                  {index < timeline.length - 1 ? (
                    <span className="absolute top-4 bottom-0 w-px bg-ink/15" />
                  ) : null}
                </div>
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-medium text-ink">{item.title}</h3>
                    <p className="text-xs text-ink/45">{item.when}</p>
                  </div>
                  <p className="mt-1 text-sm text-ink/65">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <Link
              to="/search?location=Notting+Hill"
              className="group overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src="/images/properties/notting-hill-living.jpg"
                  alt="Notting Hill flat"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4">
                <p className="text-sm font-medium text-ink">Keep exploring Notting Hill</p>
                <p className="mt-1 text-xs text-ink/55">Open search with that neighbourhood</p>
              </div>
            </Link>
            <Link
              to="/search?location=Camden"
              className="group overflow-hidden rounded-[1.5rem] border border-ink/10 bg-white"
            >
              <div className="aspect-[16/10] overflow-hidden">
                <img
                  src="/images/properties/camden-loft.jpg"
                  alt="Camden loft"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4">
                <p className="text-sm font-medium text-ink">Camden warehouse nights</p>
                <p className="mt-1 text-xs text-ink/55">Nightly stays near the lock</p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export function WorkspacePage({ role }: { role: Role }) {
  const { user, activeRole, selectRole, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return <main className="p-8 text-sm">Please sign in.</main>;
  }

  if (!user.roles.includes(role)) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <h1 className="text-2xl font-semibold">Workspace not granted</h1>
        <p className="mt-2 text-sm text-ink/65">
          Your account does not include the {role.toLowerCase()} role.
        </p>
        <Link to="/" className="mt-4 inline-block text-teal-800 hover:underline">
          Go home
        </Link>
      </main>
    );
  }

  function onSelectRole(next: Role) {
    selectRole(next);
    navigate(workspacePath(next));
  }

  if (role === "ADMIN") {
    return (
      <AdminDashboard
        user={user}
        activeRole={activeRole}
        onSelectRole={onSelectRole}
        onLogout={logout}
      />
    );
  }

  if (role === "MANAGER") {
    return (
      <ManagerDashboard
        user={user}
        activeRole={activeRole}
        onSelectRole={onSelectRole}
        onLogout={logout}
      />
    );
  }

  return (
    <TenantDashboard
      user={user}
      activeRole={activeRole}
      onSelectRole={onSelectRole}
      onLogout={logout}
    />
  );
}
