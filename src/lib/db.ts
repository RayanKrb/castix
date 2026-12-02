import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { __castixDb?: PrismaClient };

export const db = g.__castixDb ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.__castixDb = db;
