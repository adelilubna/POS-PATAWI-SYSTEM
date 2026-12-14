export function PosShell({ cart, catalog }) {
  return (
    <section className="grid min-h-[calc(100vh-4rem)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">{catalog}</div>
      <aside className="rounded-xl border border-patawi-deep/15 bg-white p-5">
        {cart}
      </aside>
    </section>
  );
}
