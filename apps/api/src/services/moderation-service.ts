import type { Prisma } from "@prisma/client";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";

const propertySelect = {
  id: true,
  title: true,
  status: true,
  neighbourhood: true,
  city: true,
  pricingUnit: true,
  pricePence: true,
  managerId: true,
  rejectionReason: true,
  suspensionReason: true,
  approvedAt: true,
  createdAt: true,
  images: {
    select: { id: true, url: true, alt: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
    take: 1,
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

export async function submitPropertyForApproval(user: AuthUser, propertyId: string) {
  if (!user.roles.includes("MANAGER")) {
    throw new HttpError(403, "Only managers can submit listings");
  }
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property || property.managerId !== user.id) {
    throw new HttpError(404, "Property not found");
  }
  if (property.status !== "DRAFT" && property.status !== "REJECTED") {
    throw new HttpError(409, `Property cannot be submitted from status ${property.status}`);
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
  const application = await prisma.managerApplication.findUnique({
    where: { id: applicationId },
  });
  if (!application) {
    throw new HttpError(404, "Manager application not found");
  }
  if (application.status !== "PENDING") {
    throw new HttpError(409, `Application cannot be rejected from status ${application.status}`);
  }
  const updated = await prisma.managerApplication.update({
    where: { id: application.id },
    data: {
      status: "REJECTED",
      reviewedAt: new Date(),
      reviewedById: user.id,
      reviewNote: input.decisionNote?.trim() || null,
    },
    include: { user: { select: { id: true, name: true, email: true, status: true } } },
  });
  return {
    application: {
      id: updated.id,
      status: updated.status,
      message: updated.message,
      reviewNote: updated.reviewNote,
      reviewedAt: updated.reviewedAt?.toISOString() ?? null,
      user: updated.user,
    },
  };
}
