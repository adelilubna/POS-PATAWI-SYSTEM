export default function AuthLayout({ children }) {
  return (
    <main className="min-h-screen bg-patawi-warm px-6 py-12 text-patawi-text">
      <div className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-md items-center">
        {children}
      </div>
    </main>
  );
}
