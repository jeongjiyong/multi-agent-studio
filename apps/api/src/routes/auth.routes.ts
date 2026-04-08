import { Hono } from "hono";
import { z } from "zod";
import * as authService from "../services/auth.service.js";

export const authRoutes = new Hono();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  organizationName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

authRoutes.post("/register", async (c) => {
  const body = registerSchema.parse(await c.req.json());
  const result = await authService.register(body);
  return c.json({ success: true, data: result }, 201);
});

authRoutes.post("/login", async (c) => {
  const body = loginSchema.parse(await c.req.json());
  const result = await authService.login(body);
  return c.json({ success: true, data: result });
});

authRoutes.post("/refresh", async (c) => {
  const body = refreshSchema.parse(await c.req.json());
  const result = await authService.refresh(body.refreshToken);
  return c.json({ success: true, data: result });
});

authRoutes.post("/logout", async (c) => {
  return c.json({ success: true, data: { message: "Logged out" } });
});
