const { contextBridge, ipcRenderer } = require('electron');

// Exponer API segura al renderer
contextBridge.exposeInMainWorld('electronAPI', {
  // Proyectos
  listProjects: () => ipcRenderer.invoke('projects:list'),
  addProject: (projectData) => ipcRenderer.invoke('projects:add', projectData),
  removeProject: (projectId) => ipcRenderer.invoke('projects:remove', projectId),
  
  // Git
  getBranches: (projectPath) => ipcRenderer.invoke('git:branches', projectPath),
  getBranchesAll: (projectPath) => ipcRenderer.invoke('git:branches-all', projectPath),
  checkoutBranch: (projectPath, branch) => ipcRenderer.invoke('git:checkout', { projectPath, branch }),
  getStatus: (projectPath) => ipcRenderer.invoke('git:status', projectPath),
  add: (projectPath, files) => ipcRenderer.invoke('git:add', { projectPath, files }),
  commit: (projectPath, message, files) => ipcRenderer.invoke('git:commit', { projectPath, message, files }),
  push: (projectPath, remote, branch) => ipcRenderer.invoke('git:push', { projectPath, remote, branch }),
  pushUpstream: (projectPath, branchName, remote) =>
    ipcRenderer.invoke('git:push-upstream', { projectPath, branchName, remote }),
  pull: (projectPath, remote, branch) => ipcRenderer.invoke('git:pull', { projectPath, remote, branch }),
  fetch: (projectPath) => ipcRenderer.invoke('git:fetch', projectPath),
  merge: (projectPath, branch) => ipcRenderer.invoke('git:merge', { projectPath, branch }),
  rebase: (projectPath, branch) => ipcRenderer.invoke('git:rebase', { projectPath, branch }),
  createBranchFrom: (projectPath, newBranch, baseBranch) =>
    ipcRenderer.invoke('git:create-branch-from', { projectPath, newBranch, baseBranch }),
  
  // Eventos Git Progreso
  onGitProgress: (callback) => ipcRenderer.on('git:progress', (_event, value) => callback(value)),
  removeGitProgressListener: () => ipcRenderer.removeAllListeners('git:progress'),
  
  // Configuración Git
  checkGitConfig: () => ipcRenderer.invoke('git-config:check'),
  setupGitConfig: (userName, userEmail) => ipcRenderer.invoke('git-config:setup', { userName, userEmail }),
  generateSshKey: (email, keyType) => ipcRenderer.invoke('git-config:generate-ssh', { email, keyType }),
  testSshConnection: (provider) => ipcRenderer.invoke('git-config:test-ssh', provider),
  getInstructions: (type) => ipcRenderer.invoke('git-config:get-instructions', type),
  
  // Diálogos
  openDirectoryDialog: () => ipcRenderer.invoke('dialog:open-directory'),

  // Editores
  listEditors: () => ipcRenderer.invoke('editors:list'),
  openProjectInEditor: (payload) => ipcRenderer.invoke('editors:open-project', payload),

  // Atajos
  getShortcuts: () => ipcRenderer.invoke('shortcuts:get'),
  setShortcutBinding: (payload) => ipcRenderer.invoke('shortcuts:set-binding', payload),
  
  // Eventos
  onFocusInput: (callback) => ipcRenderer.on('focus-input', callback),
  onCheckGitConfig: (callback) => ipcRenderer.on('check-git-config', callback),
  onShortcutInvoke: (callback) => ipcRenderer.on('shortcut:invoke', (_event, value) => callback(value)),
  removeFocusInputListener: () => ipcRenderer.removeAllListeners('focus-input'),
  removeCheckGitConfigListener: () => ipcRenderer.removeAllListeners('check-git-config'),
  removeShortcutInvokeListener: () => ipcRenderer.removeAllListeners('shortcut:invoke'),
  
  // Utilidades
  hideWindow: () => ipcRenderer.send('window:hide'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  platform: process.platform,
});
