import type { AccountStatus, Role } from "@/lib/session";

export type PricingUnit = "MONTHLY" | "DAILY" | "NIGHTLY" | "EVENT";
export type PropertyStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type LocalUser = {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  status: AccountStatus;
  roles: Role[];
  phone?: string;
};

export type LocalManagerApplication = {
  id: string;
  userId: string;
  message: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type LocalCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  active: boolean;
};

export type LocalPropertyImage = {
  id: string;
  url: string;
  alt: string;
  sortOrder: number;
};

export type LocalProperty = {
  id: string;
  managerId: string;
  categoryId: string | null;
  title: string;
  description: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postcode: string;
  neighbourhood: string;
  country: string;
  pricingUnit: PricingUnit;
  pricePence: number;
  bedrooms: number;
  bathrooms: number;
  maxGuests?: number;
  amenities: string[];
  status: PropertyStatus;
  rejectionReason: string | null;
  suspensionReason: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  images: LocalPropertyImage[];
};

export type LocalBooking = {
  id: string;
  propertyId: string;
  tenantId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  startDate: string;
  endDate: string;
  pricingUnit: PricingUnit;
  quotedPricePence: number;
  message: string | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type LocalInvoice = {
  id: string;
  rentalId: string;
  status: "DUE" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "VOID";
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountPence: number;
  amountPaidPence: number;
  currency: string;
};

export type LocalRental = {
  id: string;
  bookingId: string;
  propertyId: string;
  tenantId: string;
  status: "ACTIVE" | "ENDED" | "CANCELLED";
  startDate: string;
  endDate: string;
  pricingUnit: PricingUnit;
  agreedPricePence: number;
  activatedAt: string;
};

export type LocalPayment = {
  id: string;
  invoiceId: string;
  amountPence: number;
  currency: string;
  status: "PENDING" | "REQUIRES_ACTION" | "SUCCEEDED" | "CANCELLED";
  platformFeePence: number;
  feeBpsSnapshot: number;
  stripeSessionId: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type LocalEarning = {
  id: string;
  paymentId: string;
  managerId: string;
  grossPence: number;
  feePence: number;
  netPence: number;
  feeBpsSnapshot: number;
  createdAt: string;
};

export type LocalWorker = {
  id: string;
  email: string;
  name: string;
  trade: string;
  phone: string | null;
  active: boolean;
};

export type LocalMaintenanceHistory = {
  id: string;
  status: string;
  note: string | null;
  actorId: string;
  actorName: string;
  createdAt: string;
};

export type LocalMaintenance = {
  id: string;
  rentalId: string;
  propertyId: string;
  tenantId: string;
  title: string;
  description: string;
  category: string;
  urgency: string;
  status: "SUBMITTED" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED";
  workerId: string | null;
  createdAt: string;
  history: LocalMaintenanceHistory[];
};

export type LocalNotification = {
  id: string;
  userId: string;
  title: string;
  body: string;
  invoiceId: string | null;
  requestId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type LocalDb = {
  version: number;
  users: LocalUser[];
  managerApplications: LocalManagerApplication[];
  categories: LocalCategory[];
  properties: LocalProperty[];
  bookings: LocalBooking[];
  rentals: LocalRental[];
  invoices: LocalInvoice[];
  payments: LocalPayment[];
  earnings: LocalEarning[];
  workers: LocalWorker[];
  maintenance: LocalMaintenance[];
  notifications: LocalNotification[];
  platformFeeBps: number;
};
