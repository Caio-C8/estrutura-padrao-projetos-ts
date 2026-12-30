import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "../prisma/contract.d.js";
import contractJson from "../prisma/contract.json";

export function createDatabaseClient(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to create a database client.");
  }

  return postgres({
    contract: contractFromJson<Contract>(contractJson),
    url: databaseUrl,
  });
}

export type DatabaseClient = ReturnType<typeof createDatabaseClient>;
