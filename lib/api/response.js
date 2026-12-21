import { NextResponse } from "next/server";
import { normalizeApiError } from "@/lib/api/errors";

export function jsonError(error, status = 500) {
  const result = normalizeApiError(error, status);
  if (result.status >= 500) {
    console.error("API operation failed.", { name: error?.name, code: error?.code });
  }
  return NextResponse.json({ error: result.message }, { status: result.status });
}

export function jsonSuccess(data, status = 200) {
  return NextResponse.json(data, { status });
}
