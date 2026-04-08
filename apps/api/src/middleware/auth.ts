import type { MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import jwt from "jsonwebtoken";
import { env } from "../config/index.js";

export interface AuthPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export const authMiddleware: MiddlewareHandler = async (c, next) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new HTTPException(401, { message: "Missing or invalid authorization header" });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    c.set("auth", payload);
  } catch {
    throw new HTTPException(401, { message: "Invalid or expired token" });
  }

  await next();
};
