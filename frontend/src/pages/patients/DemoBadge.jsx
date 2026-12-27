import { FlaskConical } from "lucide-react";

export function DemoBadge({ label, hint }) {
  return (
    <span title={hint} className="inline-flex h-5 items-center gap-1 rounded-md bg-surface-muted px-1.5 text-xs font-medium text-ink-2">
      <FlaskConical size={12} aria-hidden /> {label}
    </span>
  );
}
