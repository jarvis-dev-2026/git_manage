const { contextBridge, ipcRenderer } = require('electron');

// Exponer API segura al renderer
contextBridge.exposeInMainWorld('electronAPI', {
  // Proyectos
  listProjects: () => ipcRenderer.invoke('projects:list'),
  addProject: (projectData) => ipcRenderer.invoke('projects:add', projectData),
  removeProject: (projectId) => ipcRenderer.invoke('projects:remove', projectId),
  
  // Git
  getBranches: (projectPath) => ipcRenderer.invoke('git:branches', projectPath),
  checkoutBranch: (projectPath, branch) => ipcRenderer.invoke('git:checkout', { projectPath, branch }),
  getStatus: (projectPath) => ipcRenderer.invoke('git:status', projectPath),
  commit: (projectPath, message) => ipcRenderer.invoke('git:commit', { projectPath, message }),
  push: (projectPath) => ipcRenderer.invoke('git:push', projectPath),
  
  // Configuración Git
  checkGitConfig: () => ipcRenderer.invoke('git-config:check'),
  setupGitConfig: (userName, userEmail) => ipcRenderer.invoke('git-config:setup', { userName, userEmail }),
  generateSshKey: (email, keyType) => ipcRenderer.invoke('git-config:generate-ssh', { email, keyType }),
  testSshConnection: (provider) => ipcRenderer.invoke('git-config:test-ssh', provider),
  getInstructions: (type) => ipcRenderer.invoke('git-config:get-instructions', type),
  
  // Diálogos
  openDirectoryDialog: () => ipcRenderer.invoke('dialog:open-directory'),
  
  // Eventos
  onFocusInput: (callback) => ipcRenderer.on('focus-input', callback),
  onCheckGitConfig: (callback) => ipcRenderer.on('check-git-config', callback),
  removeFocusInputListener: () => ipcRenderer.removeAllListeners('focus-input'),
  removeCheckGitConfigListener: () => ipcRenderer.removeAllListeners('check-git-config'),
  
  // Utilidades
  platform: process.platform,
});