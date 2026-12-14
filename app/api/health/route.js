import { NextResponse } from "next/server";

import { getHealthStatus } from "@/services/health-service";

export async function GET() {
  try {
    const health = await getHealthStatus();
    return NextResponse.json(health);
  } catch (error) {
    console.error("Health check failed.", error);
    return NextResponse.json(
      {
        status: "error",
        database: "unavailable",
      },
      { status: 503 },
    );
  }
}
