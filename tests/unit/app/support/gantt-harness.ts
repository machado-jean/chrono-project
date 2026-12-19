/**
 * @module tests/unit/app/support/gantt-harness
 * @area gantt
 * @summary Controllable stand-in for the @svar-ui/react-gantt API used by the App tests.
 */

import { vi } from "vitest";

function createGanttHarness() {
  let selectionListener: ((event: { readonly id: string }) => void) | null = null;
  let selectionTag: symbol | null = null;
  let scrollTop = 0;
  const interceptors = new Map<string, { listener: (event: unknown) => unknown; tag: symbol | null }>();
  const setScrollState = vi.fn((state: { readonly scrollTop?: number }) => {
    if (state.scrollTop !== undefined) scrollTop = state.scrollTop;
  });
  return {
    setScrollState,
    api: {
      exec: vi.fn((action: string, event?: { readonly top?: number }) => {
        if (action === "scroll-chart" && event?.top !== undefined) scrollTop = event.top;
        return Promise.resolve();
      }),
      getState: vi.fn(() => ({ scrollTop })),
      getStores: vi.fn(() => ({ data: { setState: setScrollState } })),
      on: vi.fn((action: string, listener: (event: { readonly id: string }) => void, config?: { readonly tag?: symbol }) => {
        if (action === "select-task") {
          selectionListener = listener;
          selectionTag = config?.tag ?? null;
        }
      }),
      intercept: vi.fn((action: string, listener: (event: unknown) => unknown, config?: { readonly tag?: symbol }) => {
        interceptors.set(action, { listener, tag: config?.tag ?? null });
      }),
      detach: vi.fn((tag: symbol) => {
        if (selectionTag === tag) selectionListener = null;
        for (const [action, interceptor] of interceptors) {
          if (interceptor.tag === tag) interceptors.delete(action);
        }
      }),
    },
    select(id: string) { selectionListener?.({ id }); },
    intercept(action: string, event: unknown) { return interceptors.get(action)?.listener(event); },
    hasInterceptor(action: string) { return interceptors.has(action); },
  };
}

export const ganttHarness = createGanttHarness();
