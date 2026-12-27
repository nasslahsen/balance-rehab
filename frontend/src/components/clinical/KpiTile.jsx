const TONES = { good: "text-status-improving", bad: "text-status-declining", warn: "text-status-follow-up" };

/** A row of figures as separate tiles: two columns on phones, one row from lg up. */
export function KpiStrip({ children, label, className = "" }) {
  return (
    <section aria-label={label} className={`grid grid-cols-2 gap-3 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none lg:gap-4 ${className}`}>
      {children}
    </section>
  );
}

/**
 * One figure with its label and a single line of context. With a `tint` (a page theme) the tile is
 * filled with that section's colour; without one it is a white card.
 */
export function KpiTile({ label, value, valueTone, unit, helper, helperTone, delta, deltaTone, icon: Icon, tint }) {
  const quiet = tint ? "" : "text-ink-2";
  return (
    <div className={`flex flex-col rounded-2xl p-4 shadow-clinical sm:p-5 ${tint ? "" : "bg-surface"}`} style={tint ? { backgroundColor: tint.fill, color: tint.on } : undefined}>
      <p className={`mb-auto flex min-h-9 items-center justify-between gap-2 text-sm font-semibold ${quiet}`}>
        {label}
        {Icon ? (
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${tint ? "bg-white/25" : "bg-accent-subtle text-accent-ink"}`} aria-hidden>
            <Icon size={18} />
          </span>
        ) : null}
      </p>
      <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums sm:text-[40px] sm:leading-[46px] ${tint ? "" : TONES[valueTone] ?? "text-ink"}`}>
        {value ?? "–"}
        {unit ? <span className={`ml-1 text-sm font-normal ${quiet}`}>{unit}</span> : null}
      </p>
      {helper || delta ? (
        <p className={`mt-0.5 text-xs ${tint ? "" : TONES[helperTone] ?? "text-ink-2"}`}>
          {delta ? <span className={`mr-1.5 font-semibold ${tint ? "" : TONES[deltaTone] ?? ""}`}>{delta}</span> : null}
          {helper}
        </p>
      ) : null}
    </div>
  );
}
