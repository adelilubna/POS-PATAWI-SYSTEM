"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle, TriangleAlert } from "lucide-react";

import { login } from "@/app/actions/auth";
import { Modal } from "@/components/ui/modal";

const initialState = {
  error: null,
};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const inputClassName =
    "min-h-11 w-full rounded-none border-0 border-b border-neutral-300 bg-transparent px-0 text-base text-patawi-text focus:border-patawi-text focus:outline-none focus:ring-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-patawi-text disabled:opacity-60";

  return (
    <>
      <form action={formAction} aria-label="Login" className="space-y-6">
        <div>
          <label htmlFor="email" className="block text-xs text-neutral-600">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            disabled={pending}
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-xs text-neutral-600">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              minLength={8}
              required
              disabled={pending}
              className={inputClassName + " pr-12"}
            />
            <button
              type="button"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              aria-controls="password"
              disabled={pending}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-0 bottom-0 grid size-11 place-items-center rounded-md text-patawi-muted hover:bg-patawi-warm hover:text-patawi-text disabled:cursor-wait disabled:opacity-60"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
          <div className="mt-1 flex justify-end">
            <a
              href="#password-help"
              onClick={(event) => {
                event.preventDefault();
                setRecoveryOpen(true);
              }}
              className="inline-flex min-h-8 items-center text-xs text-neutral-600 italic underline-offset-4 hover:text-black hover:underline"
            >
              Forgot password?
            </a>
          </div>
        </div>

        {state.error ? (
          <p
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2 rounded-md border border-neutral-400 bg-neutral-50 px-3 py-2 text-sm text-neutral-900"
          >
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{state.error}</span>
          </p>
        ) : null}

        <div className="flex justify-center pt-2">
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="inline-flex min-h-11 min-w-36 items-center justify-center rounded-full bg-patawi-text px-7 text-xs font-semibold tracking-[0.12em] text-white shadow-sm hover:bg-neutral-700 hover:shadow-md motion-safe:enabled:hover:-translate-y-0.5 motion-safe:enabled:active:translate-y-0 disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? (
              <LoaderCircle aria-hidden="true" className="mr-2 size-4 motion-safe:animate-spin" />
            ) : null}
            {pending ? "Logging in..." : "LOGIN"}
          </button>
        </div>
      </form>

      <Modal
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        title="Forgot password?"
        size="sm"
      >
        <p id="password-help" className="text-sm leading-relaxed text-patawi-text">
          Hubungi administrator PATAWI untuk bantuan mengatur ulang password
          akun Anda.
        </p>
      </Modal>
    </>
  );
}
