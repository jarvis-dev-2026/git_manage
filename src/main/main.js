const { app, BrowserWindow, globalShortcut, ipcMain, dialog } = require('electron');
const path = require('path');
const DatabaseService = require('./services/database');
const GitService = require('./services/git');
const GitConfigService = require('./services/git-config');

// Servicios
let dbService = null;
let gitService = null;
let gitConfigService = null;

// Ventana principal
let mainWindow = null;

// Configuración
const isDev = process.env.NODE_ENV === 'development';
const APP_WIDTH = 800;
const APP_HEIGHT = 600;
const LAUNCHER_WIDTH = 600;
const LAUNCHER_HEIGHT = 400;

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

  // Cargar la aplicación React
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  // Eventos de la ventana
  mainWindow.on('blur', () => {
    if (mainWindow && !mainWindow.webContents.isDevToolsOpened()) {
      mainWindow.hide();
    }
  });

  // Inicializar servicios
  initializeServices();
}

function initializeServices() {
  try {
    // Base de datos
    const dbPath = path.join(app.getPath('userData'), 'git-manage.db');
    dbService = new DatabaseService(dbPath);
    dbService.initialize();
    
    // Servicio Git
    gitService = new GitService();
    
    // Servicio de configuración Git
    gitConfigService = new GitConfigService();
    
    console.log('✅ Servicios inicializados correctamente');
  } catch (error) {
    console.error('❌ Error inicializando servicios:', error);
  }
}

function registerGlobalShortcut() {
  // Registrar Ctrl+Space para mostrar/ocultar
  const ret = globalShortcut.register('CommandOrControl+Space', () => {
    if (!mainWindow) return;
    
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      // Centrar y mostrar
      mainWindow.center();
      mainWindow.show();
      mainWindow.focus();
      
      // Enfocar input
      mainWindow.webContents.send('focus-input');
      
      // Verificar configuración Git al abrir
      mainWindow.webContents.send('check-git-config');
    }
  });

  if (!ret) {
    console.error('❌ No se pudo registrar el atajo global');
  }
}

// IPC Handlers
function setupIpcHandlers() {
  // Proyectos
  ipcMain.handle('projects:list', async () => {
    try {
      return dbService.getAllProjects();
    } catch (error) {
      console.error('Error listando proyectos:', error);
      return [];
    }
  });

  ipcMain.handle('projects:add', async (event, projectData) => {
    try {
      const project = dbService.addProject(projectData);
      return { success: true, project };
    } catch (error) {
      console.error('Error agregando proyecto:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('projects:remove', async (event, projectId) => {
    try {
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
      return await gitService.checkoutBranch(projectPath, branch);
    } catch (error) {
      console.error('Error cambiando rama:', error);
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

  ipcMain.handle('git:commit', async (event, { projectPath, message }) => {
    try {
      return await gitService.commit(projectPath, message);
    } catch (error) {
      console.error('Error haciendo commit:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git:push', async (event, projectPath) => {
    try {
      return await gitService.push(projectPath);
    } catch (error) {
      console.error('Error haciendo push:', error);
      return { error: error.message };
    }
  });

  // Configuración Git
  ipcMain.handle('git-config:check', async () => {
    try {
      return gitConfigService.getFullConfigReport();
    } catch (error) {
      console.error('Error verificando configuración Git:', error);
      return { error: error.message };
    }
  });

  ipcMain.handle('git-config:setup', async (event, { userName, userEmail }) => {
    try {
      return gitConfigService.configureGit(userName, userEmail);
    } catch (error) {
      console.error('Error configurando Git:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:generate-ssh', async (event, { email, keyType }) => {
    try {
      return gitConfigService.generateSshKey(email, keyType);
    } catch (error) {
      console.error('Error generando clave SSH:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:test-ssh', async (event, provider) => {
    try {
      return gitConfigService.testSshConnection(provider);
    } catch (error) {
      console.error('Error probando conexión SSH:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('git-config:get-instructions', async (event, type) => {
    try {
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

  // Diálogos
  ipcMain.handle('dialog:open-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
    });
    
    if (result.canceled) return null;
    return result.filePaths[0];
  });
}

// Eventos de la aplicación
app.whenReady().then(() => {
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