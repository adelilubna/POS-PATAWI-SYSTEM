"use client";

import { useId } from "react";

export function Tabs({ items, value, onValueChange, label = "Tab" }) {
  const baseId = useId();

  function handleKeyDown(event, index) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      return;
    }

    event.preventDefault();

    let nextIndex = index;

    if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    const nextItem = items[nextIndex];
    onValueChange(nextItem.value);
    event.currentTarget.parentElement?.children[nextIndex]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 border-b border-patawi-deep/15"
    >
      {items.map((item, index) => {
        const selected = item.value === value;

        return (
          <button
            key={item.value}
            id={`${baseId}-${item.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${baseId}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`min-h-11 border-b-2 px-4 text-sm font-semibold transition-colors ${
              selected
                ? "border-patawi-deep text-patawi-deep"
                : "border-transparent text-patawi-muted hover:text-patawi-text"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
