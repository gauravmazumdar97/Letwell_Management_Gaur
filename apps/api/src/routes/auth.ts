import { Router } from "express";
import { env } from "../config.js";
import { loginSchema, loginUser, registerSchema, registerUser } from "../services/auth-service.js";
import type { AuthedRequest } from "../middleware/auth.js";
import { authenticate, signAccessToken } from "../middleware/auth.js";

export const authRouter = Router();

authRouter.post("/auth/register", async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const user = await registerUser(body);
    if (env.AUTH_FILE_MODE) {
      res.status(201).json({
        token: signAccessToken(user.id),
        user,
        message:
          "Local demo tenant account created. You are signed in. MySQL-backed bookings and payments stay unavailable for this account.",
      });
      return;
    }
    if (user.status === "APPROVED") {
      res.status(201).json({
        token: signAccessToken(user.id),
        user,
        message: "Registration complete. You are signed in.",
      });
      return;
    }
    res.status(201).json({
      user,
      message:
        "Registration received. An administrator must approve your manager application before you can open a workspace.",
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/auth/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const result = await loginUser(body);
    if (result.user.status !== "APPROVED") {
      res.status(200).json({
        token: result.token,
        user: result.user,
        access: result.user.status,
        message: `Account is ${result.user.status.toLowerCase()}. Protected workspace data remains locked.`,
      });
      return;
    }
    res.json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.get("/auth/me", authenticate, async (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});
