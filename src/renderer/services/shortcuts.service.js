function assertElectronApi() {
  const api = window.electronAPI;
  if (!api) {
    throw new Error('Modo preview: funciones de Electron deshabilitadas.');
  }
  return api;
}

export async function getShortcuts() {
  const api = assertElectronApi();
  return api.getShortcuts();
}

export async function setShortcutBinding({ actionId, accelerator }) {
  const api = assertElectronApi();
  return api.setShortcutBinding({ actionId, accelerator });
}

