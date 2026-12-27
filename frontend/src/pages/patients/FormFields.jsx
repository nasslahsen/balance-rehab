const inputClass = "field mt-1";

export function FormGroup({ title, icon: Icon, columns, children }) {
  return (
    <section className="rounded-xl bg-surface shadow-clinical p-4">
      <div className="mb-3 flex items-center gap-2">
        <Icon size={16} className="text-ink-3" aria-hidden />
        <p className="text-sm font-semibold text-ink">{title}</p>
      </div>
      <div className={`grid gap-3 ${columns}`}>{children}</div>
    </section>
  );
}

export function Field({ id, label, required, error, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="field-label">
        {label}
        {required ? <span className="ml-0.5 text-status-declining" aria-hidden>*</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-status-declining">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ id, value, onChange, error, required, type = "text", ...props }) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      required={required}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
      className={`${inputClass} ${error ? "border-status-declining" : ""}`}
      {...props}
    />
  );
}

export function SelectInput({ id, value, onChange, error, required, placeholder, options }) {
  return (
    <select
      id={id}
      value={value}
      required={required}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
      className={`${inputClass} ${error ? "border-status-declining" : ""}`}
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Keeps a stored value that is not in the option list selectable instead of silently dropping it. */
export function withCurrentValue(options, value, label) {
  return value && !options.some((option) => option.value === value) ? [...options, { value, label }] : options;
}
