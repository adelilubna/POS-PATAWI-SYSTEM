import Image from "next/image";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { verifySession } from "@/lib/auth/dal";
import { getRoleHomePath } from "@/lib/auth/roles";

export const metadata = {
  title: "Masuk | PATAWI POS",
};

export const instant = false;

export default async function LoginPage() {
  const user = await verifySession();

  if (user) {
    redirect(getRoleHomePath(user.role));
  }

  return (
    <section className="w-full rounded-xl border border-patawi-deep/15 bg-white p-7 shadow-sm">
      <Image
        src="/images/patawi-mark.svg"
        alt="PATAWI POS"
        width={240}
        height={72}
        loading="eager"
        fetchPriority="high"
        className="mb-8 h-auto w-full"
      />
      <div className="mb-7">
        <h1 className="text-2xl font-semibold text-patawi-text">
          Masuk ke PATAWI POS
        </h1>
        <p className="mt-2 text-sm text-patawi-muted">
          Gunakan akun Owner atau Kasir yang telah dibuat oleh administrator.
        </p>
      </div>
      <LoginForm />
    </section>
  );
}
