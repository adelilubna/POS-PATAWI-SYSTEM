import { Menu } from "lucide-react";

import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { RoleNav } from "@/components/layout/role-nav";

export function ApplicationHeader({
  navigation,
  roleLabel,
  title,
  userName,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-patawi-deep/15 bg-patawi-warm/95 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <details className="relative lg:hidden">
            <summary
              aria-label="Buka navigasi"
              className="grid size-11 cursor-pointer list-none place-items-center rounded-lg border border-patawi-deep/15 bg-white text-patawi-deep [&::-webkit-details-marker]:hidden"
            >
              <Menu aria-hidden="true" className="size-5" />
            </summary>
            <div className="absolute left-0 top-[calc(100%+0.5rem)] z-40 w-72 rounded-xl bg-patawi-forest p-4 shadow-xl">
              <p className="mb-4 text-sm font-semibold text-white">{title}</p>
              <RoleNav navigation={navigation} />
            </div>
          </details>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-patawi-muted">
              {roleLabel}
            </p>
            <Breadcrumbs />
          </div>
        </div>
        <ProfileMenu roleLabel={roleLabel} userName={userName} />
      </div>
    </header>
  );
}
