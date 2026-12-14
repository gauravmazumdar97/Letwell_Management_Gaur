import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { addPropertyImagesSchema, createPropertySchema } from "../validation/moderation.js";

const propertySelect = {
  id: true,
  title: true,
  description: true,
  status: true,
  neighbourhood: true,
  city: true,
  postcode: true,
  pricingUnit: true,
  pricePence: true,
  bedrooms: true,
  bathrooms: true,
  managerId: true,
  categoryId: true,
  rejectionReason: true,
  suspensionReason: true,
  approvedAt: true,
  createdAt: true,
  images: {
    select: { id: true, url: true, alt: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
} satisfies Prisma.PropertySelect;

export async function listManagerProperties(user: AuthUser) {
  if (!user.roles.includes("MANAGER") && !user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Manager workspace required");
  }
  const items = await prisma.property.findMany({
    where: user.roles.includes("ADMIN") ? {} : { managerId: user.id },
    select: propertySelect,
    orderBy: { updatedAt: "desc" },
  });
  return { items };
}

export async function listCategories() {
  const items = await prisma.category.findMany({
    where: { active: true },
    select: { id: true, name: true, slug: true, description: true },
    orderBy: { name: "asc" },
  });
  return { items };
}

export async function createManagerProperty(
  user: AuthUser,
  input: z.infer<typeof createPropertySchema>,
) {
  if (!user.roles.includes("MANAGER")) {
    throw new HttpError(403, "Only managers can create listings");
  }
  if (user.status !== "APPROVED") {
    throw new HttpError(403, "Manager account must be approved before creating listings");
  }

  let categoryId = input.categoryId ?? null;
  if (!categoryId && input.categorySlug) {
    const category = await prisma.category.findUnique({ where: { slug: input.categorySlug } });
    if (!category || !category.active) {
      throw new HttpError(400, "Unknown or inactive category");
    }
    categoryId = category.id;
  }

  const property = await prisma.property.create({
    data: {
      managerId: user.id,
      categoryId,
      title: input.title,
      description: input.description,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2,
      city: input.city,
      postcode: input.postcode,
      neighbourhood: input.neighbourhood,
      country: input.country ?? "United Kingdom",
      pricingUnit: input.pricingUnit,
      pricePence: input.pricePence,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      maxGuests: input.maxGuests,
      amenitiesJson: JSON.stringify(input.amenities),
      status: input.submitForApproval ? "PENDING_APPROVAL" : "DRAFT",
      images: {
        create: input.images.map((image, index) => ({
          url: image.url,
          alt: image.alt,
          sortOrder: image.sortOrder ?? index,
          storage: image.url.startsWith("/images/") ? "local" : "remote",
        })),
      },
    },
    select: propertySelect,
  });

  return { property };
}

export async function addManagerPropertyImages(
  user: AuthUser,
  propertyId: string,
  input: z.infer<typeof addPropertyImagesSchema>,
) {
  if (!user.roles.includes("MANAGER")) {
    throw new HttpError(403, "Only managers can add listing photos");
  }
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: { images: { select: { sortOrder: true }, orderBy: { sortOrder: "desc" }, take: 1 } },
  });
  if (!property || property.managerId !== user.id) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status === "SUSPENDED") {
    throw new HttpError(409, "Cannot add photos to a suspended listing");
  }

  const startOrder = (property.images[0]?.sortOrder ?? -1) + 1;
  await prisma.propertyImage.createMany({
    data: input.images.map((image, index) => ({
      propertyId: property.id,
      url: image.url,
      alt: image.alt,
      sortOrder: image.sortOrder ?? startOrder + index,
      storage: image.url.startsWith("/images/") ? "local" : "remote",
    })),
  });

  const updated = await prisma.property.findUniqueOrThrow({
    where: { id: property.id },
    select: propertySelect,
  });
  return { property: updated };
}

export async function submitPropertyForApproval(user: AuthUser, propertyId: string) {
  if (!user.roles.includes("MANAGER")) {
    throw new HttpError(403, "Only managers can submit listings");
  }
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: { images: { select: { id: true }, take: 1 } },
  });
  if (!property || property.managerId !== user.id) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status !== "DRAFT" && property.status !== "REJECTED") {
    throw new HttpError(409, `Property cannot be submitted from status ${property.status}`);
  }
  if (property.images.length === 0) {
    throw new HttpError(400, "Add at least one photo before submitting for approval");
  }
  const updated = await prisma.property.update({
    where: { id: property.id },
    data: {
      status: "PENDING_APPROVAL",
      rejectionReason: null,
      suspensionReason: null,
    },
    select: propertySelect,
  });
  return { property: updated };
}

export async function approveProperty(user: AuthUser, propertyId: string) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can approve listings");
  }
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status !== "PENDING_APPROVAL" && property.status !== "SUSPENDED") {
    throw new HttpError(409, `Property cannot be approved from status ${property.status}`);
  }
  const updated = await prisma.property.update({
    where: { id: property.id },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      rejectionReason: null,
      suspensionReason: null,
    },
    select: propertySelect,
  });
  return { property: updated };
}

export async function rejectProperty(
  user: AuthUser,
  propertyId: string,
  input: { reason?: string },
) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can reject listings");
  }
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status !== "PENDING_APPROVAL") {
    throw new HttpError(409, `Property cannot be rejected from status ${property.status}`);
  }
  const updated = await prisma.property.update({
    where: { id: property.id },
    data: {
      status: "REJECTED",
      rejectionReason: input.reason?.trim() || null,
    },
    select: propertySelect,
  });
  return { property: updated };
}

export async function suspendProperty(
  user: AuthUser,
  propertyId: string,
  input: { reason?: string },
) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can suspend listings");
  }
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status !== "APPROVED") {
    throw new HttpError(409, `Property cannot be suspended from status ${property.status}`);
  }
  const updated = await prisma.property.update({
    where: { id: property.id },
    data: {
      status: "SUSPENDED",
      suspensionReason: input.reason?.trim() || null,
    },
    select: propertySelect,
  });
  return { property: updated };
}

export async function listManagerApplications(user: AuthUser) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can review manager applications");
  }
  const items = await prisma.managerApplication.findMany({
    include: {
      user: { select: { id: true, name: true, email: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return {
    items: items.map((item) => ({
      id: item.id,
      status: item.status,
      message: item.message,
      reviewNote: item.reviewNote,
      reviewedAt: item.reviewedAt?.toISOString() ?? null,
      createdAt: item.createdAt.toISOString(),
      user: item.user,
    })),
  };
}

export async function approveManagerApplication(user: AuthUser, applicationId: string) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can approve manager applications");
  }

  const result = await prisma.$transaction(async (tx) => {
    const application = await tx.managerApplication.findUnique({
      where: { id: applicationId },
      include: { user: { include: { roles: true } } },
    });
    if (!application) {
      throw new HttpError(404, "Manager application not found");
    }
    if (application.status === "APPROVED") {
      return application;
    }
    if (application.status !== "PENDING") {
      throw new HttpError(409, `Application cannot be approved from status ${application.status}`);
    }

    await tx.managerApplication.update({
      where: { id: application.id },
      data: {
        status: "APPROVED",
        reviewedAt: new Date(),
        reviewedById: user.id,
      },
    });

    if (!application.user.roles.some((role) => role.role === "MANAGER")) {
      await tx.userRole.create({
        data: { userId: application.userId, role: "MANAGER" },
      });
    }

    if (application.user.status === "PENDING") {
      await tx.user.update({
        where: { id: application.userId },
        data: { status: "APPROVED" },
      });
    }

    return tx.managerApplication.findUniqueOrThrow({
      where: { id: application.id },
      include: { user: { select: { id: true, name: true, email: true, status: true } } },
    });
  });

  return {
    application: {
      id: result.id,
      status: result.status,
      message: result.message,
      reviewNote: result.reviewNote,
      reviewedAt: result.reviewedAt?.toISOString() ?? null,
      user: result.user,
    },
  };
}

export async function rejectManagerApplication(
  user: AuthUser,
  applicationId: string,
  input: { decisionNote?: string },
) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can reject manager applications");
  }

  const result = await prisma.$transaction(async (tx) => {
    const application = await tx.managerApplication.findUnique({
      where: { id: applicationId },
      include: { user: { include: { roles: true } } },
    });
    if (!application) {
      throw new HttpError(404, "Manager application not found");
    }
    if (application.status !== "PENDING") {
      throw new HttpError(409, `Application cannot be rejected from status ${application.status}`);
    }

    const updated = await tx.managerApplication.update({
      where: { id: application.id },
      data: {
        status: "REJECTED",
        reviewedAt: new Date(),
        reviewedById: user.id,
        reviewNote: input.decisionNote?.trim() || null,
      },
      include: { user: { select: { id: true, name: true, email: true, status: true } } },
    });

    // Manager-only applicants stay PENDING until approval; rejection locks the account.
    // Existing approved tenants who also applied keep APPROVED tenant access.
    const hasTenantRole = application.user.roles.some((role) => role.role === "TENANT");
    if (application.user.status === "PENDING" && !hasTenantRole) {
      const rejectedUser = await tx.user.update({
        where: { id: application.userId },
        data: { status: "REJECTED" },
        select: { id: true, name: true, email: true, status: true },
      });
      return { ...updated, user: rejectedUser };
    }

    return updated;
  });

  return {
    application: {
      id: result.id,
      status: result.status,
      message: result.message,
      reviewNote: result.reviewNote,
      reviewedAt: result.reviewedAt?.toISOString() ?? null,
      user: result.user,
    },
  };
}
