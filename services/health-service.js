import { checkDatabaseConnection } from "@/lib/database/health";

export async function getHealthStatus() {
  await checkDatabaseConnection();

  return {
    status: "ok",
    database: "connected",
  };
}
