import { useEffect } from "react";

export function Modal({ labelledBy, onClose, className = "max-w-md", children }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby={labelledBy} className={`max-h-[92vh] w-full overflow-y-auto rounded-xl bg-surface shadow-clinical shadow-card ${className}`}>
        {children}
      </div>
    </div>
  );
}
