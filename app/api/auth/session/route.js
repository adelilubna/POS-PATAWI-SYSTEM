import { NextResponse } from "next/server";

import { verifySession } from "@/lib/auth/dal";

export async function GET() {
  const user = await verifySession();

  if (!user) {
    return NextResponse.json(
      { error: "Sesi tidak valid atau sudah berakhir." },
      { status: 401 },
    );
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
}
