import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { users, organizations } from "../db/schema.js";
import { env } from "../config/index.js";
import { HTTPException } from "hono/http-exception";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [salt, key] = hash.split(":");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const keyBuffer = Buffer.from(key, "hex");
  return timingSafeEqual(derived, keyBuffer);
}

function generateTokens(payload: { userId: string; organizationId: string; role: string }) {
  // expiresIn accepts seconds (number) or ms/s/m/h/d string
  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: 900, // 15 minutes
  });
  const refreshToken = jwt.sign({ ...payload, type: "refresh" }, env.JWT_SECRET, {
    expiresIn: 604800, // 7 days
  });
  return { accessToken, refreshToken };
}

export async function register(input: {
  email: string;
  password: string;
  name: string;
  organizationName: string;
}) {
  const existing = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  if (existing.length > 0) {
    throw new HTTPException(409, { message: "Email already registered" });
  }

  const passwordHash = await hashPassword(input.password);

  const [org] = await db
    .insert(organizations)
    .values({
      name: input.organizationName,
      slug: input.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    })
    .returning();

  const [user] = await db
    .insert(users)
    .values({
      organizationId: org.id,
      email: input.email,
      name: input.name,
      passwordHash,
      role: "owner",
    })
    .returning();

  const tokens = generateTokens({
    userId: user.id,
    organizationId: org.id,
    role: user.role,
  });

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    organization: { id: org.id, name: org.name, slug: org.slug },
    ...tokens,
  };
}

export async function login(input: { email: string; password: string }) {
  const [user] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  if (!user) {
    throw new HTTPException(401, { message: "Invalid email or password" });
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new HTTPException(401, { message: "Invalid email or password" });
  }

  const tokens = generateTokens({
    userId: user.id,
    organizationId: user.organizationId,
    role: user.role,
  });

  return {
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    ...tokens,
  };
}

export async function refresh(refreshToken: string) {
  try {
    const payload = jwt.verify(refreshToken, env.JWT_SECRET) as {
      userId: string;
      organizationId: string;
      role: string;
      type: string;
    };

    if (payload.type !== "refresh") {
      throw new HTTPException(401, { message: "Invalid refresh token" });
    }

    const tokens = generateTokens({
      userId: payload.userId,
      organizationId: payload.organizationId,
      role: payload.role,
    });

    return tokens;
  } catch {
    throw new HTTPException(401, { message: "Invalid or expired refresh token" });
  }
}
