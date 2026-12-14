const variants = {
  primary:
    "bg-patawi-deep text-white hover:bg-patawi-forest active:bg-patawi-forest",
  secondary:
    "border border-patawi-deep bg-white text-patawi-deep hover:bg-patawi-sage",
  ghost:
    "text-patawi-deep hover:bg-patawi-sage active:bg-patawi-sage",
  danger:
    "bg-red-700 text-white hover:bg-red-800 active:bg-red-900",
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
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
