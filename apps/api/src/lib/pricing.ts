import type { PricingUnit } from "@prisma/client";
import { HttpError } from "./errors.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export type InvoicePeriod = {
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
  amountPence: number;
};

export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function parseBookingDate(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `${field} must be an ISO date (YYYY-MM-DD)`);
  }
  const parsed = startOfUtcDay(new Date(`${value}T00:00:00.000Z`));
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `${field} is not a valid date`);
  }
  return parsed;
}

/** Whole UTC days from start to end (exclusive end). */
export function utcDaySpan(start: Date, end: Date): number {
  return Math.round((startOfUtcDay(end).getTime() - startOfUtcDay(start).getTime()) / DAY_MS);
}

export function addUtcMonths(date: Date, months: number): Date {
  const base = startOfUtcDay(date);
  const result = new Date(base);
  result.setUTCMonth(result.getUTCMonth() + months);
  return startOfUtcDay(result);
}

/** Calendar months covered by [start, end). Minimum 1. */
export function utcMonthSpan(start: Date, end: Date): number {
  const s = startOfUtcDay(start);
  const e = startOfUtcDay(end);
  let months =
    (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
  if (e.getUTCDate() < s.getUTCDate()) {
    months -= 1;
  }
  return Math.max(1, months);
}

export function assertValidBookingRange(start: Date, end: Date): void {
  if (!(start instanceof Date) || Number.isNaN(start.getTime())) {
    throw new HttpError(400, "startDate is invalid");
  }
  if (!(end instanceof Date) || Number.isNaN(end.getTime())) {
    throw new HttpError(400, "endDate is invalid");
  }
  if (end.getTime() <= start.getTime()) {
    throw new HttpError(400, "endDate must be after startDate");
  }
}

export function quoteBookingPence(input: {
  pricingUnit: PricingUnit;
  unitPricePence: number;
  startDate: Date;
  endDate: Date;
}): { quotedPricePence: number; units: number; unitLabel: string } {
  assertValidBookingRange(input.startDate, input.endDate);
  if (input.unitPricePence <= 0) {
    throw new HttpError(400, "Listing price must be greater than zero");
  }

  switch (input.pricingUnit) {
    case "MONTHLY": {
      const units = utcMonthSpan(input.startDate, input.endDate);
      return {
        quotedPricePence: units * input.unitPricePence,
        units,
        unitLabel: units === 1 ? "month" : "months",
      };
    }
    case "DAILY": {
      const units = Math.max(1, utcDaySpan(input.startDate, input.endDate));
      return {
        quotedPricePence: units * input.unitPricePence,
        units,
        unitLabel: units === 1 ? "day" : "days",
      };
    }
    case "NIGHTLY": {
      const units = Math.max(1, utcDaySpan(input.startDate, input.endDate));
      return {
        quotedPricePence: units * input.unitPricePence,
        units,
        unitLabel: units === 1 ? "night" : "nights",
      };
    }
    case "EVENT": {
      return {
        quotedPricePence: input.unitPricePence,
        units: 1,
        unitLabel: "event",
      };
    }
    default: {
      throw new HttpError(400, "Unsupported pricing unit");
    }
  }
}

/** Build invoice rows created on booking approval. */
export function buildInvoiceSchedule(input: {
  pricingUnit: PricingUnit;
  unitPricePence: number;
  startDate: Date;
  endDate: Date;
}): InvoicePeriod[] {
  const quote = quoteBookingPence(input);

  if (input.pricingUnit === "MONTHLY") {
    const periods: InvoicePeriod[] = [];
    for (let index = 0; index < quote.units; index += 1) {
      const periodStart = addUtcMonths(input.startDate, index);
      const periodEnd = addUtcMonths(input.startDate, index + 1);
      periods.push({
        periodStart,
        periodEnd,
        dueDate: periodStart,
        amountPence: input.unitPricePence,
      });
    }
    return periods;
  }

  return [
    {
      periodStart: startOfUtcDay(input.startDate),
      periodEnd: startOfUtcDay(input.endDate),
      dueDate: startOfUtcDay(input.startDate),
      amountPence: quote.quotedPricePence,
    },
  ];
}

export function rangesOverlap(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean {
  return startA.getTime() < endB.getTime() && endA.getTime() > startB.getTime();
}
