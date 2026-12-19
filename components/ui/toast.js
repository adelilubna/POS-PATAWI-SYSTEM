"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

const ToastContext = createContext(null);
let toastSequence = 0;

const variants = {
  success: {
    icon: CheckCircle2,
    className: "border-neutral-700 bg-neutral-900 text-white",
  },
  error: {
    icon: TriangleAlert,
    className: "border-neutral-900 bg-white text-neutral-950",
  },
  info: {
    icon: Info,
    className: "border-neutral-300 bg-neutral-50 text-neutral-800",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message, variant = "info") => {
    toastSequence += 1;
    setToasts((current) => [
      ...current,
      { id: `${Date.now()}-${toastSequence}`, message, variant },
    ]);
  }, []);

  const contextValue = useMemo(
    () => ({ showToast }),
    [showToast],
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifikasi"
        className="fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3"
      >
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={() => dismiss(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }) {
  const variant = variants[toast.variant] ?? variants.info;
  const Icon = variant.icon;

  useEffect(() => {
    const timeoutId = setTimeout(onDismiss, 5000);
    return () => clearTimeout(timeoutId);
  }, [onDismiss]);

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border p-4 shadow-lg ${variant.className}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <p className="flex-1 text-sm font-medium">{toast.message}</p>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={onDismiss}
        className="rounded p-1 hover:bg-current/10 focus-visible:outline-current"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within ToastProvider.");
  }

  return context;
}
