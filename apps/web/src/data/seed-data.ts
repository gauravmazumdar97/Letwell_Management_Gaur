import { hashPassword } from "@/data/password";
import type { LocalDb, LocalProperty } from "@/data/types";

const PASSWORD = "Password123!";
const now = "2026-12-01T00:00:00.000Z";

function property(input: Omit<LocalProperty, "createdAt" | "updatedAt" | "country"> & { country?: string }): LocalProperty {
  return {
    country: "United Kingdom",
    createdAt: now,
    updatedAt: now,
    ...input,
  };
}

export async function createSeedDb(): Promise<LocalDb> {
  const passwordHash = await hashPassword(PASSWORD);

  const adminId = "user-admin";
  const managerId = "user-manager";
  const tenantId = "user-tenant";
  const dualId = "user-dual";
  const pendingManagerId = "user-manager-pending";
  const pendingTenantId = "user-tenant-pending";
  const suspendedTenantId = "user-tenant-suspended";

  const flatsId = "cat-flats";
  const housesId = "cat-houses";

  const clerkenwellId = "prop-clerkenwell";
  const shoreditchId = "prop-shoreditch";
  const richmondEventId = "prop-richmond-event";
  const kensingtonId = "prop-kensington";
  const pendingLoftId = "prop-pending-loft";
  const draftId = "prop-draft";

  return {
    version: 1,
    platformFeeBps: 1000,
    users: [
      {
        id: adminId,
        email: "admin@letwell.test",
        name: "Amelia Hart",
        passwordHash,
        status: "APPROVED",
        roles: ["ADMIN"],
        phone: "020 7946 0001",
      },
      {
        id: managerId,
        email: "manager.north@letwell.test",
        name: "Noah Whitfield",
        passwordHash,
        status: "APPROVED",
        roles: ["MANAGER"],
      },
      {
        id: tenantId,
        email: "tenant.active@letwell.test",
        name: "James Okonkwo",
        passwordHash,
        status: "APPROVED",
        roles: ["TENANT"],
      },
      {
        id: dualId,
        email: "dual@letwell.test",
        name: "Jordan Ellis",
        passwordHash,
        status: "APPROVED",
        roles: ["TENANT", "MANAGER"],
      },
      {
        id: pendingManagerId,
        email: "manager.pending@letwell.test",
        name: "Priya Shah",
        passwordHash,
        status: "PENDING",
        roles: [],
      },
      {
        id: pendingTenantId,
        email: "tenant.pending@letwell.test",
        name: "Callum Reid",
        passwordHash,
        status: "PENDING",
        roles: ["TENANT"],
      },
      {
        id: suspendedTenantId,
        email: "tenant.suspended@letwell.test",
        name: "Hannah Cole",
        passwordHash,
        status: "SUSPENDED",
        roles: ["TENANT"],
      },
    ],
    managerApplications: [
      {
        id: "app-dual",
        userId: dualId,
        message: "Experienced host with two London flats.",
        status: "APPROVED",
        reviewNote: null,
        reviewedAt: now,
        createdAt: now,
      },
      {
        id: "app-pending",
        userId: pendingManagerId,
        message: "I manage two short-stay flats in Hackney and need a Letwell manager workspace.",
        status: "PENDING",
        reviewNote: null,
        reviewedAt: null,
        createdAt: now,
      },
    ],
    categories: [
      { id: flatsId, name: "Flats", slug: "flats", description: "Self-contained flats", active: true },
      { id: housesId, name: "Houses", slug: "houses", description: "Family houses", active: true },
    ],
    properties: [
      property({
        id: clerkenwellId,
        managerId,
        categoryId: flatsId,
        title: "Bright one-bed near Exmouth Market",
        description:
          "A calm Clerkenwell flat with tall windows, a renovated kitchen and a short walk to Farringdon.",
        addressLine1: "14 Northampton Road",
        city: "London",
        postcode: "EC1R 0HD",
        neighbourhood: "Clerkenwell",
        pricingUnit: "MONTHLY",
        pricePence: 215000,
        bedrooms: 1,
        bathrooms: 1,
        amenities: ["Courtyard", "Dishwasher", "Fibre broadband"],
        status: "APPROVED",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: now,
        images: [
          {
            id: "img-clerk-1",
            url: "/images/properties/clerkenwell-living.jpg",
            alt: "Sunlit living room",
            sortOrder: 0,
          },
          {
            id: "img-clerk-2",
            url: "/images/properties/clerkenwell-kitchen.jpg",
            alt: "Contemporary kitchen",
            sortOrder: 1,
          },
        ],
      }),
      property({
        id: shoreditchId,
        managerId,
        categoryId: flatsId,
        title: "Shoreditch studio loft",
        description: "Open-plan studio with exposed brick and mezzanine sleeping space.",
        addressLine1: "8 Ezra Street",
        city: "London",
        postcode: "E2 7RH",
        neighbourhood: "Shoreditch",
        pricingUnit: "NIGHTLY",
        pricePence: 14500,
        bedrooms: 0,
        bathrooms: 1,
        amenities: ["Exposed brick", "Washer dryer"],
        status: "APPROVED",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: now,
        images: [
          {
            id: "img-shore-1",
            url: "/images/properties/shoreditch-loft.jpg",
            alt: "Industrial loft",
            sortOrder: 0,
          },
        ],
      }),
      property({
        id: richmondEventId,
        managerId,
        categoryId: housesId,
        title: "Richmond riverside event house",
        description:
          "A freestanding riverside house hired as a single event space for family gatherings.",
        addressLine1: "18 Cholmondeley Walk",
        city: "London",
        postcode: "TW10 6HG",
        neighbourhood: "Richmond",
        pricingUnit: "EVENT",
        pricePence: 95000,
        bedrooms: 4,
        bathrooms: 3,
        maxGuests: 24,
        amenities: ["Event hire", "Garden terrace"],
        status: "APPROVED",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: now,
        images: [
          {
            id: "img-rich-1",
            url: "/images/properties/richmond-garden.jpg",
            alt: "Garden terrace",
            sortOrder: 0,
          },
        ],
      }),
      property({
        id: kensingtonId,
        managerId,
        categoryId: flatsId,
        title: "Kensington townhouse suite",
        description: "A boutique one-bed suite with layered textures and a dressing room.",
        addressLine1: "5 Lexham Gardens",
        city: "London",
        postcode: "W8 5JJ",
        neighbourhood: "Kensington",
        pricingUnit: "DAILY",
        pricePence: 28000,
        bedrooms: 1,
        bathrooms: 1,
        amenities: ["Dressing room", "Housekeeping"],
        status: "APPROVED",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: now,
        images: [
          {
            id: "img-ken-1",
            url: "/images/properties/kensington-living.jpg",
            alt: "Boutique living room",
            sortOrder: 0,
          },
        ],
      }),
      property({
        id: pendingLoftId,
        managerId,
        categoryId: flatsId,
        title: "Pending loft above Broadway Market",
        description: "A loft already submitted for approval for admin moderation demos.",
        addressLine1: "22 Broadway Market",
        city: "London",
        postcode: "E8 4QJ",
        neighbourhood: "Hackney",
        pricingUnit: "NIGHTLY",
        pricePence: 12000,
        bedrooms: 1,
        bathrooms: 1,
        amenities: ["Market views"],
        status: "PENDING_APPROVAL",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: null,
        images: [
          {
            id: "img-pend-1",
            url: "/images/properties/hackney-canal.jpg",
            alt: "Loft interior",
            sortOrder: 0,
          },
        ],
      }),
      property({
        id: draftId,
        managerId,
        categoryId: flatsId,
        title: "Draft studio near City Road",
        description: "A compact draft listing used to demonstrate submit-for-approval.",
        addressLine1: "3 Peerless Street",
        city: "London",
        postcode: "EC1V 9EX",
        neighbourhood: "Old Street",
        pricingUnit: "MONTHLY",
        pricePence: 165000,
        bedrooms: 0,
        bathrooms: 1,
        amenities: ["Lift"],
        status: "DRAFT",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: null,
        images: [
          {
            id: "img-draft-1",
            url: "/images/properties/islington-flat.jpg",
            alt: "Compact studio",
            sortOrder: 0,
          },
        ],
      }),
    ],
    bookings: [
      {
        id: "book-pending-shoreditch",
        propertyId: shoreditchId,
        tenantId,
        status: "PENDING",
        startDate: "2027-06-10",
        endDate: "2027-06-14",
        pricingUnit: "NIGHTLY",
        quotedPricePence: 14500 * 4,
        message: "Looking for a short work trip stay.",
        decisionNote: null,
        decidedAt: null,
        createdAt: now,
      },
      {
        id: "book-approved-clerkenwell",
        propertyId: clerkenwellId,
        tenantId,
        status: "APPROVED",
        startDate: "2027-01-01",
        endDate: "2027-04-01",
        pricingUnit: "MONTHLY",
        quotedPricePence: 215000 * 3,
        message: "Happy to move in on 1 Jan.",
        decisionNote: "Approved for seed demo",
        decidedAt: now,
        createdAt: now,
      },
    ],
    rentals: [
      {
        id: "rental-clerkenwell",
        bookingId: "book-approved-clerkenwell",
        propertyId: clerkenwellId,
        tenantId,
        status: "ACTIVE",
        startDate: "2027-01-01",
        endDate: "2027-04-01",
        pricingUnit: "MONTHLY",
        agreedPricePence: 215000 * 3,
        activatedAt: now,
      },
    ],
    invoices: [
      {
        id: "inv-overdue",
        rentalId: "rental-clerkenwell",
        status: "OVERDUE",
        periodStart: "2025-11-01",
        periodEnd: "2025-12-01",
        dueDate: "2025-11-01",
        amountPence: 215000,
        amountPaidPence: 0,
        currency: "GBP",
      },
      {
        id: "inv-due-2",
        rentalId: "rental-clerkenwell",
        status: "DUE",
        periodStart: "2027-02-01",
        periodEnd: "2027-03-01",
        dueDate: "2027-02-01",
        amountPence: 215000,
        amountPaidPence: 0,
        currency: "GBP",
      },
      {
        id: "inv-due-3",
        rentalId: "rental-clerkenwell",
        status: "DUE",
        periodStart: "2027-03-01",
        periodEnd: "2027-04-01",
        dueDate: "2027-03-01",
        amountPence: 215000,
        amountPaidPence: 0,
        currency: "GBP",
      },
    ],
    payments: [],
    earnings: [],
    workers: [
      {
        id: "worker-plumbing",
        email: "worker.plumbing@letwell.test",
        name: "Ellie Parks",
        trade: "Plumbing",
        phone: "07700 900101",
        active: true,
      },
    ],
    maintenance: [],
    notifications: [],
  };
}

export const SEED_PASSWORD = PASSWORD;
