import { Lock } from "lucide-react";

export function ReadOnlyNote({ children }) {
  return (
    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-3">
      <Lock size={13} aria-hidden /> {children}
    </p>
  );
}
