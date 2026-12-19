/**
 * @module features/table/SafeDateInput
 * @area table
 * @summary Date input that only commits complete, valid dates.
 */
import { useEffect, useRef } from "react";
import { isCompleteDateInput } from "./table-dates";

interface SafeDateInputProps {
  readonly ariaLabel: string;
  readonly className: string;
  readonly disabled: boolean;
  readonly title?: string;
  readonly value: string | null;
  readonly onCommit: (value: string | null) => void;
}

export function SafeDateInput({
  ariaLabel,
  className,
  disabled,
  title,
  value,
  onCommit,
}: SafeDateInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (input === null || document.activeElement === input) return;
    input.value = value ?? "";
  }, [value]);

  return (
    <input
      ref={inputRef}
      className={className}
      type="date"
      aria-label={ariaLabel}
      defaultValue={value ?? ""}
      disabled={disabled}
      title={title}
      onChange={(event) => {
        const input = event.currentTarget;
        // WebView2 reports an empty value while a localized date is still being
        // typed (for example, between 01/10 and the completed year). Committing
        // that transient empty value clears the schedule and makes the native
        // control return to dd/mm/aaaa before typing can finish.
        if (input.value === "") return;
        if (input.validity.badInput) return;
        if (!isCompleteDateInput(input.value)) return;
        onCommit(input.value);
      }}
      onBlur={(event) => {
        const input = event.currentTarget;
        if (input.validity.badInput || (input.value !== "" && !isCompleteDateInput(input.value))) {
          input.value = value ?? "";
          return;
        }
        onCommit(input.value || null);
      }}
    />
  );
}
