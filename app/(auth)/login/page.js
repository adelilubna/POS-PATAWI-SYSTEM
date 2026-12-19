import Image from "next/image";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { verifySession } from "@/lib/auth/dal";
import { getRoleHomePath } from "@/lib/auth/roles";

export const metadata = {
  title: "Login | PATAWI POS",
};

export const instant = false;

export default async function LoginPage() {
  const user = await verifySession();

  if (user) {
    redirect(getRoleHomePath(user.role));
  }

  return (
    <section
      aria-labelledby="login-heading"
      className="w-full max-w-[360px] motion-safe:animate-[auth-enter_450ms_ease-out_both] rounded-lg border border-black/10 bg-white px-8 py-9 shadow-[0_16px_64px_rgba(0,0,0,0.25)] sm:px-11 sm:py-10"
    >
      <header className="mb-8 flex flex-col items-center">
        <Image
          src="/images/patawi-logo.jpg"
          alt="Patawi"
          width={447}
          height={447}
          sizes="80px"
          loading="eager"
          className="mb-6 h-auto w-20 object-contain grayscale"
        />
        <h1
          id="login-heading"
          className="text-center text-xl font-normal tracking-[0.18em] text-[#404040]"
        >
          LOGIN
        </h1>
        <span
          aria-hidden="true"
          className="mt-1.5 h-0.5 w-14 bg-patawi-text"
        />
      </header>
      <LoginForm />
    </section>
  );
}
