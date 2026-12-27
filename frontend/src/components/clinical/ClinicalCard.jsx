export function ClinicalCard({ children, className = "", tone = "default" }) {
  const tones = {
    default: "border-transparent bg-surface",
    soft: "border-line bg-surface-muted",
    attention: "border-status-follow-up-line bg-status-follow-up-bg",
    success: "border-status-improving-line bg-status-improving-bg",
  };

  return <section className={`rounded-xl border shadow-clinical ${tones[tone]} ${className}`}>{children}</section>;
}
