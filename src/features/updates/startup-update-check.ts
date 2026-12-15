/**
 * Preferência local de verificação de atualizações ao abrir o Chrono Project.
 *
 * Ligada por padrão; a pessoa pode desligá-la no menu Ajuda. Fica no
 * localStorage do WebView, como o idioma, e nunca sai da máquina.
 */
export const STARTUP_UPDATE_CHECK_STORAGE_KEY = "chrono-project.update-check-on-startup";

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

export function readStartupUpdateCheck(storage: PreferenceStorage = window.localStorage): boolean {
  try {
    return storage.getItem(STARTUP_UPDATE_CHECK_STORAGE_KEY) !== "off";
  } catch {
    // Armazenamento indisponível: mantém o padrão documentado (ligado).
    return true;
  }
}

export function writeStartupUpdateCheck(
  enabled: boolean,
  storage: PreferenceStorage = window.localStorage,
): boolean {
  try {
    storage.setItem(STARTUP_UPDATE_CHECK_STORAGE_KEY, enabled ? "on" : "off");
    return true;
  } catch {
    // Sem armazenamento a escolha vale só nesta sessão; o chamador decide se avisa.
    return false;
  }
}
