/**
 * @module tests/unit/app/support/gantt-mock
 * @area gantt
 * @summary Shared @svar-ui/react-gantt double registered by each App test file.
 */

import { useEffect, type PropsWithChildren } from "react";

import { ganttHarness } from "./gantt-harness";

export const Gantt = ({
  tasks,
  links,
  init,
}: {
  readonly tasks?: readonly { readonly id?: string; readonly text?: string }[];
  readonly links?: readonly { readonly id?: string }[];
  readonly init?: (api: typeof ganttHarness.api) => void;
}) => {
  useEffect(() => { init?.(ganttHarness.api); }, [init]);
  return (
    <div className="wx-gantt" data-testid="svar-gantt">
      <div className="wx-pseudo-rows" data-testid="svar-gantt-rows" />
      <div className="wx-chart" data-testid="svar-gantt-timeline" />
      {tasks?.map((task) => (
        <button key={task.id} type="button" data-task-id={`:${String(task.id)}`} onClick={() => { if (task.id !== undefined) ganttHarness.select(task.id); }}>
          {task.text}
        </button>
      ))}
      {links?.map((link) => (
        <button key={link.id} type="button" data-link-id={`:${String(link.id)}`}>
          Dependência {link.id}
        </button>
      ))}
    </div>
  );
};

export const Willow = ({ children }: PropsWithChildren) => <>{children}</>;
