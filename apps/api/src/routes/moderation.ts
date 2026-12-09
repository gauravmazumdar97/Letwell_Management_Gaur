import { Router } from "express";
import type { AuthedRequest } from "../middleware/auth.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { routeParam } from "../lib/params.js";
import {
  approveManagerApplication,
  approveProperty,
  listManagerApplications,
  listManagerProperties,
  rejectManagerApplication,
  rejectProperty,
  submitPropertyForApproval,
  suspendProperty,
} from "../services/moderation-service.js";
import { decideApplicationSchema, decidePropertySchema } from "../validation/moderation.js";

export const moderationRouter = Router();

moderationRouter.get(
  "/manager/properties",
  requireAuth,
  requireRoles("MANAGER", "ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listManagerProperties(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/manager/properties/:id/submit",
  requireAuth,
  requireRoles("MANAGER"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await submitPropertyForApproval(req.user!, routeParam(req.params.id));
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.get(
  "/admin/manager-applications",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await listManagerApplications(req.user!);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/admin/manager-applications/:id/approve",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await approveManagerApplication(req.user!, routeParam(req.params.id));
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/admin/manager-applications/:id/reject",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = decideApplicationSchema.parse(req.body ?? {});
      const result = await rejectManagerApplication(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/admin/properties/:id/approve",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const result = await approveProperty(req.user!, routeParam(req.params.id));
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/admin/properties/:id/reject",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = decidePropertySchema.parse(req.body ?? {});
      const result = await rejectProperty(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

moderationRouter.post(
  "/admin/properties/:id/suspend",
  requireAuth,
  requireRoles("ADMIN"),
  async (req: AuthedRequest, res, next) => {
    try {
      const body = decidePropertySchema.parse(req.body ?? {});
      const result = await suspendProperty(req.user!, routeParam(req.params.id), body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);
