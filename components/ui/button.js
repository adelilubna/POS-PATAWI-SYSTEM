const variants = {
  primary:
    "bg-patawi-deep text-white hover:bg-neutral-700 active:bg-neutral-800",
  secondary:
    "border border-patawi-deep bg-white text-patawi-deep hover:bg-patawi-sage",
  ghost:
    "text-patawi-deep hover:bg-patawi-sage active:bg-patawi-sage",
  danger:
    "border border-neutral-950 bg-white text-neutral-950 hover:bg-neutral-950 hover:text-white active:bg-neutral-800 active:text-white",
};

export function Button({
  children,
  className = "",
  type = "button",
  variant = "primary",
  size = "md",
  ...props
}) {
  const sizes = {
    sm: "min-h-9 px-3 text-xs",
    md: "min-h-11 px-4 text-sm",
    lg: "min-h-12 px-5 text-base",
  };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-semibold hover:shadow-sm motion-safe:enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
