import { Router } from "express";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth, requireMysqlUser, requireRoles } from "../middleware/auth.js";
import { routeParam } from "../lib/params.js";
import {
  assignMaintenanceWorker,
  createMaintenanceRequest,
  getMaintenanceRequest,
  listMaintenanceRequests,
  listWorkers,
  updateMaintenanceStatus,
} from "../services/maintenance-service.js";
import {
  assignMaintenanceSchema,
  createMaintenanceSchema,
  updateMaintenanceStatusSchema,
} from "../validation/maintenance.js";

export const maintenanceRouter = Router();

maintenanceRouter.get(
  "/workers",
  requireAuth,
  requireMysqlUser,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listWorkers(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

maintenanceRouter.get(
  "/maintenance",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listMaintenanceRequests(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

maintenanceRouter.post(
  "/maintenance",
  requireAuth,
  requireMysqlUser,
  requireRoles("TENANT"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = createMaintenanceSchema.parse(req.body);
      const result = await createMaintenanceRequest(req.user!, body);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);

maintenanceRouter.get(
  "/maintenance/:id",
  requireAuth,
  requireMysqlUser,
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await getMaintenanceRequest(req.user!, routeParam(req.params.id));
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

maintenanceRouter.post(
  "/maintenance/:id/assign",
  requireAuth,
  requireMysqlUser,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = assignMaintenanceSchema.parse(req.body);
      const result = await assignMaintenanceWorker(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

maintenanceRouter.post(
  "/maintenance/:id/status",
  requireAuth,
  requireMysqlUser,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = updateMaintenanceStatusSchema.parse(req.body);
      const result = await updateMaintenanceStatus(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);
