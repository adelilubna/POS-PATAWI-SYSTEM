import Image from "next/image";

export default function AuthLayout({ children }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-1 items-center justify-center bg-patawi-forest px-5 py-16 text-patawi-text">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <Image
          src="/images/bg.login.png"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          className="object-cover object-center grayscale"
        />
        <div className="absolute inset-0 bg-black/40" />
      </div>

      {children}
    </main>
  );
}
