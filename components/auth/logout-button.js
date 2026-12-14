import { logout } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export function LogoutButton({
  className = "",
  variant = "ghost",
}) {
  return (
    <form action={logout}>
      <Button
        type="submit"
        variant={variant}
        className={`w-full ${className}`}
      >
        Keluar
      </Button>
    </form>
  );
}
