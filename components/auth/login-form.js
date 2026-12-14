"use client";

import { useActionState } from "react";

import { login } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState = {
  error: null,
};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <Input
        id="email"
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
      />

      <Input
        id="password"
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        minLength={8}
        required
      />

      {state.error ? (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {state.error}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="w-full"
      >
        {pending ? "Memproses..." : "Masuk"}
      </Button>
    </form>
  );
}
