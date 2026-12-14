import { ApplicationHeader } from "@/components/layout/application-header";
import { RoleNav } from "@/components/layout/role-nav";

export function AppShell({
  children,
  navigation,
  roleLabel,
  title,
  userName,
}) {
  return (
    <div className="min-h-screen bg-patawi-warm text-patawi-text lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden bg-patawi-forest px-5 py-6 text-white lg:flex lg:flex-col">
        <div className="mb-8">
          <p className="text-lg font-semibold">{title}</p>
          <p className="mt-1 text-xs tracking-wide text-patawi-sage">
            {roleLabel}
          </p>
        </div>
        <RoleNav navigation={navigation} />
        <div className="mt-auto border-t border-patawi-deep pt-5">
          <p className="text-xs text-patawi-sage">{userName}</p>
          <p className="mt-1 text-xs text-patawi-muted">{roleLabel}</p>
        </div>
      </aside>
      <div className="min-w-0">
        <ApplicationHeader
          navigation={navigation}
          roleLabel={roleLabel}
          title={title}
          userName={userName}
        />
        <main className="min-w-0 p-5 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
