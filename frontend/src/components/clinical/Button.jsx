const VARIANTS = {
  primary: "border-transparent bg-action text-on-action hover:bg-action-hover active:bg-action-hover",
  // The action of a coloured surface: white on the section's colour.
  banner: "border-transparent bg-surface text-ink hover:bg-surface-muted",
  secondary: "border-line-strong bg-surface text-ink hover:bg-surface-muted",
  subtle: "border-transparent bg-surface-muted text-ink-2 hover:bg-line-soft hover:text-ink",
  ghost: "border-transparent bg-transparent text-accent-ink hover:bg-accent-subtle",
  danger: "border-transparent bg-status-declining text-white hover:bg-status-declining-hover",
  "danger-outline": "border-status-declining-line bg-surface text-status-declining hover:bg-status-declining-bg",
};

// 44 px tall on phones for touch, 36 px (32 px small) from the sm breakpoint up.
const SIZES = {
  md: "h-11 px-4 sm:h-10 sm:px-5",
  sm: "h-11 px-3 sm:h-9 sm:px-3.5",
};

export function Button({ children, variant = "primary", size = "md", className = "", ...props }) {
  return (
    <button
      type="button"
      data-variant={variant}
      className={`inline-flex shrink-0 items-center justify-center [&>svg]:shrink-0 gap-1.5 whitespace-nowrap rounded-full border text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-muted disabled:text-ink-disabled ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
