import { hashPassword, verifyPassword } from "@/data/password";
import { getDb, newId, resetDb, updateDb } from "@/data/store";
import type {
  LocalBooking,
  LocalDb,
  LocalInvoice,
  LocalProperty,
  LocalUser,
} from "@/data/types";
import { ApiError, type AuthUser, type Role } from "@/lib/session";
import {
  buildInvoiceSchedule,
  parseBookingDate,
  quoteBookingPence,
  rangesOverlap,
} from "@/lib/local-pricing";

function toAuthUser(user: LocalUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    status: user.status,
    roles: user.roles,
    authSource: "file",
  };
}

function parseBody<T>(init: RequestInit): T {
  if (!init.body) return {} as T;
  return JSON.parse(String(init.body)) as T;
}

function requireUser(db: LocalDb, token: string | null): LocalUser {
  if (!token?.startsWith("local:")) {
    throw new ApiError(401, "Sign in required");
  }
  const userId = token.slice("local:".length);
  const user = db.users.find((item) => item.id === userId);
  if (!user) throw new ApiError(401, "Sign in required");
  return user;
}

function requireRole(user: LocalUser, ...roles: Role[]): void {
  if (!roles.some((role) => user.roles.includes(role))) {
    throw new ApiError(403, "Not allowed for this workspace");
  }
}

function publicPropertyCard(property: LocalProperty) {
  return {
    id: property.id,
    title: property.title,
    city: property.city,
    neighbourhood: property.neighbourhood,
    pricingUnit: property.pricingUnit,
    pricePence: property.pricePence,
    bedrooms: property.bedrooms,
    category: null as string | null,
    image: property.images[0] ?? null,
  };
}

function serializeBooking(db: LocalDb, booking: LocalBooking) {
  const property = db.properties.find((item) => item.id === booking.propertyId)!;
  const tenant = db.users.find((item) => item.id === booking.tenantId)!;
  const rental = db.rentals.find((item) => item.bookingId === booking.id) ?? null;
  return {
    id: booking.id,
    status: booking.status,
    startDate: booking.startDate,
    endDate: booking.endDate,
    pricingUnit: booking.pricingUnit,
    quotedPricePence: booking.quotedPricePence,
    message: booking.message,
    decisionNote: booking.decisionNote,
    decidedAt: booking.decidedAt,
    createdAt: booking.createdAt,
    property: {
      id: property.id,
      title: property.title,
      neighbourhood: property.neighbourhood,
      city: property.city,
      managerId: property.managerId,
    },
    tenant: { id: tenant.id, name: tenant.name, email: tenant.email },
    rental: rental
      ? {
          id: rental.id,
          status: rental.status,
          agreedPricePence: rental.agreedPricePence,
        }
      : null,
  };
}

function serializeInvoice(db: LocalDb, invoice: LocalInvoice) {
  const rental = db.rentals.find((item) => item.id === invoice.rentalId)!;
  const property = db.properties.find((item) => item.id === rental.propertyId)!;
  const tenant = db.users.find((item) => item.id === rental.tenantId)!;
  const payments = db.payments
    .filter((payment) => payment.invoiceId === invoice.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    id: invoice.id,
    status: invoice.status,
    periodStart: invoice.periodStart,
    periodEnd: invoice.periodEnd,
    dueDate: invoice.dueDate,
    amountPence: invoice.amountPence,
    amountPaidPence: invoice.amountPaidPence,
    outstandingPence: Math.max(0, invoice.amountPence - invoice.amountPaidPence),
    currency: invoice.currency,
    rental: {
      id: rental.id,
      property: { id: property.id, title: property.title, managerId: property.managerId },
      tenant: { id: tenant.id, name: tenant.name, email: tenant.email },
    },
    payments: payments.map((payment) => ({
      id: payment.id,
      amountPence: payment.amountPence,
      status: payment.status,
      paidAt: payment.paidAt,
      platformFeePence: payment.platformFeePence,
      feeBpsSnapshot: payment.feeBpsSnapshot,
      stripeSessionId: payment.stripeSessionId,
    })),
  };
}

function pathParts(path: string): { pathname: string; query: URLSearchParams } {
  const [pathname, search = ""] = path.split("?");
  return { pathname, query: new URLSearchParams(search) };
}

export async function localApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const token =
    new Headers(init.headers).get("Authorization")?.replace(/^Bearer\s+/i, "") ??
    localStorage.getItem("letwell_token");
  const { pathname, query } = pathParts(path);
  const db = await getDb();

  try {
    // Health
    if (method === "GET" && pathname === "/api/health") {
      return {
        ok: true,
        service: "letwell-static",
        database: "file",
        authFileMode: true,
      } as T;
    }

    if (method === "POST" && pathname === "/api/demo/reset") {
      await resetDb();
      return { ok: true } as T;
    }

    // Auth
    if (method === "POST" && pathname === "/api/auth/register") {
      const body = parseBody<{
        name: string;
        email: string;
        password: string;
        asTenant?: boolean;
        asManager?: boolean;
        managerMessage?: string;
      }>(init);
      if (!body.asTenant && !body.asManager) {
        throw new ApiError(400, "Select at least one of tenant or manager registration");
      }
      if (body.asManager && (body.managerMessage?.trim().length ?? 0) < 10) {
        throw new ApiError(400, "Manager applications require a short message");
      }
      const email = body.email.trim().toLowerCase();
      if (db.users.some((user) => user.email === email)) {
        throw new ApiError(409, "An account with that email already exists");
      }
      const passwordHash = await hashPassword(body.password);
      const roles: Role[] = [];
      if (body.asTenant) roles.push("TENANT");
      const status = body.asManager ? "PENDING" : "APPROVED";
      const userId = newId("user");
      await updateDb((draft) => {
        draft.users.push({
          id: userId,
          email,
          name: body.name.trim(),
          passwordHash,
          status,
          roles,
        });
        if (body.asManager) {
          draft.managerApplications.push({
            id: newId("app"),
            userId,
            message: body.managerMessage!.trim(),
            status: "PENDING",
            reviewNote: null,
            reviewedAt: null,
            createdAt: new Date().toISOString(),
          });
        }
      });
      const user = toAuthUser({
        id: userId,
        email,
        name: body.name.trim(),
        passwordHash,
        status,
        roles,
      });
      if (status === "APPROVED") {
        return {
          token: `local:${userId}`,
          user,
          message: "Registration complete. You are signed in.",
        } as T;
      }
      return {
        user,
        message:
          "Registration received. An administrator must approve your manager application before you can open a workspace.",
      } as T;
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      const body = parseBody<{ email: string; password: string }>(init);
      const user = db.users.find((item) => item.email === body.email.trim().toLowerCase());
      if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
        throw new ApiError(401, "Invalid email or password");
      }
      return { token: `local:${user.id}`, user: toAuthUser(user) } as T;
    }

    if (method === "POST" && pathname === "/api/auth/forgot-password") {
      const body = parseBody<{ email: string; newPassword: string }>(init);
      const email = body.email.trim().toLowerCase();
      const user = db.users.find((item) => item.email === email);
      if (!user) {
        // Same message either way for a calm demo UX.
        return {
          message: "If that account exists, the password has been updated. You can sign in now.",
        } as T;
      }
      if ((body.newPassword?.length ?? 0) < 8) {
        throw new ApiError(400, "Password must be at least 8 characters");
      }
      const passwordHash = await hashPassword(body.newPassword);
      await updateDb((draft) => {
        const target = draft.users.find((item) => item.id === user.id);
        if (target) target.passwordHash = passwordHash;
      });
      return {
        message: "If that account exists, the password has been updated. You can sign in now.",
      } as T;
    }

    if (method === "GET" && pathname === "/api/auth/me") {
      const user = requireUser(db, token);
      return { user: toAuthUser(user) } as T;
    }

    // Categories + public properties
    if (method === "GET" && pathname === "/api/categories") {
      return { items: db.categories.filter((item) => item.active) } as T;
    }

    if (method === "GET" && pathname === "/api/properties") {
      let items = db.properties.filter((property) => {
        if (property.status !== "APPROVED") return false;
        const manager = db.users.find((user) => user.id === property.managerId);
        return manager?.status === "APPROVED";
      });
      const location = query.get("location");
      const pricingUnit = query.get("pricingUnit");
      const category = query.get("category");
      const minPrice = query.get("minPrice");
      const maxPrice = query.get("maxPrice");
      const sort = query.get("sort") ?? "newest";
      if (location) {
        const needle = location.toLowerCase();
        items = items.filter(
          (property) =>
            property.city.toLowerCase().includes(needle) ||
            property.neighbourhood.toLowerCase().includes(needle) ||
            property.postcode.toLowerCase().includes(needle),
        );
      }
      if (pricingUnit) items = items.filter((property) => property.pricingUnit === pricingUnit);
      if (category) {
        const match = db.categories.find((item) => item.slug === category);
        if (match) items = items.filter((property) => property.categoryId === match.id);
      }
      if (minPrice) items = items.filter((property) => property.pricePence >= Math.round(Number(minPrice) * 100));
      if (maxPrice) items = items.filter((property) => property.pricePence <= Math.round(Number(maxPrice) * 100));
      items = [...items].sort((a, b) => {
        if (sort === "price_asc") return a.pricePence - b.pricePence;
        if (sort === "price_desc") return b.pricePence - a.pricePence;
        return b.createdAt.localeCompare(a.createdAt);
      });
      return {
        items: items.map((property) => {
          const card = publicPropertyCard(property);
          const cat = db.categories.find((item) => item.id === property.categoryId);
          card.category = cat?.name ?? null;
          return card;
        }),
      } as T;
    }

    const propertyMatch = pathname.match(/^\/api\/properties\/([^/]+)$/);
    if (method === "GET" && propertyMatch) {
      const property = db.properties.find((item) => item.id === propertyMatch[1]);
      if (!property || property.status !== "APPROVED") throw new ApiError(404, "Property not found");
      return {
        id: property.id,
        title: property.title,
        description: property.description,
        neighbourhood: property.neighbourhood,
        city: property.city,
        postcode: property.postcode,
        addressLine1: property.addressLine1,
        pricingUnit: property.pricingUnit,
        pricePence: property.pricePence,
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        amenities: property.amenities,
        images: property.images,
      } as T;
    }

    // Dashboard / overview
    if (method === "GET" && pathname === "/api/me/dashboard") {
      const user = requireUser(db, token);
      const payload: Record<string, unknown> = { user: toAuthUser(user), nextActions: [] as string[] };
      if (user.roles.includes("TENANT")) {
        const bookingCount = db.bookings.filter((item) => item.tenantId === user.id).length;
        const rentalCount = db.rentals.filter((item) => item.tenantId === user.id && item.status === "ACTIVE").length;
        const rentalIds = db.rentals.filter((item) => item.tenantId === user.id).map((item) => item.id);
        const nextInvoice =
          db.invoices
            .filter(
              (invoice) =>
                rentalIds.includes(invoice.rentalId) &&
                ["DUE", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) &&
                invoice.amountPaidPence < invoice.amountPence,
            )
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0] ?? null;
        const propertyTitle = nextInvoice
          ? db.properties.find(
              (property) =>
                property.id === db.rentals.find((rental) => rental.id === nextInvoice.rentalId)?.propertyId,
            )?.title ?? "Home"
          : null;
        payload.tenant = {
          bookingCount,
          rentalCount,
          nextInvoice: nextInvoice
            ? {
                id: nextInvoice.id,
                status: nextInvoice.status,
                dueDate: nextInvoice.dueDate,
                amountPence: nextInvoice.amountPence,
                outstandingPence: nextInvoice.amountPence - nextInvoice.amountPaidPence,
                propertyTitle,
              }
            : null,
        };
        (payload.nextActions as string[]).push(
          nextInvoice ? "Pay your next invoice" : rentalCount > 0 ? "Review your active rental and invoices" : "Browse homes and request a booking",
        );
      }
      if (user.roles.includes("MANAGER")) {
        const propertyCount = db.properties.filter((item) => item.managerId === user.id).length;
        const pendingBookings = db.bookings.filter((booking) => {
          if (booking.status !== "PENDING") return false;
          const property = db.properties.find((item) => item.id === booking.propertyId);
          return property?.managerId === user.id;
        }).length;
        payload.manager = { propertyCount, pendingBookings };
        (payload.nextActions as string[]).push(
          pendingBookings > 0 ? "Review pending booking requests" : "Add or submit a property for approval",
        );
      }
      if (user.roles.includes("ADMIN")) {
        payload.admin = {
          pendingManagers: db.managerApplications.filter((item) => item.status === "PENDING").length,
          pendingProperties: db.properties.filter((item) => item.status === "PENDING_APPROVAL").length,
        };
        (payload.nextActions as string[]).push("Review manager applications and property submissions");
      }
      return payload as T;
    }

    if (method === "GET" && pathname === "/api/admin/overview") {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      return {
        users: db.users.length,
        approvedProperties: db.properties.filter((item) => item.status === "APPROVED").length,
        pendingManagers: db.managerApplications.filter((item) => item.status === "PENDING").length,
        activeManagers: db.users.filter((item) => item.roles.includes("MANAGER")).length,
        platformFeesPence: db.earnings.reduce((sum, row) => sum + row.feePence, 0),
      } as T;
    }

    // Manager properties
    if (method === "GET" && pathname === "/api/manager/properties") {
      const user = requireUser(db, token);
      requireRole(user, "MANAGER", "ADMIN");
      const items = db.properties
        .filter((property) => (user.roles.includes("ADMIN") ? true : property.managerId === user.id))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { items } as T;
    }

    if (method === "POST" && pathname === "/api/manager/properties") {
      const user = requireUser(db, token);
      requireRole(user, "MANAGER");
      if (user.status !== "APPROVED") throw new ApiError(403, "Manager account must be approved");
      const body = parseBody<{
        title: string;
        description: string;
        addressLine1: string;
        city: string;
        postcode: string;
        neighbourhood: string;
        pricingUnit: LocalProperty["pricingUnit"];
        pricePence: number;
        bedrooms: number;
        bathrooms: number;
        categorySlug?: string;
        amenities?: string[];
        images: Array<{ url: string; alt: string; sortOrder?: number }>;
        submitForApproval?: boolean;
      }>(init);
      const category = body.categorySlug
        ? db.categories.find((item) => item.slug === body.categorySlug)
        : null;
      const propertyId = newId("prop");
      const createdAt = new Date().toISOString();
      const property: LocalProperty = {
        id: propertyId,
        managerId: user.id,
        categoryId: category?.id ?? null,
        title: body.title.trim(),
        description: body.description.trim(),
        addressLine1: body.addressLine1.trim(),
        city: body.city.trim(),
        postcode: body.postcode.trim(),
        neighbourhood: body.neighbourhood.trim(),
        country: "United Kingdom",
        pricingUnit: body.pricingUnit,
        pricePence: body.pricePence,
        bedrooms: body.bedrooms,
        bathrooms: body.bathrooms,
        amenities: body.amenities ?? [],
        status: body.submitForApproval ? "PENDING_APPROVAL" : "DRAFT",
        rejectionReason: null,
        suspensionReason: null,
        approvedAt: null,
        createdAt,
        updatedAt: createdAt,
        images: (body.images ?? []).map((image, index) => ({
          id: newId("img"),
          url: image.url,
          alt: image.alt,
          sortOrder: image.sortOrder ?? index,
        })),
      };
      await updateDb((draft) => {
        draft.properties.push(property);
      });
      return { property } as T;
    }

    const submitMatch = pathname.match(/^\/api\/manager\/properties\/([^/]+)\/submit$/);
    if (method === "POST" && submitMatch) {
      const user = requireUser(db, token);
      requireRole(user, "MANAGER");
      let updated: LocalProperty | null = null;
      await updateDb((draft) => {
        const property = draft.properties.find((item) => item.id === submitMatch[1]);
        if (!property || property.managerId !== user.id) throw new ApiError(404, "Property not found");
        if (property.status !== "DRAFT" && property.status !== "REJECTED") {
          throw new ApiError(409, `Property cannot be submitted from status ${property.status}`);
        }
        if (property.images.length === 0) throw new ApiError(400, "Add at least one photo before submitting");
        property.status = "PENDING_APPROVAL";
        property.rejectionReason = null;
        property.updatedAt = new Date().toISOString();
        updated = property;
      });
      return { property: updated } as T;
    }

    // Admin moderation
    if (method === "GET" && pathname === "/api/admin/manager-applications") {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      return {
        items: db.managerApplications
          .map((application) => {
            const applicant = db.users.find((item) => item.id === application.userId)!;
            return {
              id: application.id,
              status: application.status,
              message: application.message,
              reviewNote: application.reviewNote,
              reviewedAt: application.reviewedAt,
              createdAt: application.createdAt,
              user: {
                id: applicant.id,
                name: applicant.name,
                email: applicant.email,
                status: applicant.status,
              },
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      } as T;
    }

    const appDecision = pathname.match(/^\/api\/admin\/manager-applications\/([^/]+)\/(approve|reject)$/);
    if (method === "POST" && appDecision) {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      const [, applicationId, action] = appDecision;
      let result: unknown = null;
      await updateDb((draft) => {
        const application = draft.managerApplications.find((item) => item.id === applicationId);
        if (!application) throw new ApiError(404, "Manager application not found");
        if (application.status !== "PENDING") {
          throw new ApiError(409, `Application cannot be ${action}d from status ${application.status}`);
        }
        application.status = action === "approve" ? "APPROVED" : "REJECTED";
        application.reviewedAt = new Date().toISOString();
        const applicant = draft.users.find((item) => item.id === application.userId)!;
        if (action === "approve") {
          if (!applicant.roles.includes("MANAGER")) applicant.roles.push("MANAGER");
          if (applicant.status === "PENDING") applicant.status = "APPROVED";
        } else if (applicant.status === "PENDING" && !applicant.roles.includes("TENANT")) {
          applicant.status = "REJECTED";
        }
        result = {
          application: {
            id: application.id,
            status: application.status,
            message: application.message,
            reviewNote: application.reviewNote,
            reviewedAt: application.reviewedAt,
            user: {
              id: applicant.id,
              name: applicant.name,
              email: applicant.email,
              status: applicant.status,
            },
          },
        };
      });
      return result as T;
    }

    const propertyDecision = pathname.match(/^\/api\/admin\/properties\/([^/]+)\/(approve|reject|suspend)$/);
    if (method === "POST" && propertyDecision) {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      const [, propertyId, action] = propertyDecision;
      let propertyOut: LocalProperty | null = null;
      await updateDb((draft) => {
        const property = draft.properties.find((item) => item.id === propertyId);
        if (!property) throw new ApiError(404, "Property not found");
        if (action === "approve") {
          if (property.status !== "PENDING_APPROVAL" && property.status !== "SUSPENDED") {
            throw new ApiError(409, `Property cannot be approved from status ${property.status}`);
          }
          property.status = "APPROVED";
          property.approvedAt = new Date().toISOString();
          property.rejectionReason = null;
          property.suspensionReason = null;
        } else if (action === "reject") {
          if (property.status !== "PENDING_APPROVAL") {
            throw new ApiError(409, `Property cannot be rejected from status ${property.status}`);
          }
          property.status = "REJECTED";
        } else {
          if (property.status !== "APPROVED") {
            throw new ApiError(409, `Property cannot be suspended from status ${property.status}`);
          }
          property.status = "SUSPENDED";
          property.suspensionReason = "Suspended by admin";
        }
        property.updatedAt = new Date().toISOString();
        propertyOut = property;
      });
      return { property: propertyOut } as T;
    }

    // Bookings
    if (method === "POST" && pathname === "/api/bookings/quote") {
      const body = parseBody<{ propertyId: string; startDate: string; endDate: string }>(init);
      const property = db.properties.find((item) => item.id === body.propertyId);
      if (!property || property.status !== "APPROVED") throw new ApiError(404, "Property not available");
      const startDate = parseBookingDate(body.startDate, "startDate");
      const endDate = parseBookingDate(body.endDate, "endDate");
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
        ...quote,
        invoiceSchedule: schedule,
      } as T;
    }

    if (method === "POST" && pathname === "/api/bookings") {
      const user = requireUser(db, token);
      requireRole(user, "TENANT");
      if (user.status !== "APPROVED") throw new ApiError(403, "Approved tenant account required");
      const body = parseBody<{
        propertyId: string;
        startDate: string;
        endDate: string;
        message?: string;
      }>(init);
      const property = db.properties.find((item) => item.id === body.propertyId);
      if (!property || property.status !== "APPROVED") {
        throw new ApiError(400, "Property not available for booking");
      }
      const startDate = parseBookingDate(body.startDate, "startDate");
      const endDate = parseBookingDate(body.endDate, "endDate");
      const quote = quoteBookingPence({
        pricingUnit: property.pricingUnit,
        unitPricePence: property.pricePence,
        startDate,
        endDate,
      });
      const conflict = db.bookings.find(
        (booking) =>
          booking.propertyId === property.id &&
          booking.status === "APPROVED" &&
          rangesOverlap(booking.startDate, booking.endDate, body.startDate, body.endDate),
      );
      if (conflict) {
        throw new ApiError(409, "This property already has an approved booking for those dates", {
          conflicts: [conflict],
        });
      }
      const booking: LocalBooking = {
        id: newId("book"),
        propertyId: property.id,
        tenantId: user.id,
        status: "PENDING",
        startDate: body.startDate,
        endDate: body.endDate,
        pricingUnit: property.pricingUnit,
        quotedPricePence: quote.quotedPricePence,
        message: body.message?.trim() || null,
        decisionNote: null,
        decidedAt: null,
        createdAt: new Date().toISOString(),
      };
      await updateDb((draft) => {
        draft.bookings.push(booking);
      });
      const fresh = await getDb();
      return { booking: serializeBooking(fresh, booking), quote } as T;
    }

    if (method === "GET" && pathname === "/api/bookings") {
      const user = requireUser(db, token);
      const scope = query.get("scope") ?? (user.roles.includes("MANAGER") ? "manager" : "tenant");
      let items = db.bookings;
      if (scope === "manager") {
        requireRole(user, "MANAGER", "ADMIN");
        items = items.filter((booking) => {
          const property = db.properties.find((item) => item.id === booking.propertyId);
          return user.roles.includes("ADMIN") || property?.managerId === user.id;
        });
      } else {
        requireRole(user, "TENANT", "ADMIN");
        items = user.roles.includes("ADMIN") ? items : items.filter((booking) => booking.tenantId === user.id);
      }
      return {
        items: items
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((booking) => serializeBooking(db, booking)),
      } as T;
    }

    const bookingAction = pathname.match(/^\/api\/bookings\/([^/]+)\/(approve|reject)$/);
    if (method === "POST" && bookingAction) {
      const user = requireUser(db, token);
      requireRole(user, "MANAGER", "ADMIN");
      const [, bookingId, action] = bookingAction;
      if (action === "reject") {
        let bookingOut: LocalBooking | null = null;
        await updateDb((draft) => {
          const booking = draft.bookings.find((item) => item.id === bookingId);
          if (!booking) throw new ApiError(404, "Booking not found");
          const property = draft.properties.find((item) => item.id === booking.propertyId);
          if (!user.roles.includes("ADMIN") && property?.managerId !== user.id) {
            throw new ApiError(403, "Not allowed");
          }
          if (booking.status !== "PENDING") {
            throw new ApiError(409, `Booking cannot be rejected from status ${booking.status}`);
          }
          booking.status = "REJECTED";
          booking.decidedAt = new Date().toISOString();
          bookingOut = booking;
        });
        const fresh = await getDb();
        return { booking: serializeBooking(fresh, bookingOut!) } as T;
      }

      let created = false;
      await updateDb((draft) => {
        const booking = draft.bookings.find((item) => item.id === bookingId);
        if (!booking) throw new ApiError(404, "Booking not found");
        const property = draft.properties.find((item) => item.id === booking.propertyId);
        if (!user.roles.includes("ADMIN") && property?.managerId !== user.id) {
          throw new ApiError(403, "Not allowed");
        }
        const existing = draft.rentals.find((item) => item.bookingId === booking.id);
        if (booking.status === "APPROVED" && existing) {
          created = false;
          return;
        }
        if (booking.status !== "PENDING") {
          throw new ApiError(409, `Booking cannot be approved from status ${booking.status}`);
        }
        const conflict = draft.bookings.find(
          (other) =>
            other.id !== booking.id &&
            other.propertyId === booking.propertyId &&
            other.status === "APPROVED" &&
            rangesOverlap(other.startDate, other.endDate, booking.startDate, booking.endDate),
        );
        if (conflict) {
          throw new ApiError(409, "This property already has an approved booking for those dates");
        }
        booking.status = "APPROVED";
        booking.decidedAt = new Date().toISOString();
        const rentalId = newId("rental");
        draft.rentals.push({
          id: rentalId,
          bookingId: booking.id,
          propertyId: booking.propertyId,
          tenantId: booking.tenantId,
          status: "ACTIVE",
          startDate: booking.startDate,
          endDate: booking.endDate,
          pricingUnit: booking.pricingUnit,
          agreedPricePence: booking.quotedPricePence,
          activatedAt: new Date().toISOString(),
        });
        const schedule = buildInvoiceSchedule({
          pricingUnit: booking.pricingUnit,
          unitPricePence: property!.pricePence,
          startDate: parseBookingDate(booking.startDate, "startDate"),
          endDate: parseBookingDate(booking.endDate, "endDate"),
        });
        for (const period of schedule) {
          draft.invoices.push({
            id: newId("inv"),
            rentalId,
            status: "DUE",
            periodStart: period.periodStart,
            periodEnd: period.periodEnd,
            dueDate: period.dueDate,
            amountPence: period.amountPence,
            amountPaidPence: 0,
            currency: "GBP",
          });
        }
        created = true;
      });
      const fresh = await getDb();
      const booking = fresh.bookings.find((item) => item.id === bookingId)!;
      return { booking: serializeBooking(fresh, booking), created } as T;
    }

    // Rentals
    if (method === "GET" && pathname === "/api/rentals") {
      const user = requireUser(db, token);
      let items = db.rentals;
      if (user.roles.includes("ADMIN")) {
        // all
      } else if (user.roles.includes("MANAGER") && user.roles.includes("TENANT")) {
        items = items.filter((rental) => {
          const property = db.properties.find((item) => item.id === rental.propertyId);
          return rental.tenantId === user.id || property?.managerId === user.id;
        });
      } else if (user.roles.includes("MANAGER")) {
        items = items.filter((rental) => {
          const property = db.properties.find((item) => item.id === rental.propertyId);
          return property?.managerId === user.id;
        });
      } else {
        items = items.filter((rental) => rental.tenantId === user.id);
      }
      return {
        items: items.map((rental) => {
          const property = db.properties.find((item) => item.id === rental.propertyId)!;
          const booking = db.bookings.find((item) => item.id === rental.bookingId)!;
          const invoices = db.invoices.filter((invoice) => invoice.rentalId === rental.id);
          return {
            id: rental.id,
            status: rental.status,
            startDate: rental.startDate,
            endDate: rental.endDate,
            pricingUnit: rental.pricingUnit,
            agreedPricePence: rental.agreedPricePence,
            activatedAt: rental.activatedAt,
            property: {
              id: property.id,
              title: property.title,
              neighbourhood: property.neighbourhood,
              city: property.city,
              managerId: property.managerId,
            },
            booking: { id: booking.id, status: booking.status },
            invoices,
          };
        }),
      } as T;
    }

    // Invoices + payments
    if (method === "GET" && pathname === "/api/invoices") {
      const user = requireUser(db, token);
      const items = db.invoices.filter((invoice) => {
        const rental = db.rentals.find((item) => item.id === invoice.rentalId);
        if (!rental) return false;
        const property = db.properties.find((item) => item.id === rental.propertyId);
        if (user.roles.includes("ADMIN")) return true;
        if (user.roles.includes("MANAGER") && property?.managerId === user.id) return true;
        return rental.tenantId === user.id;
      });
      return {
        items: items
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
          .map((invoice) => serializeInvoice(db, invoice)),
      } as T;
    }

    const invoiceMatch = pathname.match(/^\/api\/invoices\/([^/]+)$/);
    if (method === "GET" && invoiceMatch) {
      const user = requireUser(db, token);
      const invoice = db.invoices.find((item) => item.id === invoiceMatch[1]);
      if (!invoice) throw new ApiError(404, "Invoice not found");
      const serialized = serializeInvoice(db, invoice);
      const allowed =
        user.roles.includes("ADMIN") ||
        serialized.rental.tenant.id === user.id ||
        serialized.rental.property.managerId === user.id;
      if (!allowed) throw new ApiError(403, "Not allowed to view this invoice");
      return { invoice: serialized } as T;
    }

    const checkoutMatch = pathname.match(/^\/api\/invoices\/([^/]+)\/checkout$/);
    if (method === "POST" && checkoutMatch) {
      const user = requireUser(db, token);
      requireRole(user, "TENANT");
      const body = parseBody<{ mode: "full" | "instalment"; instalmentPence?: number }>(init);
      const invoice = db.invoices.find((item) => item.id === checkoutMatch[1]);
      if (!invoice) throw new ApiError(404, "Invoice not found");
      const rental = db.rentals.find((item) => item.id === invoice.rentalId);
      if (!rental || rental.tenantId !== user.id) throw new ApiError(403, "Only the invoice tenant can start Checkout");
      const outstanding = invoice.amountPence - invoice.amountPaidPence;
      if (outstanding <= 0 || invoice.status === "PAID" || invoice.status === "VOID") {
        throw new ApiError(409, "Invoice has no outstanding balance");
      }
      let charge = outstanding;
      if (body.mode === "instalment") {
        if (!body.instalmentPence) throw new ApiError(400, "instalmentPence is required for instalment mode");
        if (body.instalmentPence > outstanding) {
          throw new ApiError(400, "Instalment cannot exceed the outstanding balance");
        }
        charge = body.instalmentPence;
      }
      const feeBps = db.platformFeeBps;
      const platformFeePence = Math.round((charge * feeBps) / 10_000);
      const paymentId = newId("pay");
      const sessionId = `local_sess_${paymentId}`;
      await updateDb((draft) => {
        draft.payments.push({
          id: paymentId,
          invoiceId: invoice.id,
          amountPence: charge,
          currency: invoice.currency,
          status: "REQUIRES_ACTION",
          platformFeePence,
          feeBpsSnapshot: feeBps,
          stripeSessionId: sessionId,
          paidAt: null,
          createdAt: new Date().toISOString(),
        });
      });
      return {
        checkoutUrl: `/app/tenant/invoices/${invoice.id}?checkout=success&session_id=${sessionId}`,
        paymentId,
        sessionId,
        amountPence: charge,
      } as T;
    }

    if (method === "GET" && pathname === "/api/payments/checkout-status") {
      const user = requireUser(db, token);
      const sessionId = query.get("session_id");
      if (!sessionId) throw new ApiError(400, "session_id required");
      const payment = db.payments.find((item) => item.stripeSessionId === sessionId);
      if (!payment) throw new ApiError(404, "Checkout session not found");
      const invoice = db.invoices.find((item) => item.id === payment.invoiceId)!;
      const rental = db.rentals.find((item) => item.id === invoice.rentalId)!;
      if (rental.tenantId !== user.id && !user.roles.includes("ADMIN")) {
        throw new ApiError(403, "Not allowed");
      }
      if (payment.status === "CANCELLED") {
        return { status: "cancelled", paymentId: payment.id, invoiceId: payment.invoiceId } as T;
      }
      if (payment.status === "SUCCEEDED") {
        return { status: "paid", paymentId: payment.id, invoiceId: payment.invoiceId } as T;
      }
      // Simulate successful local payment on first success poll.
      await updateDb((draft) => {
        const pay = draft.payments.find((item) => item.id === payment.id)!;
        if (pay.status === "SUCCEEDED") return;
        const inv = draft.invoices.find((item) => item.id === pay.invoiceId)!;
        const nextPaid = inv.amountPaidPence + pay.amountPence;
        pay.status = "SUCCEEDED";
        pay.paidAt = new Date().toISOString();
        inv.amountPaidPence = nextPaid;
        inv.status = nextPaid >= inv.amountPence ? "PAID" : "PARTIALLY_PAID";
        const rentalRow = draft.rentals.find((item) => item.id === inv.rentalId)!;
        const property = draft.properties.find((item) => item.id === rentalRow.propertyId)!;
        if (!draft.earnings.some((row) => row.paymentId === pay.id)) {
          draft.earnings.push({
            id: newId("earn"),
            paymentId: pay.id,
            managerId: property.managerId,
            grossPence: pay.amountPence,
            feePence: pay.platformFeePence,
            netPence: pay.amountPence - pay.platformFeePence,
            feeBpsSnapshot: pay.feeBpsSnapshot,
            createdAt: new Date().toISOString(),
          });
        }
      });
      return { status: "paid", paymentId: payment.id, invoiceId: payment.invoiceId } as T;
    }

    if (method === "POST" && pathname === "/api/payments/checkout-cancel") {
      const user = requireUser(db, token);
      const body = parseBody<{ sessionId: string }>(init);
      await updateDb((draft) => {
        const payment = draft.payments.find((item) => item.stripeSessionId === body.sessionId);
        if (!payment) throw new ApiError(404, "Checkout session not found");
        const invoice = draft.invoices.find((item) => item.id === payment.invoiceId)!;
        const rental = draft.rentals.find((item) => item.id === invoice.rentalId)!;
        if (rental.tenantId !== user.id) throw new ApiError(403, "Not allowed");
        if (payment.status !== "SUCCEEDED") payment.status = "CANCELLED";
      });
      return { ok: true } as T;
    }

    if (method === "GET" && pathname === "/api/earnings") {
      const user = requireUser(db, token);
      requireRole(user, "MANAGER", "ADMIN");
      const items = db.earnings.filter((row) =>
        user.roles.includes("ADMIN") ? true : row.managerId === user.id,
      );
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
        items: items.map((row) => {
          const payment = db.payments.find((item) => item.id === row.paymentId)!;
          const invoice = db.invoices.find((item) => item.id === payment.invoiceId)!;
          const rental = db.rentals.find((item) => item.id === invoice.rentalId)!;
          const property = db.properties.find((item) => item.id === rental.propertyId)!;
          return {
            id: row.id,
            paymentId: row.paymentId,
            managerId: row.managerId,
            grossPence: row.grossPence,
            feePence: row.feePence,
            netPence: row.netPence,
            feeBpsSnapshot: row.feeBpsSnapshot,
            createdAt: row.createdAt,
            propertyTitle: property.title,
            invoiceId: invoice.id,
          };
        }),
      } as T;
    }

    if (method === "POST" && pathname === "/api/invoices/reminders/overdue") {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      const today = new Date().toISOString().slice(0, 10);
      let created = 0;
      let skipped = 0;
      let scanned = 0;
      await updateDb((draft) => {
        const targets = draft.invoices.filter(
          (invoice) =>
            invoice.dueDate < today &&
            ["DUE", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) &&
            invoice.amountPaidPence < invoice.amountPence,
        );
        scanned = targets.length;
        for (const invoice of targets) {
          if (invoice.status === "DUE" || invoice.status === "PARTIALLY_PAID") {
            invoice.status = "OVERDUE";
          }
          const rental = draft.rentals.find((item) => item.id === invoice.rentalId)!;
          const existing = draft.notifications.find(
            (item) =>
              item.userId === rental.tenantId &&
              item.invoiceId === invoice.id &&
              item.title === "Overdue invoice reminder",
          );
          if (existing) {
            skipped += 1;
            continue;
          }
          draft.notifications.push({
            id: newId("note"),
            userId: rental.tenantId,
            title: "Overdue invoice reminder",
            body: `Invoice ${invoice.id.slice(0, 8)} is overdue. Outstanding balance remains unpaid.`,
            invoiceId: invoice.id,
            requestId: null,
            readAt: null,
            createdAt: new Date().toISOString(),
          });
          created += 1;
        }
      });
      return { created, skipped, scanned } as T;
    }

    if (method === "GET" && pathname === "/api/notifications") {
      const user = requireUser(db, token);
      return {
        items: db.notifications
          .filter((item) => item.userId === user.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      } as T;
    }

    // Maintenance
    if (method === "GET" && pathname === "/api/workers") {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN", "MANAGER");
      return { items: db.workers.filter((item) => item.active) } as T;
    }

    if (method === "GET" && pathname === "/api/maintenance") {
      const user = requireUser(db, token);
      let items = db.maintenance;
      if (user.roles.includes("ADMIN")) {
        // all
      } else if (user.roles.includes("MANAGER")) {
        items = items.filter((item) => {
          const property = db.properties.find((row) => row.id === item.propertyId);
          return property?.managerId === user.id;
        });
      } else {
        items = items.filter((item) => item.tenantId === user.id);
      }
      return {
        items: items
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((item) => ({
            ...item,
            worker: db.workers.find((worker) => worker.id === item.workerId) ?? null,
            property: db.properties.find((property) => property.id === item.propertyId) ?? null,
          })),
      } as T;
    }

    if (method === "POST" && pathname === "/api/maintenance") {
      const user = requireUser(db, token);
      requireRole(user, "TENANT");
      const body = parseBody<{
        rentalId: string;
        title: string;
        description: string;
        category: string;
        urgency: string;
      }>(init);
      const rental = db.rentals.find((item) => item.id === body.rentalId && item.tenantId === user.id);
      if (!rental || rental.status !== "ACTIVE") throw new ApiError(400, "Active rental required");
      const requestId = newId("maint");
      const createdAt = new Date().toISOString();
      await updateDb((draft) => {
        draft.maintenance.push({
          id: requestId,
          rentalId: rental.id,
          propertyId: rental.propertyId,
          tenantId: user.id,
          title: body.title.trim(),
          description: body.description.trim(),
          category: body.category,
          urgency: body.urgency,
          status: "SUBMITTED",
          workerId: null,
          createdAt,
          history: [
            {
              id: newId("hist"),
              status: "SUBMITTED",
              note: "Request raised",
              actorId: user.id,
              actorName: user.name,
              createdAt,
            },
          ],
        });
      });
      const fresh = await getDb();
      return { request: fresh.maintenance.find((item) => item.id === requestId) } as T;
    }

    const assignMatch = pathname.match(/^\/api\/maintenance\/([^/]+)\/assign$/);
    if (method === "POST" && assignMatch) {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      const body = parseBody<{ workerId: string }>(init);
      await updateDb((draft) => {
        const request = draft.maintenance.find((item) => item.id === assignMatch[1]);
        if (!request) throw new ApiError(404, "Request not found");
        if (request.status !== "SUBMITTED") {
          throw new ApiError(409, `Cannot assign from status ${request.status}`);
        }
        const worker = draft.workers.find((item) => item.id === body.workerId && item.active);
        if (!worker) throw new ApiError(400, "Worker not found");
        request.status = "ASSIGNED";
        request.workerId = worker.id;
        request.history.push({
          id: newId("hist"),
          status: "ASSIGNED",
          note: `Assigned to ${worker.name}`,
          actorId: user.id,
          actorName: user.name,
          createdAt: new Date().toISOString(),
        });
      });
      const fresh = await getDb();
      return { request: fresh.maintenance.find((item) => item.id === assignMatch[1]) } as T;
    }

    const statusMatch = pathname.match(/^\/api\/maintenance\/([^/]+)\/status$/);
    if (method === "POST" && statusMatch) {
      const user = requireUser(db, token);
      requireRole(user, "ADMIN");
      const body = parseBody<{ status: "IN_PROGRESS" | "RESOLVED"; note?: string }>(init);
      await updateDb((draft) => {
        const request = draft.maintenance.find((item) => item.id === statusMatch[1]);
        if (!request) throw new ApiError(404, "Request not found");
        const allowed =
          (request.status === "ASSIGNED" && body.status === "IN_PROGRESS") ||
          (request.status === "IN_PROGRESS" && body.status === "RESOLVED");
        if (!allowed) throw new ApiError(409, `Cannot move from ${request.status} to ${body.status}`);
        request.status = body.status;
        request.history.push({
          id: newId("hist"),
          status: body.status,
          note: body.note?.trim() || null,
          actorId: user.id,
          actorName: user.name,
          createdAt: new Date().toISOString(),
        });
      });
      const fresh = await getDb();
      return { request: fresh.maintenance.find((item) => item.id === statusMatch[1]) } as T;
    }

    throw new ApiError(404, `No local handler for ${method} ${pathname}`);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, error instanceof Error ? error.message : "Request failed");
  }
}
