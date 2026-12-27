import { Check } from "lucide-react";

/** A compact step indicator on the page banner: done steps ticked, the current one filled. */
export function StepDots({ steps, active }) {
  return (
    <ol className="flex items-center gap-x-1.5 sm:gap-x-2">
      {steps.map((label, index) => (
        <li key={label} aria-current={index === active ? "step" : undefined} className="flex items-center gap-1.5 sm:gap-2">
          {index ? <span className="h-px w-3 bg-current opacity-50 sm:w-5" aria-hidden /> : null}
          <span
            className={`grid h-6 w-6 place-items-center rounded-full text-2xs font-bold ${
              index === active ? "bg-ink text-white" : index < active ? "bg-surface text-ink" : "border border-current"
            }`}
          >
            {index < active ? <Check size={11} aria-hidden /> : index + 1}
          </span>
          <span className={index === active ? "font-bold" : "sr-only sm:not-sr-only"}>{label}</span>
        </li>
      ))}
    </ol>
  );
}
