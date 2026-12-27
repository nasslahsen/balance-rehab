// Tones keep their historical names; each maps to one clinical state colour. Teal is never a state.
const toneClasses = {
  connected: "bg-status-improving-bg text-status-improving",
  active: "bg-status-stable-bg text-status-stable",
  warning: "bg-status-follow-up-bg text-status-follow-up",
  danger: "bg-status-declining-bg text-status-declining",
  neutral: "bg-status-none-bg text-ink-2",
  demo: "bg-status-none-bg text-ink-2",
};

export function StatusBadge({ children, tone = "neutral", dot = true }) {
  return (
    <span className={`inline-flex h-6 w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${toneClasses[tone]}`}>
      {dot ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}
