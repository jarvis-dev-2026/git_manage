function assertElectronApi() {
  const api = window.electronAPI;
  if (!api) {
    throw new Error('Funciones de Electron no disponibles (modo preview).');
  }
  return api;
}

export async function checkGitConfig() {
  const api = assertElectronApi();
  return api.checkGitConfig();
}

export async function getBranches(projectPath) {
  const api = assertElectronApi();
  return api.getBranches(projectPath);
}

export async function getBranchesAll(projectPath) {
  const api = assertElectronApi();
  return api.getBranchesAll(projectPath);
}

export async function checkoutBranch(projectPath, branch) {
  const api = assertElectronApi();
  return api.checkoutBranch(projectPath, branch);
}

export async function getStatus(projectPath) {
  const api = assertElectronApi();
  return api.getStatus(projectPath);
}

export async function add(projectPath, files) {
  const api = assertElectronApi();
  return api.add(projectPath, files);
}

export async function pull(projectPath, remote, branch) {
  const api = assertElectronApi();
  return api.pull(projectPath, remote, branch);
}

export async function push(projectPath, remote, branch) {
  const api = assertElectronApi();
  return api.push(projectPath, remote, branch);
}

export async function pushUpstream(projectPath, branchName, remote) {
  const api = assertElectronApi();
  return api.pushUpstream(projectPath, branchName, remote);
}

export async function fetch(projectPath) {
  const api = assertElectronApi();
  return api.fetch(projectPath);
}

export async function merge(projectPath, branch) {
  const api = assertElectronApi();
  return api.merge(projectPath, branch);
}

export async function rebase(projectPath, branch) {
  const api = assertElectronApi();
  return api.rebase(projectPath, branch);
}

export async function createBranchFrom(projectPath, newBranch, baseBranch) {
  const api = assertElectronApi();
  return api.createBranchFrom(projectPath, newBranch, baseBranch);
}

export async function commit(projectPath, message, files) {
  const api = assertElectronApi();
  return api.commit(projectPath, message, files);
}

