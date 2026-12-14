import { ChevronDown, User } from "lucide-react";

import { LogoutButton } from "@/components/auth/logout-button";

export function ProfileMenu({ roleLabel, userName }) {
  return (
    <details className="relative">
      <summary
        aria-label="Menu profil"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-patawi-deep/15 bg-white px-3 text-sm text-patawi-text hover:bg-patawi-warm [&::-webkit-details-marker]:hidden"
      >
        <span className="grid size-8 place-items-center rounded-full bg-patawi-sage text-patawi-deep">
          <User aria-hidden="true" className="size-4" />
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-40 truncate font-semibold">{userName}</span>
          <span className="block text-xs text-patawi-muted">{roleLabel}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-4 text-patawi-muted" />
      </summary>
      <div className="absolute right-0 top-[calc(100%+0.5rem)] z-40 w-64 rounded-lg border border-patawi-deep/15 bg-white p-3 shadow-lg">
        <div className="border-b border-patawi-deep/15 px-2 pb-3">
          <p className="truncate text-sm font-semibold text-patawi-text">
            {userName}
          </p>
          <p className="mt-1 text-xs text-patawi-muted">{roleLabel}</p>
        </div>
        <div className="pt-3">
          <LogoutButton
            variant="ghost"
            className="justify-start text-patawi-deep"
          />
        </div>
      </div>
    </details>
  );
}
