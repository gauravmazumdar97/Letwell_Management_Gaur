import type { Booking, Invoice, PricingUnit, Prisma, Property, Rental } from "@prisma/client";
import { HttpError } from "../lib/errors.js";
import {
  assertValidBookingRange,
  buildInvoiceSchedule,
  parseBookingDate,
  quoteBookingPence,
} from "../lib/pricing.js";
import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";

const bookingInclude = {
  property: {
    select: {
      id: true,
      title: true,
      neighbourhood: true,
      city: true,
      pricingUnit: true,
      pricePence: true,
      status: true,
      managerId: true,
    },
  },
  rental: {
    include: {
      invoices: { orderBy: { periodStart: "asc" as const } },
    },
  },
  tenant: {
    select: { id: true, name: true, email: true },
  },
} satisfies Prisma.BookingInclude;

export type BookingDetail = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

function serializeBooking(booking: BookingDetail) {
  return {
    id: booking.id,
    status: booking.status,
    startDate: booking.startDate.toISOString().slice(0, 10),
    endDate: booking.endDate.toISOString().slice(0, 10),
    pricingUnit: booking.pricingUnit,
    quotedPricePence: booking.quotedPricePence,
    message: booking.message,
    decisionNote: booking.decisionNote,
    decidedAt: booking.decidedAt?.toISOString() ?? null,
    createdAt: booking.createdAt.toISOString(),
    property: booking.property,
    tenant: booking.tenant,
    rental: booking.rental
      ? {
          id: booking.rental.id,
          status: booking.rental.status,
          startDate: booking.rental.startDate.toISOString().slice(0, 10),
          endDate: booking.rental.endDate.toISOString().slice(0, 10),
          pricingUnit: booking.rental.pricingUnit,
          agreedPricePence: booking.rental.agreedPricePence,
          invoices: booking.rental.invoices.map(serializeInvoice),
        }
      : null,
  };
}

function serializeInvoice(invoice: Invoice) {
  return {
    id: invoice.id,
    status: invoice.status,
    periodStart: invoice.periodStart.toISOString().slice(0, 10),
    periodEnd: invoice.periodEnd.toISOString().slice(0, 10),
    dueDate: invoice.dueDate.toISOString().slice(0, 10),
    amountPence: invoice.amountPence,
    amountPaidPence: invoice.amountPaidPence,
    currency: invoice.currency,
  };
}

function serializeRental(
  rental: Rental & {
    property: Pick<Property, "id" | "title" | "neighbourhood" | "city" | "managerId">;
    invoices: Invoice[];
    booking: Pick<Booking, "id" | "status">;
  },
) {
  return {
    id: rental.id,
    status: rental.status,
    startDate: rental.startDate.toISOString().slice(0, 10),
    endDate: rental.endDate.toISOString().slice(0, 10),
    pricingUnit: rental.pricingUnit,
    agreedPricePence: rental.agreedPricePence,
    activatedAt: rental.activatedAt.toISOString(),
    property: rental.property,
    booking: rental.booking,
    invoices: rental.invoices.map(serializeInvoice),
  };
}

async function assertNoApprovedOverlap(
  tx: Prisma.TransactionClient,
  propertyId: string,
  startDate: Date,
  endDate: Date,
  excludeBookingId?: string,
): Promise<void> {
  const conflicts = await tx.booking.findMany({
    where: {
      propertyId,
      status: "APPROVED",
      id: excludeBookingId ? { not: excludeBookingId } : undefined,
      startDate: { lt: endDate },
      endDate: { gt: startDate },
    },
    select: { id: true, startDate: true, endDate: true },
  });
  if (conflicts.length > 0) {
    throw new HttpError(409, "This property already has an approved booking for those dates", {
      conflicts,
    });
  }
}

async function assertNoDuplicatePendingRequest(
  tx: Prisma.TransactionClient,
  input: {
    propertyId: string;
    tenantId: string;
    startDate: Date;
    endDate: Date;
  },
): Promise<void> {
  const existing = await tx.booking.findFirst({
    where: {
      propertyId: input.propertyId,
      tenantId: input.tenantId,
      status: "PENDING",
      startDate: { lt: input.endDate },
      endDate: { gt: input.startDate },
    },
    select: { id: true },
  });
  if (existing) {
    throw new HttpError(
      409,
      "You already have a pending request for this property on overlapping dates",
      { bookingId: existing.id },
    );
  }
}

export async function createBooking(
  user: AuthUser,
  input: { propertyId: string; startDate: string; endDate: string; message?: string },
) {
  if (!user.roles.includes("TENANT")) {
    throw new HttpError(403, "Only tenants can request bookings");
  }

  const startDate = parseBookingDate(input.startDate, "startDate");
  const endDate = parseBookingDate(input.endDate, "endDate");
  assertValidBookingRange(startDate, endDate);

  const property = await prisma.property.findUnique({
    where: { id: input.propertyId },
    include: { manager: { select: { id: true, status: true } } },
  });
  if (!property || property.status !== "APPROVED" || property.manager.status !== "APPROVED") {
    throw new HttpError(404, "Property not available for booking");
  }
  if (property.managerId === user.id) {
    throw new HttpError(400, "Managers cannot book their own listings");
  }

  const quote = quoteBookingPence({
    pricingUnit: property.pricingUnit,
    unitPricePence: property.pricePence,
    startDate,
    endDate,
  });

  await assertNoApprovedOverlap(prisma, property.id, startDate, endDate);
  await assertNoDuplicatePendingRequest(prisma, {
    propertyId: property.id,
    tenantId: user.id,
    startDate,
    endDate,
  });

  const booking = await prisma.booking.create({
    data: {
      propertyId: property.id,
      tenantId: user.id,
      status: "PENDING",
      startDate,
      endDate,
      pricingUnit: property.pricingUnit,
      quotedPricePence: quote.quotedPricePence,
      message: input.message?.trim() || null,
    },
    include: bookingInclude,
  });

  return {
    booking: serializeBooking(booking),
    quote: {
      pricingUnit: property.pricingUnit as PricingUnit,
      unitPricePence: property.pricePence,
      units: quote.units,
      unitLabel: quote.unitLabel,
      quotedPricePence: quote.quotedPricePence,
    },
  };
}

export async function listBookingsForUser(user: AuthUser, query: { scope?: string }) {
  const scope = query.scope ?? (user.roles.includes("MANAGER") ? "manager" : "tenant");

  if (scope === "manager") {
    if (!user.roles.includes("MANAGER") && !user.roles.includes("ADMIN")) {
      throw new HttpError(403, "Manager workspace required");
    }
    const where: Prisma.BookingWhereInput = user.roles.includes("ADMIN")
      ? {}
      : { property: { managerId: user.id } };
    const items = await prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: { createdAt: "desc" },
    });
    return { items: items.map(serializeBooking) };
  }

  if (!user.roles.includes("TENANT") && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Tenant workspace required");
  }
  const items = await prisma.booking.findMany({
    where: user.roles.includes("ADMIN") && scope === "all" ? {} : { tenantId: user.id },
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
  });
  return { items: items.map(serializeBooking) };
}

export async function getBookingForUser(user: AuthUser, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: bookingInclude,
  });
  if (!booking) {
    throw new HttpError(404, "Booking not found");
  }
  const isTenant = booking.tenantId === user.id;
  const isManager = booking.property.managerId === user.id;
  const isAdmin = user.roles.includes("ADMIN");
  if (!isTenant && !isManager && !isAdmin) {
    throw new HttpError(403, "Not allowed to view this booking");
  }
  return { booking: serializeBooking(booking) };
}

export async function approveBooking(
  user: AuthUser,
  bookingId: string,
  input: { decisionNote?: string },
) {
  if (!user.roles.includes("MANAGER") && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only managers or admins can approve bookings");
  }

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: {
        property: true,
        rental: { include: { invoices: { orderBy: { periodStart: "asc" } } } },
        tenant: { select: { id: true, name: true, email: true } },
      },
    });
    if (!booking) {
      throw new HttpError(404, "Booking not found");
    }
    if (booking.property.managerId !== user.id && !user.roles.includes("ADMIN")) {
      throw new HttpError(403, "Only the owning manager can approve this booking");
    }

    if (booking.status === "APPROVED" && booking.rental) {
      const full = await tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: bookingInclude,
      });
      return { booking: serializeBooking(full), created: false };
    }

    if (booking.status !== "PENDING") {
      throw new HttpError(409, `Booking cannot be approved from status ${booking.status}`);
    }

    await assertNoApprovedOverlap(
      tx,
      booking.propertyId,
      booking.startDate,
      booking.endDate,
      booking.id,
    );

    const schedule = buildInvoiceSchedule({
      pricingUnit: booking.pricingUnit,
      unitPricePence: booking.property.pricePence,
      startDate: booking.startDate,
      endDate: booking.endDate,
    });

    await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: "APPROVED",
        decidedAt: new Date(),
        decisionNote: input.decisionNote?.trim() || null,
      },
    });

    await tx.rental.create({
      data: {
        bookingId: booking.id,
        propertyId: booking.propertyId,
        tenantId: booking.tenantId,
        status: "ACTIVE",
        startDate: booking.startDate,
        endDate: booking.endDate,
        pricingUnit: booking.pricingUnit,
        agreedPricePence: booking.quotedPricePence,
        invoices: {
          create: schedule.map((period) => ({
            status: "DUE",
            periodStart: period.periodStart,
            periodEnd: period.periodEnd,
            dueDate: period.dueDate,
            amountPence: period.amountPence,
          })),
        },
      },
    });

    const full = await tx.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: bookingInclude,
    });
    return { booking: serializeBooking(full), created: true };
  });

  return result;
}

export async function rejectBooking(
  user: AuthUser,
  bookingId: string,
  input: { decisionNote?: string },
) {
  if (!user.roles.includes("MANAGER") && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only managers or admins can reject bookings");
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { property: true },
  });
  if (!booking) {
    throw new HttpError(404, "Booking not found");
  }
  if (booking.property.managerId !== user.id && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only the owning manager can reject this booking");
  }
  if (booking.status !== "PENDING") {
    throw new HttpError(409, `Booking cannot be rejected from status ${booking.status}`);
  }

  const updated = await prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: "REJECTED",
      decidedAt: new Date(),
      decisionNote: input.decisionNote?.trim() || null,
    },
    include: bookingInclude,
  });

  return { booking: serializeBooking(updated) };
}

export async function listRentalsForUser(user: AuthUser) {
  const where: Prisma.RentalWhereInput = user.roles.includes("ADMIN")
    ? {}
    : user.roles.includes("MANAGER") && !user.roles.includes("TENANT")
      ? { property: { managerId: user.id } }
      : user.roles.includes("MANAGER") && user.roles.includes("TENANT")
        ? {
            OR: [{ tenantId: user.id }, { property: { managerId: user.id } }],
          }
        : { tenantId: user.id };

  const items = await prisma.rental.findMany({
    where,
    include: {
      property: {
        select: {
          id: true,
          title: true,
          neighbourhood: true,
          city: true,
          managerId: true,
        },
      },
      invoices: { orderBy: { periodStart: "asc" } },
      booking: { select: { id: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return { items: items.map(serializeRental) };
}

export async function getRentalForUser(user: AuthUser, rentalId: string) {
  const rental = await prisma.rental.findUnique({
    where: { id: rentalId },
    include: {
      property: {
        select: {
          id: true,
          title: true,
          neighbourhood: true,
          city: true,
          managerId: true,
        },
      },
      invoices: { orderBy: { periodStart: "asc" } },
      booking: { select: { id: true, status: true } },
    },
  });
  if (!rental) {
    throw new HttpError(404, "Rental not found");
  }
  const allowed =
    rental.tenantId === user.id ||
    rental.property.managerId === user.id ||
    user.roles.includes("ADMIN");
  if (!allowed) {
    throw new HttpError(403, "Not allowed to view this rental");
  }
  return { rental: serializeRental(rental) };
}

export async function previewBookingQuote(input: {
  propertyId: string;
  startDate: string;
  endDate: string;
}) {
  const startDate = parseBookingDate(input.startDate, "startDate");
  const endDate = parseBookingDate(input.endDate, "endDate");
  assertValidBookingRange(startDate, endDate);

  const property = await prisma.property.findUnique({
    where: { id: input.propertyId },
    include: { manager: { select: { status: true } } },
  });
  if (!property || property.status !== "APPROVED" || property.manager.status !== "APPROVED") {
    throw new HttpError(404, "Property not available for booking");
  }

  const quote = quoteBookingPence({
    pricingUnit: property.pricingUnit,
    unitPricePence: property.pricePence,
    startDate,
    endDate,
  });
  const schedule = buildInvoiceSchedule({
    pricingUnit: property.pricingUnit,
    unitPricePence: property.pricePence,
    startDate,
    endDate,
  });

  return {
    pricingUnit: property.pricingUnit,
    unitPricePence: property.pricePence,
    units: quote.units,
    unitLabel: quote.unitLabel,
    quotedPricePence: quote.quotedPricePence,
    invoiceSchedule: schedule.map((period) => ({
      periodStart: period.periodStart.toISOString().slice(0, 10),
      periodEnd: period.periodEnd.toISOString().slice(0, 10),
      dueDate: period.dueDate.toISOString().slice(0, 10),
      amountPence: period.amountPence,
    })),
  };
}
