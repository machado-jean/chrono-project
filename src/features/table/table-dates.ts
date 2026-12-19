/**
 * @module features/table/table-dates
 * @area table
 * @summary Date-input helpers of the Task Table (completeness, display and local today).
 */
import { requireDateOnly } from "../../domain/shared/validation";

export function isCompleteDateInput(value: string): boolean {
  try {
    requireDateOnly(value, "date", "A data");
    return true;
  } catch {
    return false;
  }
}

export function displayDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day ?? ""}/${month ?? ""}/${year ?? ""}`;
}

export function localTodayDate(): string {
  const today = new Date();
  return `${String(today.getFullYear())}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

export function millisecondsUntilNextLocalDay(): number {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1_000, tomorrow.getTime() - now.getTime() + 1_000);
}
