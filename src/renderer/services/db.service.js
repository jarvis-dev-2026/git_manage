function assertElectronApi() {
  const api = window.electronAPI;
  if (!api) {
    throw new Error('Funciones de Electron no disponibles (modo preview).');
  }
  return api;
}

export async function listProjects() {
  const api = assertElectronApi();
  return api.listProjects();
}

export async function addProject(projectData) {
  const api = assertElectronApi();
  return api.addProject(projectData);
}

export async function removeProject(projectId) {
  const api = assertElectronApi();
  return api.removeProject(projectId);
}

export async function openDirectoryDialog() {
  const api = assertElectronApi();
  return api.openDirectoryDialog();
}

