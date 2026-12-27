import { Button } from "./Button";

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      {Icon ? <Icon size={20} className="mx-auto mb-3 text-ink-3" aria-hidden /> : null}
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm text-ink-3">{description}</p> : null}
      {actionLabel ? (
        <Button className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
