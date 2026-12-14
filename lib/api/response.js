import { NextResponse } from "next/server";

export function jsonError(error, status = 500) {
  const message =
    error instanceof Error
      ? error.message
      : "Terjadi kesalahan pada server.";

  return NextResponse.json(
    { error: message },
    { status },
  );
}

export function jsonSuccess(data, status = 200) {
  return NextResponse.json(data, { status });
}
