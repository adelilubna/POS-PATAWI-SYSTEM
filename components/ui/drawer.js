"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = "right",
}) {
  const titleId = useId();
  const descriptionId = useId();
  const closeButtonRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }

      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );

        if (!focusable?.length) {
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  const position =
    side === "left"
      ? "left-0 rounded-r-xl"
      : "right-0 rounded-l-xl";

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 bg-patawi-forest/55"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={`absolute inset-y-0 ${position} flex w-full max-w-md flex-col bg-white shadow-xl`}
      >
        <header className="flex items-start justify-between border-b border-patawi-deep/15 px-6 py-5">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-patawi-text">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-patawi-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Tutup drawer"
            onClick={onClose}
            className="rounded-lg p-2 text-patawi-muted hover:bg-patawi-warm hover:text-patawi-text"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="scrollbar-subtle flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
        {footer ? (
          <footer className="flex justify-end gap-3 border-t border-patawi-deep/15 px-6 py-4">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>
  );
}
