import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { formatGbpFromPence } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/auth-context";

type InvoiceDetail = {
  id: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountPence: number;
  amountPaidPence: number;
  outstandingPence: number;
  currency: string;
  rental: {
    id: string;
    property: { id: string; title: string };
  };
  payments: Array<{
    id: string;
    amountPence: number;
    status: string;
    paidAt: string | null;
  }>;
};

export function TenantInvoicesPage() {
  const { logout, user } = useAuth();
  const { invoiceId } = useParams();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["tenant-invoices"],
    queryFn: () => api<{ items: InvoiceDetail[] }>("/api/invoices"),
  });

  const detailQuery = useQuery({
    queryKey: ["tenant-invoice", invoiceId],
    queryFn: () => api<{ invoice: InvoiceDetail }>(`/api/invoices/${invoiceId}`),
    enabled: Boolean(invoiceId),
  });

  const sessionId = params.get("session_id");
  const checkoutState = params.get("checkout");

  const statusQuery = useQuery({
    queryKey: ["checkout-status", sessionId],
    queryFn: () =>
      api<{ status: "pending" | "paid" | "cancelled" }>(
        `/api/payments/checkout-status?session_id=${encodeURIComponent(sessionId!)}`,
      ),
    enabled: Boolean(invoiceId && sessionId && checkoutState === "success"),
    refetchInterval: (query) => (query.state.data?.status === "pending" ? 2000 : false),
  });

  useEffect(() => {
    if (checkoutState === "cancel" && sessionId) {
      void api("/api/payments/checkout-cancel", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
      })
        .then(() => setMessage("Checkout cancelled. You can retry payment when ready."))
        .catch(() => setMessage("Checkout cancelled."));
    }
  }, [checkoutState, sessionId]);

  useEffect(() => {
    if (statusQuery.data?.status === "paid") {
      setMessage("Payment confirmed.");
      void queryClient.invalidateQueries({ queryKey: ["tenant-invoice", invoiceId] });
      void queryClient.invalidateQueries({ queryKey: ["tenant-invoices"] });
    }
  }, [statusQuery.data?.status, invoiceId, queryClient]);

  const checkoutMutation = useMutation({
    mutationFn: (input: { id: string; mode: "full" | "instalment"; instalmentPence?: number }) =>
      api<{ checkoutUrl: string }>(`/api/invoices/${input.id}/checkout`, {
        method: "POST",
        body: JSON.stringify({
          mode: input.mode,
          instalmentPence: input.instalmentPence,
        }),
      }),
    onSuccess: (result) => {
      window.location.href = result.checkoutUrl;
    },
    onError: (error) => {
      setMessage(error instanceof ApiError ? error.message : "Could not start Checkout");
    },
  });

  const selected = detailQuery.data?.invoice;
  const confirming = checkoutState === "success" && statusQuery.data?.status === "pending";

  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () =>
      api<{ items: Array<{ id: string; title: string; body: string; invoiceId: string | null }> }>(
        "/api/notifications",
      ),
  });

  const overdueReminders = useMemo(
    () => (notificationsQuery.data?.items ?? []).filter((item) => item.title.includes("Overdue")),
    [notificationsQuery.data],
  );

  if (user?.authSource === "file") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-3xl">Invoices</h1>
        <p className="mt-3 text-sm text-ink/70" role="alert">
          Demo file accounts can register and sign in while MySQL is offline, but invoices and Stripe
          payments need a MySQL-backed tenant account.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f4ef]">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <div>
            <Link to="/" className="font-serif text-2xl text-ink">
              Letwell
            </Link>
            <p className="mt-1 text-sm text-ink/55">Invoices and payments · {user?.name}</p>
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

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section>
          <h1 className="font-serif text-3xl text-ink">Your invoices</h1>
          {message ? (
            <p className="mt-3 text-sm text-teal-900" role="status">
              {message}
            </p>
          ) : null}
          {confirming ? (
            <p className="mt-3 text-sm text-ink/70" role="status">
              Payment being confirmed...
            </p>
          ) : null}
          <ul className="mt-6 space-y-3">
            {(listQuery.data?.items ?? []).map((invoice) => (
              <li key={invoice.id}>
                <Link
                  to={`/app/tenant/invoices/${invoice.id}`}
                  className="block rounded-2xl border border-ink/10 bg-white p-4 shadow-sm"
                >
                  <p className="font-medium">{invoice.rental.property.title}</p>
                  <p className="mt-1 text-sm text-ink/60">
                    Due {invoice.dueDate} · {formatGbpFromPence(invoice.outstandingPence)} outstanding
                  </p>
                  <p className="mt-1 text-xs text-ink/45">{invoice.status}</p>
                </Link>
              </li>
            ))}
          </ul>
          {!listQuery.isLoading && (listQuery.data?.items.length ?? 0) === 0 ? (
            <p className="mt-6 text-sm text-ink/60">No invoices yet. Approve a booking first.</p>
          ) : null}

          <div className="mt-8 rounded-2xl border border-ink/10 bg-white p-4">
            <h2 className="font-serif text-xl">Reminders</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink/70">
              {overdueReminders.map((item) => (
                <li key={item.id}>
                  <strong>{item.title}</strong>: {item.body}
                </li>
              ))}
            </ul>
            {overdueReminders.length === 0 ? (
              <p className="mt-2 text-sm text-ink/55">No overdue reminders yet.</p>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
          {selected ? (
            <>
              <h2 className="font-serif text-2xl">{selected.rental.property.title}</h2>
              <p className="mt-2 text-sm text-ink/65">
                {selected.periodStart} to {selected.periodEnd}
              </p>
              <p className="mt-4 text-3xl font-semibold">
                {formatGbpFromPence(selected.outstandingPence)}
              </p>
              <p className="mt-1 text-sm text-ink/60">
                Outstanding of {formatGbpFromPence(selected.amountPence)} · {selected.status}
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={selected.outstandingPence <= 0 || checkoutMutation.isPending}
                  onClick={() => checkoutMutation.mutate({ id: selected.id, mode: "full" })}
                >
                  Pay full balance
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    selected.outstandingPence <= 100 || checkoutMutation.isPending
                  }
                  onClick={() =>
                    checkoutMutation.mutate({
                      id: selected.id,
                      mode: "instalment",
                      instalmentPence: Math.min(
                        selected.outstandingPence,
                        Math.max(100, Math.round(selected.outstandingPence / 2)),
                      ),
                    })
                  }
                >
                  Pay half (instalment)
                </Button>
              </div>
              <h3 className="mt-8 font-medium">Payment history</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink/70">
                {selected.payments.map((payment) => (
                  <li key={payment.id}>
                    {formatGbpFromPence(payment.amountPence)} · {payment.status}
                    {payment.paidAt ? ` · ${payment.paidAt.slice(0, 10)}` : ""}
                  </li>
                ))}
              </ul>
              {selected.payments.length === 0 ? (
                <p className="mt-2 text-sm text-ink/55">No payments yet.</p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-ink/60">Select an invoice to pay or review history.</p>
          )}
        </section>
      </div>
    </main>
  );
}
