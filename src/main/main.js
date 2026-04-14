const { app, BrowserWindow, globalShortcut, ipcMain, dialog, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const DatabaseService = require('./services/database');
const GitService = require('./services/git');
const GitConfigService = require('./services/git-config');
const EditorsService = require('./services/editors');

// Servicios
let dbService = null;
let gitService = null;
let gitConfigService = null;
let editorsService = null;

// Ventana principal
let mainWindow = null;
let suppressHideOnBlur = false;
let shortcutBindings = new Map();

// Configuración
const isDev = process.env.NODE_ENV === 'development';
const APP_WIDTH = 800;
const APP_HEIGHT = 600;
const LAUNCHER_WIDTH = 720;
const LAUNCHER_HEIGHT = 480;

const ShortcutActionIds = Object.freeze({
  BRANCHES: 'branches',
  COMMIT_FLOW: 'commit-flow',
  OPEN_EDITOR: 'open-editor',
  STATUS: 'status',
  PULL: 'pull',
  PUSH: 'push',
  BRANCH_FROM: 'branch-from',
});

function defaultShortcutsConfig() {
  return {
    version: 1,
    bindings: {},
  };
}

function loadShortcutsConfig() {
  try {
    if (!dbService) return defaultShortcutsConfig();
    const raw = dbService.getSetting('shortcuts');
    if (!raw) return defaultShortcutsConfig();
    const parsed = JSON.parse(raw);
    const bindings = parsed?.bindings && typeof parsed.bindings === 'object' ? parsed.bindings : {};
    return { version: 1, bindings };
  } catch {
    return defaultShortcutsConfig();
  }
}

function saveShortcutsConfig(config) {
  if (!dbService) throw new Error('Servicio de base de datos no disponible');
  const normalized = config && typeof config === 'object' ? config : defaultShortcutsConfig();
  dbService.setSetting('shortcuts', JSON.stringify(normalized));
  return normalized;
}

function showLauncherWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const cursorPoint = screen.getCursorScreenPoint();
  const currentDisplay = screen.getDisplayNearestPoint(cursorPoint);
  const { width, height } = mainWindow.getBounds();
  const x = Math.round(currentDisplay.bounds.x + (currentDisplay.bounds.width - width) / 2);
  const y = Math.round(currentDisplay.bounds.y + (currentDisplay.bounds.height - height) / 2);

  mainWindow.setPosition(x, y);
  mainWindow.show();
  mainWindow.focus();
}

function isValidShortcutAction(actionId) {
  return Object.values(ShortcutActionIds).includes(actionId);
}

function registerActionShortcut(actionId, accelerator) {
  if (!isValidShortcutAction(actionId)) {
    return { success: false, error: 'Acción de atajo inválida' };
  }

  const next = (accelerator || '').toString().trim();
  const previous = shortcutBindings.get(actionId) || null;

  if (!next) {
    if (previous) {
      try {
        globalShortcut.unregister(previous);
      } catch {
      }
    }
    shortcutBindings.delete(actionId);
    return { success: true, accelerator: null };
  }

  for (const [otherActionId, otherAccel] of shortcutBindings.entries()) {
    if (otherActionId === actionId) continue;
    if (otherAccel === next) {
      return { success: false, error: 'Ese atajo ya está asignado a otra acción' };
    }
  }

  if (previous && previous !== next) {
    try {
      globalShortcut.unregister(previous);
    } catch {
    }
  }

  if (globalShortcut.isRegistered(next)) {
    if (previous !== next) {
      if (previous) {
        try {
          globalShortcut.register(previous, () => {
            showLauncherWindow();
            mainWindow?.webContents?.send('shortcut:invoke', { actionId });
          });
        } catch {
        }
      }
      return { success: false, error: 'Ese atajo ya está en uso por el sistema o la app' };
    }
    shortcutBindings.set(actionId, next);
    return { success: true, accelerator: next };
  }

  const ok = globalShortcut.register(next, () => {
    showLauncherWindow();
    mainWindow?.webContents?.send('shortcut:invoke', { actionId });
    mainWindow?.webContents?.send('check-git-config');
  });

  if (!ok) {
    if (previous && previous !== next) {
      try {
        globalShortcut.register(previous, () => {
          showLauncherWindow();
          mainWindow?.webContents?.send('shortcut:invoke', { actionId });
        });
      } catch {
      }
    }
    return { success: false, error: 'No se pudo registrar el atajo (posible conflicto)' };
  }

  shortcutBindings.set(actionId, next);
  return { success: true, accelerator: next };
}

function registerAllActionShortcutsFromConfig(config) {
  const bindings = config?.bindings && typeof config.bindings === 'object' ? config.bindings : {};
  for (const [actionId, accelerator] of Object.entries(bindings)) {
    if (!isValidShortcutAction(actionId)) continue;
    registerActionShortcut(actionId, accelerator);
  }
}

function configureAutoLaunch() {
  if (isDev) return;

  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: true,
        openAsHidden: true,
        args: ['--autostart'],
      });
      return;
    }

    const home = os.homedir();
    if (!home) return;
    const autostartDir = path.join(home, '.config', 'autostart');
    fs.mkdirSync(autostartDir, { recursive: true });
    const desktopFile = path.join(autostartDir, 'gitpilot.desktop');
    const execPath = process.execPath;
    if (!execPath) return;

    const content = [
      '[Desktop Entry]',
      'Type=Application',
      'Version=1.0',
      'Name=GitPilot',
      'Comment=GitPilot - Git Launcher',
      `Exec="${execPath}" --autostart`,
      'Terminal=false',
      'X-GNOME-Autostart-enabled=true',
    ].join('\n');

    fs.writeFileSync(desktopFile, content, 'utf8');
  } catch {
  }
}

function isWritableDirectory(dirPath) {
  if (!dirPath || typeof dirPath !== 'string') return false;
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function configureAppPaths() {
  const envDir = (process.env.GIT_PILOT_DATA_DIR || process.env.GIT_MANAGE_DATA_DIR || '').trim();

  const candidates = [
    envDir || null,
    app.getPath('userData'),
    app.getPath('appData') ? path.join(app.getPath('appData'), 'gitpilot') : null,
    app.getPath('temp') ? path.join(app.getPath('temp'), 'gitpilot') : null,
    os.homedir() ? path.join(os.homedir(), '.gitpilot') : null,
  ].filter(Boolean);

  const chosen = candidates.find((p) => isWritableDirectory(p)) || null;
  if (!chosen) return;

  if (app.getPath('userData') !== chosen) {
    app.setPath('userData', chosen);
  }

  const tempBase = app.getPath('temp') ? path.join(app.getPath('temp'), 'gitpilot') : null;
  const cacheBase = tempBase && isWritableDirectory(tempBase) ? tempBase : chosen;
  app.setPath('cache', path.join(cacheBase, 'cache'));
}

function createWindow() {
  // Crear ventana flotante estilo launcher
  mainWindow = new BrowserWindow({
    width: LAUNCHER_WIDTH,
    height: LAUNCHER_HEIGHT,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '../preload/preload.js'),
    },
  });

  if (!isDev) {
    mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
      const csp = [
        "default-src 'self'",
        "base-uri 'self'",
        "form-action 'none'",
        "frame-ancestors 'none'",
        "object-src 'none'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'"
      ].join('; ');

      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [csp]
        }
      });
    });
  }

  // Cargar la aplicación React
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  // Eventos de la ventana
  mainWindow.on('blur', () => {
    if (suppressHideOnBlur) return;
    if (mainWindow && !mainWindow.webContents.isDevToolsOpened()) {
      mainWindow.hide();
    }
  });

  // Inicializar servicios
  initializeServices();

  const shortcutsConfig = loadShortcutsConfig();
  registerAllActionShortcutsFromConfig(shortcutsConfig);
}

function initializeServices() {
  const errors = [];

  try {
    const userDataDir = app.getPath('userData');
    const dbPath = path.join(userDataDir, 'gitpilot.db');
    const legacyDbPath = path.join(userDataDir, 'git-manage.db');

    if (!fs.existsSync(dbPath) && fs.existsSync(legacyDbPath)) {
      try {
        fs.renameSync(legacyDbPath, dbPath);
      } catch {
      }
    }

    dbService = new DatabaseService(dbPath);
    dbService.initialize();
  } catch (error) {
    dbService = null;
    errors.push({ service: 'database', error });
  }

  try {
    gitService = new GitService();
  } catch (error) {
    gitService = null;
    errors.push({ service: 'git', error });
  }

  try {
    gitConfigService = new GitConfigService();
  } catch (error) {
    gitConfigService = null;
    errors.push({ service: 'git-config', error });
  }

  try {
    editorsService = new EditorsService();
  } catch (error) {
    editorsService = null;
    errors.push({ service: 'editors', error });
  }

  if (errors.length) {
    for (const e of errors) {
      console.error(`❌ Error inicializando servicio: ${e.service}`, e.error);
    }
  } else {
    console.log('✅ Servicios inicializados correctamente');
  }
}

function registerGlobalShortcut() {
  // Registrar atajo global para mostrar/ocultar
  const toggle = () => {
    if (!mainWindow) return;
    
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      showLauncherWindow();
      
      // Enfocar input
      mainWindow.webContents.send('focus-input');
      
      // Verificar configuración Git al abrir
      mainWindow.webContents.send('check-git-config');
    }
  };

  const shortcuts = [];
  const overrideShortcut = process.env.GIT_PILOT_SHORTCUT || process.env.GIT_MANAGE_SHORTCUT;
  if (overrideShortcut) shortcuts.push(overrideShortcut);

  if (process.platform === 'darwin') {
    shortcuts.push('Command+Shift+Space', 'Control+Space');
  } else {
    shortcuts.push('CommandOrControl+Space', 'Alt+Space');
  }

  let registered = false;
  for (const accelerator of shortcuts) {
    if (!accelerator) continue;
    const ok = globalShortcut.register(accelerator, toggle);
    if (ok) {
      registered = true;
      break;
    }
  }

  if (!registered) {
    console.error('❌ No se pudo registrar el atajo global');
  }
}

// IPC Handlers
function setupIpcHandlers() {
  ipcMain.on('window:hide', () => {
    if (mainWindow) mainWindow.hide();
  });

  ipcMain.handle('app:version', () => app.getVersion());

  ipcMain.handle('shortcuts:get', async () => {
    try {
      const config = loadShortcutsConfig();
      return { success: true, config };
    } catch (error) {
      return { success: false, error: error?.message || 'Error leyendo atajos' };
    }
  });

  ipcMain.handle('shortcuts:set-binding', async (_event, payload) => {
    try {
      const actionId = (payload?.actionId || '').toString();
      const accelerator = payload?.accelerator == null ? null : payload.accelerator;
      if (!isValidShortcutAction(actionId)) {
        return { success: false, error: 'Acción inválida' };
      }

      const reg = registerActionShortcut(actionId, accelerator);
      if (!reg.success) return { success: false, error: reg.error };

      const current = loadShortcutsConfig();
      const nextConfig = {
        version: 1,
        bindings: {
          ...(current.bindings || {}),
          [actionId]: accelerator,
        },
      };
      const saved = saveShortcutsConfig(nextConfig);
      return { success: true, config: saved };
    } catch (error) {
      return { success: false, error: error?.message || 'Error guardando atajo' };
    }
  });

  // Proyectos
  ipcMain.handle('projects:list', async () => {
    try {
      if (!dbService) return [];
      return dbService.getAllProjects();
    } catch (error) {
      console.error('Error listando proyectos:', error);
      return [];
    }
  });

  ipcMain.handle('projects:add', async (event, projectData) => {
    try {
      if (!dbService) return { success: false, error: 'Servicio de base de datos no disponible' };
      const project = dbService.addProject(projectData);
      return { success: true, project };
    } catch (error) {
      console.error('Error agregando proyecto:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('projects:remove', async (event, projectId) => {
    try {
      if (!dbService) return { success: false, error: 'Servicio de base de datos no disponible' };
      dbService.removeProject(projectId);
      return { success: true };
    } catch (error) {
      console.error('Error eliminando proyecto:', error);
      return { success: false, error: error.message };
    }
  });

  // Git
  ipcMain.handle('git:branches', async (event, projectPath) => {
    try {
      return await gitService.getBranches(projectPath);
    } catch (error) {
      console.error('Error obteniendo ramas:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:checkout', async (event, { projectPath, branch }) => {
    try {
      const onProgress = (progressData) => {
        event.sender.send('git:progress', progressData);
      };
      return await gitService.checkoutBranch(projectPath, branch, onProgress);
    } catch (error) {
      console.error('Error cambiando rama:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:pull', async (event, { projectPath, remote, branch }) => {
    try {
      const onProgress = (progressData) => {
        event.sender.send('git:progress', progressData);
      };
      return await gitService.pull(projectPath, remote, branch, onProgress);
    } catch (error) {
      console.error('Error haciendo pull:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:status', async (event, projectPath) => {
    try {
      return await gitService.getStatus(projectPath);
    } catch (error) {
      console.error('Error obteniendo status:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:add', async (event, { projectPath, files }) => {
    try {
      return await gitService.add(projectPath, files);
    } catch (error) {
      console.error('Error haciendo add:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:commit', async (event, { projectPath, message, files }) => {
    try {
      return await gitService.commit(projectPath, message, files);
    } catch (error) {
      console.error('Error haciendo commit:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:push', async (event, { projectPath, remote, branch }) => {
    try {
      return await gitService.push(projectPath, remote, branch);
    } catch (error) {
      const msg = error.message || '';
      if (
        !msg.includes('upstream branch') && 
        !msg.includes('set-upstream') && 
        !msg.includes('no upstream')
      ) {
        console.error('Error haciendo push:', error);
      }
      return { error: msg };
    }
  });

  ipcMain.handle('git:push-upstream', async (event, { projectPath, branchName, remote }) => {
    try {
      return await gitService.pushSetUpstream(projectPath, branchName, remote);
    } catch (error) {
      console.error('Error haciendo push -u:', error);
      return { error: error.message };
    }
  });

  // Configuración Git
  ipcMain.handle('git-config:check', async () => {
    try {
      if (!gitConfigService) return { error: 'Servicio de configuración Git no disponible' };
      return gitConfigService.getFullConfigReport();
    } catch (error) {
      console.error('Error verificando configuración Git:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git-config:setup', async (event, { userName, userEmail }) => {
    try {
      if (!gitConfigService) return { success: false, error: 'Servicio de configuración Git no disponible' };
      return gitConfigService.configureGit(userName, userEmail);
    } catch (error) {
      console.error('Error configurando Git:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:generate-ssh', async (event, { email, keyType }) => {
    try {
      if (!gitConfigService) return { success: false, error: 'Servicio de configuración Git no disponible' };
      return gitConfigService.generateSshKey(email, keyType);
    } catch (error) {
      console.error('Error generando clave SSH:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:test-ssh', async (event, provider) => {
    try {
      if (!gitConfigService) return { success: false, error: 'Servicio de configuración Git no disponible' };
      return gitConfigService.testSshConnection(provider);
    } catch (error) {
      console.error('Error probando conexión SSH:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:get-instructions', async (event, type) => {
    try {
      if (!gitConfigService) return { error: 'Servicio de configuración Git no disponible' };
      if (type === 'install') {
        return gitConfigService.getInstallInstructions();
      } else if (type === 'ssh') {
        // Necesitamos una clave pública para generar instrucciones
        const sshConfig = gitConfigService.checkSshConfig();
        if (sshConfig.publicKeyContent) {
          return gitConfigService.getSshSetupInstructions(sshConfig.publicKeyContent);
        }
        return { error: 'No hay clave SSH generada' };
      }
      return { error: 'Tipo de instrucción no válido' };
    } catch (error) {
      console.error('Error obteniendo instrucciones:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:fetch', async (event, projectPath) => {
    try {
      return await gitService.fetch(projectPath);
    } catch (error) {
      console.error('Error haciendo fetch:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:branches-all', async (event, projectPath) => {
    try {
      return await gitService.getBranchesAll(projectPath);
    } catch (error) {
      console.error('Error obteniendo ramas:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:merge', async (event, { projectPath, branch }) => {
    try {
      return await gitService.merge(projectPath, branch);
    } catch (error) {
      console.error('Error haciendo merge:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:rebase', async (event, { projectPath, branch }) => {
    try {
      return await gitService.rebase(projectPath, branch);
    } catch (error) {
      console.error('Error haciendo rebase:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:create-branch-from', async (event, { projectPath, newBranch, baseBranch }) => {
    try {
      return await gitService.createBranchFrom(projectPath, newBranch, baseBranch);
    } catch (error) {
      console.error('Error creando rama:', error);
      return { error: error.message };
    }
  });

  // Diálogos
  ipcMain.handle('dialog:open-directory', async () => {
    suppressHideOnBlur = true;
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
      });
      
      if (result.canceled) return null;
      return result.filePaths[0];
    } finally {
      suppressHideOnBlur = false;
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
        mainWindow.focus();
      }
    }
  });

  // Editores
  ipcMain.handle('editors:list', async () => {
    try {
      return editorsService ? editorsService.listInstalledEditors() : [];
    } catch (error) {
      console.error('Error listando editores:', error);
      return [];
    }
  });

  ipcMain.handle('editors:open-project', async (event, payload) => {
    try {
      if (!editorsService) return { success: false, error: 'Servicio de editores no disponible' };
      return editorsService.openProjectInEditor(payload || {});
    } catch (error) {
      console.error('Error abriendo proyecto en editor:', error);
      return { success: false, error: error.message };
    }
  });
}

// Eventos de la aplicación
app.whenReady().then(() => {
  configureAppPaths();
  configureAutoLaunch();
  createWindow();
  registerGlobalShortcut();
  setupIpcHandlers();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  
  if (dbService) {
    dbService.close();
  }
});

// Manejo de errores
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
