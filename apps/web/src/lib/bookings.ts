export type BookingQuote = {
  pricingUnit: string;
  unitPricePence: number;
  units: number;
  unitLabel: string;
  quotedPricePence: number;
  invoiceSchedule?: Array<{
    periodStart: string;
    periodEnd: string;
    dueDate: string;
    amountPence: number;
  }>;
};

export type BookingInvoice = {
  id: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountPence: number;
  amountPaidPence: number;
  currency: string;
};

export type BookingRecord = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  pricingUnit: string;
  quotedPricePence: number;
  message: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  property: {
    id: string;
    title: string;
    neighbourhood: string;
    city: string;
    pricingUnit: string;
    pricePence: number;
    status: string;
    managerId: string;
  };
  tenant: {
    id: string;
    name: string;
    email: string;
  };
  rental: {
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    pricingUnit: string;
    agreedPricePence: number;
    invoices: BookingInvoice[];
  } | null;
};

export type RentalRecord = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  pricingUnit: string;
  agreedPricePence: number;
  activatedAt: string;
  property: {
    id: string;
    title: string;
    neighbourhood: string;
    city: string;
    managerId: string;
  };
  booking: { id: string; status: string };
  invoices: BookingInvoice[];
};
