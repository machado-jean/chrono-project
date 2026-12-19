/**
 * @module features/table/HealthBadge
 * @area table
 * @summary Localized schedule-health badge.
 */
import type { ScheduleHealth } from "../../domain/planning/baseline";
import { useLanguage } from "../../i18n/language";

export function HealthBadge({ health }: { readonly health: ScheduleHealth }) {
  const { language } = useLanguage();
  const labels: Readonly<Record<ScheduleHealth, string>> = language === "en"
    ? { NO_DEADLINE: "No deadline", ON_TRACK: "On track", AT_RISK: "At risk", OVERDUE: "Overdue", COMPLETED_LATE: "Completed late", CANCELLED: "Cancelled" }
    : { NO_DEADLINE: "Sem prazo", ON_TRACK: "No prazo", AT_RISK: "Em risco", OVERDUE: "Atrasada", COMPLETED_LATE: "Concluída com atraso", CANCELLED: "Cancelada" };
  return <span className={`health-badge health-${health.toLocaleLowerCase()}`}>{labels[health]}</span>;
}
