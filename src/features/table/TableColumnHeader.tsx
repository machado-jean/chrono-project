/**
 * @module features/table/TableColumnHeader
 * @area table
 * @summary Column header with help tooltip and optional resize handle.
 */
import { useId, type ReactNode } from "react";
import { useLanguage } from "../../i18n/language";

interface TableColumnHeaderProps {
  readonly label: string;
  readonly help: string;
  readonly className?: string;
  readonly alignTooltip?: "center" | "left" | "right";
  readonly resizeHandle?: ReactNode;
}

export function TableColumnHeader({ label, help, className, alignTooltip = "center", resizeHandle }: TableColumnHeaderProps) {
  const { language } = useLanguage();
  const helpId = useId();
  return (
    <th className={className}>
      <span className="table-column-heading">
        <span>{label}</span>
        <span
          className="table-column-help"
          tabIndex={0}
          aria-label={`${language === "en" ? "Information about" : "Informação sobre"} ${label}`}
          aria-describedby={helpId}
        >
          i
          <span
            id={helpId}
            className={`table-column-help-text tooltip-${alignTooltip}`}
            role="tooltip"
          >
            {help}
          </span>
        </span>
      </span>
      {resizeHandle}
    </th>
  );
}
