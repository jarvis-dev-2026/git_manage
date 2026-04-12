function assertElectronApi() {
  const api = window.electronAPI;
  if (!api) {
    throw new Error('Modo preview: funciones de Electron deshabilitadas.');
  }
  return api;
}

export async function listEditors() {
  const api = assertElectronApi();
  return api.listEditors();
}

export async function openProjectInEditor({ editor, projectPath }) {
  const api = assertElectronApi();
  if (!editor) throw new Error('Editor inválido');
  return api.openProjectInEditor({
    editorId: editor.id,
    execPath: editor.execPath,
    args: editor.args,
    projectPath,
  });
}

