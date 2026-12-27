import { createContext, useCallback, useContext, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

const NotificationContext = createContext(() => {});
const DISMISS_AFTER_MS = 5000;
let nextId = 0;

export function NotificationProvider({ closeLabel, children }) {
  const [items, setItems] = useState([]);

  const dismiss = useCallback((id) => setItems((current) => current.filter((item) => item.id !== id)), []);
  const notify = useCallback(
    (message, tone = "success") => {
      const id = (nextId += 1);
      setItems((current) => [...current.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  return (
    <NotificationContext.Provider value={notify}>
      {children}
      <div className="fixed bottom-20 right-4 lg:bottom-4 z-50 flex max-w-sm flex-col gap-2" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-3 rounded-xl bg-surface shadow-clinical px-4 py-3 shadow-card">
            {item.tone === "error" ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-status-declining" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-status-improving" />
            )}
            <p className="text-sm text-ink">{item.message}</p>
            <button type="button" onClick={() => dismiss(item.id)} className="rounded p-0.5 text-ink-3 hover:text-ink" aria-label={closeLabel}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotify() {
  return useContext(NotificationContext);
}
