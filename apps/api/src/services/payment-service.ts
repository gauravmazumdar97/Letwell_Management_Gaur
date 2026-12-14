import type { InvoiceStatus, Prisma } from "@prisma/client";
import type Stripe from "stripe";
import { env } from "../config.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { getStripe } from "../lib/stripe.js";
import type { AuthUser } from "../middleware/auth.js";

function outstandingPence(invoice: { amountPence: number; amountPaidPence: number }): number {
  return Math.max(0, invoice.amountPence - invoice.amountPaidPence);
}

function serializeInvoice(
  invoice: Prisma.InvoiceGetPayload<{
    include: {
      payments: true;
      rental: {
        include: {
          property: { select: { id: true; title: true; managerId: true } };
          tenant: { select: { id: true; name: true; email: true } };
        };
      };
    };
  }>,
) {
  const outstanding = outstandingPence(invoice);
  return {
    id: invoice.id,
    status: invoice.status,
    periodStart: invoice.periodStart.toISOString().slice(0, 10),
    periodEnd: invoice.periodEnd.toISOString().slice(0, 10),
    dueDate: invoice.dueDate.toISOString().slice(0, 10),
    amountPence: invoice.amountPence,
    amountPaidPence: invoice.amountPaidPence,
    outstandingPence: outstanding,
    currency: invoice.currency,
    rental: {
      id: invoice.rental.id,
      property: invoice.rental.property,
      tenant: invoice.rental.tenant,
    },
    payments: invoice.payments.map((payment) => ({
      id: payment.id,
      amountPence: payment.amountPence,
      status: payment.status,
      paidAt: payment.paidAt?.toISOString() ?? null,
      platformFeePence: payment.platformFeePence,
      feeBpsSnapshot: payment.feeBpsSnapshot,
      stripeSessionId: payment.stripeSessionId,
    })),
  };
}

async function getInvoiceForAccess(user: AuthUser, invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      rental: {
        include: {
          property: { select: { id: true, title: true, managerId: true } },
          tenant: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
  if (!invoice) throw new HttpError(404, "Invoice not found");

  const allowed =
    invoice.rental.tenantId === user.id ||
    invoice.rental.property.managerId === user.id ||
    user.roles.includes("ADMIN");
  if (!allowed) throw new HttpError(403, "Not allowed to view this invoice");
  return invoice;
}

export async function listInvoicesForUser(user: AuthUser) {
  const where: Prisma.InvoiceWhereInput = user.roles.includes("ADMIN")
    ? {}
    : user.roles.includes("MANAGER") && user.roles.includes("TENANT")
      ? {
          OR: [
            { rental: { tenantId: user.id } },
            { rental: { property: { managerId: user.id } } },
          ],
        }
      : user.roles.includes("MANAGER")
        ? { rental: { property: { managerId: user.id } } }
        : { rental: { tenantId: user.id } };

  const items = await prisma.invoice.findMany({
    where,
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      rental: {
        include: {
          property: { select: { id: true, title: true, managerId: true } },
          tenant: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { dueDate: "asc" },
  });
  return { items: items.map(serializeInvoice) };
}

export async function getInvoiceForUser(user: AuthUser, invoiceId: string) {
  const invoice = await getInvoiceForAccess(user, invoiceId);
  return { invoice: serializeInvoice(invoice) };
}

export async function createCheckoutSession(
  user: AuthUser,
  invoiceId: string,
  input: { mode: "full" | "instalment"; instalmentPence?: number },
) {
  if (!user.roles.includes("TENANT")) {
    throw new HttpError(403, "Only tenants can pay invoices");
  }

  const invoice = await getInvoiceForAccess(user, invoiceId);
  if (invoice.rental.tenantId !== user.id) {
    throw new HttpError(403, "Only the invoice tenant can start Checkout");
  }

  const outstanding = outstandingPence(invoice);
  if (outstanding <= 0 || invoice.status === "PAID" || invoice.status === "VOID") {
    throw new HttpError(409, "Invoice has no outstanding balance");
  }

  let chargePence = outstanding;
  if (input.mode === "instalment") {
    if (!input.instalmentPence) {
      throw new HttpError(400, "instalmentPence is required for instalment mode");
    }
    if (input.instalmentPence > outstanding) {
      throw new HttpError(400, "Instalment cannot exceed the outstanding balance");
    }
    if (input.instalmentPence < 100) {
      throw new HttpError(400, "Instalment must be at least £1.00");
    }
    chargePence = input.instalmentPence;
  }

  const openReserved = await prisma.payment.aggregate({
    where: {
      invoiceId: invoice.id,
      status: { in: ["PENDING", "REQUIRES_ACTION"] },
    },
    _sum: { amountPence: true },
  });
  const reserved = openReserved._sum.amountPence ?? 0;
  if (reserved + chargePence > outstanding) {
    throw new HttpError(
      409,
      "Another payment is already in progress for this invoice. Wait for confirmation or cancel it first.",
    );
  }

  const settings = await prisma.platformSettings.findUnique({ where: { id: "default" } });
  const feeBps = settings?.platformFeeBps ?? 1000;
  const platformFeePence = Math.round((chargePence * feeBps) / 10_000);

  const payment = await prisma.payment.create({
    data: {
      invoiceId: invoice.id,
      amountPence: chargePence,
      currency: invoice.currency,
      status: "PENDING",
      platformFeePence,
      feeBpsSnapshot: feeBps,
    },
  });

  const stripe = getStripe();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${env.WEB_ORIGIN}/app/tenant/invoices/${invoice.id}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.WEB_ORIGIN}/app/tenant/invoices/${invoice.id}?checkout=cancel&session_id={CHECKOUT_SESSION_ID}`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: invoice.currency.toLowerCase(),
          unit_amount: chargePence,
          product_data: {
            name: `Letwell invoice ${invoice.id.slice(0, 8)}`,
            description: `${invoice.rental.property.title} · ${invoice.periodStart.toISOString().slice(0, 10)} to ${invoice.periodEnd.toISOString().slice(0, 10)}`,
          },
        },
      },
    ],
    metadata: {
      paymentId: payment.id,
      invoiceId: invoice.id,
      tenantId: user.id,
    },
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: { stripeSessionId: session.id, status: "REQUIRES_ACTION" },
  });

  if (!session.url) {
    throw new HttpError(502, "Stripe did not return a Checkout URL");
  }

  return {
    checkoutUrl: session.url,
    paymentId: payment.id,
    sessionId: session.id,
    amountPence: chargePence,
  };
}

export async function getCheckoutStatus(user: AuthUser, sessionId: string) {
  const payment = await prisma.payment.findFirst({
    where: { stripeSessionId: sessionId },
    include: { invoice: { include: { rental: true } } },
  });
  if (!payment) throw new HttpError(404, "Checkout session not found");
  if (payment.invoice.rental.tenantId !== user.id && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Not allowed to view this payment");
  }

  if (payment.status === "CANCELLED") {
    return { status: "cancelled" as const, paymentId: payment.id, invoiceId: payment.invoiceId };
  }
  if (payment.status === "SUCCEEDED" || payment.paidAt) {
    return { status: "paid" as const, paymentId: payment.id, invoiceId: payment.invoiceId };
  }

  // Local demos often lack stripe listen. Poll Stripe and settle once when paid.
  if (env.STRIPE_SECRET_KEY) {
    try {
      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === "paid") {
        const intentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? "none";
        await settlePaymentFromSession(session, `poll:${session.id}:${intentId}`);
        return { status: "paid" as const, paymentId: payment.id, invoiceId: payment.invoiceId };
      }
      if (session.status === "expired") {
        await prisma.payment.updateMany({
          where: { id: payment.id, status: { in: ["PENDING", "REQUIRES_ACTION"] } },
          data: { status: "CANCELLED" },
        });
        return {
          status: "cancelled" as const,
          paymentId: payment.id,
          invoiceId: payment.invoiceId,
        };
      }
    } catch {
      // Keep pending when Stripe cannot be reached; webhook may still settle later.
    }
  }

  return { status: "pending" as const, paymentId: payment.id, invoiceId: payment.invoiceId };
}

export async function cancelOpenCheckout(user: AuthUser, sessionId: string) {
  const payment = await prisma.payment.findFirst({
    where: { stripeSessionId: sessionId },
    include: { invoice: { include: { rental: true } } },
  });
  if (!payment) throw new HttpError(404, "Checkout session not found");
  if (payment.invoice.rental.tenantId !== user.id) {
    throw new HttpError(403, "Not allowed to cancel this payment");
  }
  if (payment.status === "SUCCEEDED") {
    return { paymentId: payment.id, status: payment.status };
  }
  const updated = await prisma.payment.update({
    where: { id: payment.id },
    data: { status: "CANCELLED" },
  });
  return { paymentId: updated.id, status: updated.status };
}

async function settlePaymentFromSession(session: Stripe.Checkout.Session, eventId: string) {
  const paymentId = session.metadata?.paymentId;
  if (!paymentId) {
    throw new HttpError(400, "Checkout session missing paymentId metadata");
  }

  return prisma.$transaction(async (tx) => {
    const existingAttempt = await tx.paymentAttempt.findUnique({
      where: { stripeEventId: eventId },
    });
    if (existingAttempt) {
      const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
      return { payment, applied: false };
    }

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: {
          include: {
            rental: { include: { property: true } },
          },
        },
        earning: true,
      },
    });
    if (!payment) throw new HttpError(404, "Payment not found for webhook");

    await tx.paymentAttempt.create({
      data: {
        paymentId: payment.id,
        stripeEventId: eventId,
        status: session.payment_status === "paid" ? "SUCCEEDED" : session.payment_status,
        rawPayloadJson: JSON.stringify({
          id: session.id,
          payment_status: session.payment_status,
          amount_total: session.amount_total,
        }),
      },
    });

    if (session.payment_status !== "paid") {
      return { payment, applied: false };
    }

    if (payment.status === "SUCCEEDED" && payment.earning) {
      return { payment, applied: false };
    }

    const invoice = payment.invoice;
    const nextPaid = invoice.amountPaidPence + payment.amountPence;
    if (nextPaid > invoice.amountPence) {
      throw new HttpError(409, "Payment would exceed invoice total");
    }

    let nextStatus: InvoiceStatus = "PARTIALLY_PAID";
    if (nextPaid >= invoice.amountPence) nextStatus = "PAID";
    else if (invoice.dueDate.getTime() < Date.now()) nextStatus = "OVERDUE";
    else nextStatus = "PARTIALLY_PAID";

    const intentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id;

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "SUCCEEDED",
        paidAt: new Date(),
        stripePaymentIntentId: intentId ?? payment.stripePaymentIntentId,
      },
    });

    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        amountPaidPence: nextPaid,
        status: nextStatus,
      },
    });

    if (!payment.earning) {
      await tx.earning.create({
        data: {
          paymentId: payment.id,
          managerId: invoice.rental.property.managerId,
          grossPence: payment.amountPence,
          feePence: payment.platformFeePence,
          netPence: payment.amountPence - payment.platformFeePence,
          feeBpsSnapshot: payment.feeBpsSnapshot,
        },
      });
    }

    const refreshed = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
    return { payment: refreshed, applied: true };
  });
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new HttpError(503, "STRIPE_WEBHOOK_SECRET is not configured");
  }
  if (!signature) {
    throw new HttpError(400, "Missing Stripe-Signature header");
  }

  const stripe = getStripe();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, "Invalid Stripe webhook signature");
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const result = await settlePaymentFromSession(session, event.id);
    return { received: true, applied: result.applied, paymentId: result.payment.id };
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.metadata?.paymentId) {
      await prisma.payment.updateMany({
        where: {
          id: session.metadata.paymentId,
          status: { in: ["PENDING", "REQUIRES_ACTION"] },
        },
        data: { status: "CANCELLED" },
      });
    }
  }

  return { received: true, applied: false };
}

export async function listEarnings(user: AuthUser) {
  if (!user.roles.includes("MANAGER") && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Manager or admin role required");
  }

  const where: Prisma.EarningWhereInput = user.roles.includes("ADMIN")
    ? {}
    : { managerId: user.id };

  const items = await prisma.earning.findMany({
    where,
    include: {
      payment: {
        include: {
          invoice: {
            include: {
              rental: {
                include: {
                  property: { select: { id: true, title: true } },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const totals = items.reduce(
    (acc, row) => {
      acc.grossPence += row.grossPence;
      acc.feePence += row.feePence;
      acc.netPence += row.netPence;
      return acc;
    },
    { grossPence: 0, feePence: 0, netPence: 0 },
  );

  return {
    totals,
    items: items.map((row) => ({
      id: row.id,
      paymentId: row.paymentId,
      managerId: row.managerId,
      grossPence: row.grossPence,
      feePence: row.feePence,
      netPence: row.netPence,
      feeBpsSnapshot: row.feeBpsSnapshot,
      createdAt: row.createdAt.toISOString(),
      propertyTitle: row.payment.invoice.rental.property.title,
      invoiceId: row.payment.invoiceId,
    })),
  };
}

export async function createOverdueInvoiceReminders(user: AuthUser) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can generate overdue reminders");
  }

  const now = new Date();
  const overdue = await prisma.invoice.findMany({
    where: {
      dueDate: { lt: now },
      status: { in: ["DUE", "PARTIALLY_PAID", "OVERDUE"] },
    },
    include: {
      rental: true,
    },
  });

  const targets = overdue.filter((invoice) => invoice.amountPaidPence < invoice.amountPence);

  await prisma.invoice.updateMany({
    where: { id: { in: targets.map((invoice) => invoice.id) }, status: { in: ["DUE", "PARTIALLY_PAID"] } },
    data: { status: "OVERDUE" },
  });

  const title = "Overdue invoice reminder";
  let created = 0;
  let skipped = 0;

  for (const invoice of targets) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: invoice.rental.tenantId,
        invoiceId: invoice.id,
        title,
      },
    });
    if (existing) {
      skipped += 1;
      continue;
    }
    await prisma.notification.create({
      data: {
        userId: invoice.rental.tenantId,
        invoiceId: invoice.id,
        title,
        body: `Invoice ${invoice.id.slice(0, 8)} is overdue. Outstanding balance remains unpaid.`,
      },
    });
    created += 1;
  }

  return { created, skipped, scanned: targets.length };
}

export async function listNotifications(user: AuthUser) {
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return {
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      invoiceId: item.invoiceId,
      requestId: item.requestId,
      readAt: item.readAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}
