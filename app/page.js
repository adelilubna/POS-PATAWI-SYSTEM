import { redirect } from "next/navigation";

import { verifySession } from "@/lib/auth/dal";
import { getRoleHomePath } from "@/lib/auth/roles";

export const instant = false;

export default async function Home() {
  const user = await verifySession();

  if (!user) {
    redirect("/login");
  }

  redirect(getRoleHomePath(user.role));
}
