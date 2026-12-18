import type { PricingUnit } from "@/data/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export type InvoicePeriod = {
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountPence: number;
};

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function parseBookingDate(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${field} must be an ISO date (YYYY-MM-DD)`);
  }
  const parsed = startOfUtcDay(new Date(`${value}T00:00:00.000Z`));
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${field} is not a valid date`);
  }
  return parsed;
}

function utcDaySpan(start: Date, end: Date): number {
  return Math.round((startOfUtcDay(end).getTime() - startOfUtcDay(start).getTime()) / DAY_MS);
}

function addUtcMonths(date: Date, months: number): Date {
  const result = new Date(startOfUtcDay(date));
  result.setUTCMonth(result.getUTCMonth() + months);
  return startOfUtcDay(result);
}

function utcMonthSpan(start: Date, end: Date): number {
  const s = startOfUtcDay(start);
  const e = startOfUtcDay(end);
  let months =
    (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
  if (e.getUTCDate() < s.getUTCDate()) months -= 1;
  return Math.max(1, months);
}

export function assertValidBookingRange(start: Date, end: Date): void {
  if (end.getTime() <= start.getTime()) {
    throw new Error("endDate must be after startDate");
  }
}

export function quoteBookingPence(input: {
  pricingUnit: PricingUnit;
  unitPricePence: number;
  startDate: Date;
  endDate: Date;
}): { quotedPricePence: number; units: number; unitLabel: string } {
  assertValidBookingRange(input.startDate, input.endDate);
  switch (input.pricingUnit) {
    case "MONTHLY": {
      const units = utcMonthSpan(input.startDate, input.endDate);
      return { quotedPricePence: units * input.unitPricePence, units, unitLabel: "months" };
    }
    case "DAILY": {
      const units = Math.max(1, utcDaySpan(input.startDate, input.endDate));
      return { quotedPricePence: units * input.unitPricePence, units, unitLabel: "days" };
    }
    case "NIGHTLY": {
      const units = Math.max(1, utcDaySpan(input.startDate, input.endDate));
      return { quotedPricePence: units * input.unitPricePence, units, unitLabel: "nights" };
    }
    case "EVENT":
      return { quotedPricePence: input.unitPricePence, units: 1, unitLabel: "event" };
    default:
      throw new Error("Unknown pricing unit");
  }
}

export function buildInvoiceSchedule(input: {
  pricingUnit: PricingUnit;
  unitPricePence: number;
  startDate: Date;
  endDate: Date;
}): InvoicePeriod[] {
  const quote = quoteBookingPence(input);
  if (input.pricingUnit === "MONTHLY") {
    const periods: InvoicePeriod[] = [];
    for (let i = 0; i < quote.units; i += 1) {
      const periodStart = addUtcMonths(input.startDate, i);
      const periodEnd = addUtcMonths(input.startDate, i + 1);
      periods.push({
        periodStart: periodStart.toISOString().slice(0, 10),
        periodEnd: periodEnd.toISOString().slice(0, 10),
        dueDate: periodStart.toISOString().slice(0, 10),
        amountPence: input.unitPricePence,
      });
    }
    return periods;
  }
  return [
    {
      periodStart: input.startDate.toISOString().slice(0, 10),
      periodEnd: input.endDate.toISOString().slice(0, 10),
      dueDate: input.startDate.toISOString().slice(0, 10),
      amountPence: quote.quotedPricePence,
    },
  ];
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}
