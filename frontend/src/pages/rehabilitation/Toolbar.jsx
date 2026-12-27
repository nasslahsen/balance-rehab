export function Toolbar({ children }) {
  return <div className="absolute left-3 top-3 z-30 flex items-center gap-1 rounded-full bg-white p-1 shadow-card">{children}</div>;
}

export function ToolbarButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="h-9 rounded-full px-3.5 text-sm font-semibold text-ink transition hover:bg-surface-muted">
      {children}
    </button>
  );
}

export function ToolbarDivider() {
  return <span className="h-4 w-px bg-line-strong" />;
}
