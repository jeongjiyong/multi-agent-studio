import { cors } from "hono/cors";
import { env } from "../config/index.js";

export const corsMiddleware = cors({
  origin: env.FRONTEND_URL,
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  maxAge: 86400,
});
