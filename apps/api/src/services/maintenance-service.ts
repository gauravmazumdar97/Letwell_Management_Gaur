import type { MaintenanceStatus, Prisma } from "@prisma/client";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";

const include = {
  property: { select: { id: true, title: true, managerId: true, neighbourhood: true, city: true } },
  tenant: { select: { id: true, name: true, email: true } },
  worker: { select: { id: true, name: true, email: true, trade: true } },
  history: {
    orderBy: { createdAt: "asc" as const },
    include: { actor: { select: { id: true, name: true, email: true } } },
  },
} satisfies Prisma.MaintenanceRequestInclude;

function serialize(request: Prisma.MaintenanceRequestGetPayload<{ include: typeof include }>) {
  return {
    id: request.id,
    title: request.title,
    description: request.description,
    category: request.category,
    urgency: request.urgency,
    status: request.status,
    rentalId: request.rentalId,
    property: request.property,
    tenant: request.tenant,
    worker: request.worker,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    history: request.history.map((row) => ({
      id: row.id,
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
      actor: row.actor,
    })),
  };
}

function assertTransition(from: MaintenanceStatus, to: MaintenanceStatus) {
  const allowed: Record<MaintenanceStatus, MaintenanceStatus[]> = {
    SUBMITTED: ["ASSIGNED"],
    ASSIGNED: ["IN_PROGRESS"],
    IN_PROGRESS: ["RESOLVED"],
    RESOLVED: [],
  };
  if (!allowed[from].includes(to)) {
    throw new HttpError(409, `Cannot move maintenance from ${from} to ${to}`);
  }
}

export async function createMaintenanceRequest(
  user: AuthUser,
  input: {
    rentalId: string;
    title: string;
    description: string;
    category: "PLUMBING" | "ELECTRICAL" | "HEATING" | "APPLIANCE" | "STRUCTURAL" | "OTHER";
    urgency: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY";
  },
) {
  if (!user.roles.includes("TENANT")) {
    throw new HttpError(403, "Only tenants can raise maintenance requests");
  }

  const rental = await prisma.rental.findUnique({
    where: { id: input.rentalId },
    include: { property: true },
  });
  if (!rental || rental.tenantId !== user.id) {
    throw new HttpError(404, "Rental not found");
  }
  if (rental.status !== "ACTIVE") {
    throw new HttpError(409, "Maintenance can only be raised on an active rental");
  }

  const created = await prisma.$transaction(async (tx) => {
    const request = await tx.maintenanceRequest.create({
      data: {
        rentalId: rental.id,
        propertyId: rental.propertyId,
        tenantId: user.id,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        urgency: input.urgency,
        status: "SUBMITTED",
        history: {
          create: {
            fromStatus: null,
            toStatus: "SUBMITTED",
            note: "Request submitted by tenant",
            actorUserId: user.id,
          },
        },
      },
      include,
    });
    return request;
  });

  return { request: serialize(created) };
}

export async function listMaintenanceRequests(user: AuthUser) {
  const where: Prisma.MaintenanceRequestWhereInput = user.roles.includes("ADMIN")
    ? {}
    : user.roles.includes("MANAGER") && user.roles.includes("TENANT")
      ? {
          OR: [{ tenantId: user.id }, { property: { managerId: user.id } }],
        }
      : user.roles.includes("MANAGER")
        ? { property: { managerId: user.id } }
        : { tenantId: user.id };

  const items = await prisma.maintenanceRequest.findMany({
    where,
    include,
    orderBy: { createdAt: "desc" },
  });
  return { items: items.map(serialize) };
}

export async function getMaintenanceRequest(user: AuthUser, requestId: string) {
  const request = await prisma.maintenanceRequest.findUnique({
    where: { id: requestId },
    include,
  });
  if (!request) throw new HttpError(404, "Maintenance request not found");

  const allowed =
    request.tenantId === user.id ||
    request.property.managerId === user.id ||
    user.roles.includes("ADMIN");
  if (!allowed) throw new HttpError(403, "Not allowed to view this request");
  return { request: serialize(request) };
}

export async function assignMaintenanceWorker(
  user: AuthUser,
  requestId: string,
  input: { workerId: string; note?: string },
) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can assign workers");
  }

  const worker = await prisma.worker.findUnique({ where: { id: input.workerId } });
  if (!worker || !worker.active) {
    throw new HttpError(404, "Worker not found");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const request = await tx.maintenanceRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new HttpError(404, "Maintenance request not found");
    assertTransition(request.status, "ASSIGNED");

    const next = await tx.maintenanceRequest.update({
      where: { id: request.id },
      data: {
        workerId: worker.id,
        status: "ASSIGNED",
        history: {
          create: {
            fromStatus: request.status,
            toStatus: "ASSIGNED",
            note: input.note?.trim() || `Assigned to ${worker.name}`,
            actorUserId: user.id,
          },
        },
      },
      include,
    });

    await tx.notification.create({
      data: {
        userId: request.tenantId,
        requestId: request.id,
        title: "Maintenance assigned",
        body: `Your request "${request.title}" was assigned to ${worker.name}.`,
      },
    });

    return next;
  });

  return { request: serialize(updated) };
}

export async function updateMaintenanceStatus(
  user: AuthUser,
  requestId: string,
  input: { status: "IN_PROGRESS" | "RESOLVED"; note?: string },
) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can update maintenance status");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const request = await tx.maintenanceRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new HttpError(404, "Maintenance request not found");
    assertTransition(request.status, input.status);

    const next = await tx.maintenanceRequest.update({
      where: { id: request.id },
      data: {
        status: input.status,
        history: {
          create: {
            fromStatus: request.status,
            toStatus: input.status,
            note: input.note?.trim() || `Status changed to ${input.status}`,
            actorUserId: user.id,
          },
        },
      },
      include,
    });

    await tx.notification.create({
      data: {
        userId: request.tenantId,
        requestId: request.id,
        title: "Maintenance update",
        body: `Your request "${request.title}" is now ${input.status.replace(/_/g, " ").toLowerCase()}.`,
      },
    });

    return next;
  });

  return { request: serialize(updated) };
}

export async function listWorkers(user: AuthUser) {
  if (!user.roles.includes("ADMIN")) {
    throw new HttpError(403, "Only admins can list workers");
  }
  const items = await prisma.worker.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
  return {
    items: items.map((worker) => ({
      id: worker.id,
      name: worker.name,
      email: worker.email,
      trade: worker.trade,
    })),
  };
}
