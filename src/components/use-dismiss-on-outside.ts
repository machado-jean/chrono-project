import { useEffect, type RefObject } from "react";

/**
 * Fecha uma janela não modal (painel, lista suspensa) quando o usuário clica
 * fora dela ou pressiona Esc. Os elementos informados contam como "dentro":
 * normalmente o painel e o botão que o abre, para o próprio botão continuar
 * alternando o painel.
 */
export function useDismissOnOutside(
  insideRefs: readonly RefObject<HTMLElement | null>[],
  open: boolean,
  onDismiss: () => void,
): void {
  useEffect(() => {
    if (!open) return undefined;
    const isInside = (target: EventTarget | null): boolean =>
      target instanceof Node && insideRefs.some((ref) => ref.current?.contains(target) === true);
    const closeOutside = (event: PointerEvent): void => {
      if (!isInside(event.target)) onDismiss();
    };
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onDismiss();
    };
    document.addEventListener("pointerdown", closeOutside, { capture: true });
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, { capture: true });
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [insideRefs, open, onDismiss]);
}
