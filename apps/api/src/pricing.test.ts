import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildInvoiceSchedule,
  quoteBookingPence,
  rangesOverlap,
} from "./lib/pricing.js";

describe("quoteBookingPence", () => {
  it("quotes three months for a monthly range", () => {
    const quote = quoteBookingPence({
      pricingUnit: "MONTHLY",
      unitPricePence: 215000,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-04-01T00:00:00.000Z"),
    });
    assert.equal(quote.units, 3);
    assert.equal(quote.quotedPricePence, 645000);
  });

  it("quotes nights for a nightly stay", () => {
    const quote = quoteBookingPence({
      pricingUnit: "NIGHTLY",
      unitPricePence: 14500,
      startDate: new Date("2026-02-01T00:00:00.000Z"),
      endDate: new Date("2026-02-04T00:00:00.000Z"),
    });
    assert.equal(quote.units, 3);
    assert.equal(quote.quotedPricePence, 43500);
  });

  it("quotes a flat event fee", () => {
    const quote = quoteBookingPence({
      pricingUnit: "EVENT",
      unitPricePence: 50000,
      startDate: new Date("2026-03-01T00:00:00.000Z"),
      endDate: new Date("2026-03-02T00:00:00.000Z"),
    });
    assert.equal(quote.units, 1);
    assert.equal(quote.quotedPricePence, 50000);
  });
});

describe("buildInvoiceSchedule", () => {
  it("creates one invoice per month", () => {
    const schedule = buildInvoiceSchedule({
      pricingUnit: "MONTHLY",
      unitPricePence: 215000,
      startDate: new Date("2026-01-01T00:00:00.000Z"),
      endDate: new Date("2026-04-01T00:00:00.000Z"),
    });
    assert.equal(schedule.length, 3);
    assert.equal(schedule[0]?.amountPence, 215000);
    assert.equal(schedule[2]?.periodStart.toISOString().slice(0, 10), "2026-03-01");
  });
});

describe("rangesOverlap", () => {
  it("detects overlapping ranges", () => {
    assert.equal(
      rangesOverlap(
        new Date("2026-01-01T00:00:00.000Z"),
        new Date("2026-03-01T00:00:00.000Z"),
        new Date("2026-02-01T00:00:00.000Z"),
        new Date("2026-04-01T00:00:00.000Z"),
      ),
      true,
    );
  });

  it("allows adjacent ranges", () => {
    assert.equal(
      rangesOverlap(
        new Date("2026-01-01T00:00:00.000Z"),
        new Date("2026-02-01T00:00:00.000Z"),
        new Date("2026-02-01T00:00:00.000Z"),
        new Date("2026-03-01T00:00:00.000Z"),
      ),
      false,
    );
  });
});
