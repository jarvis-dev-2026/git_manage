const fs = require('fs');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const os = require('os');
const { app } = require('electron');
const { pathToFileURL } = require('url');

function safeExists(filePath) {
  if (!filePath) return false;
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}

function uniqueById(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item?.id) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

function tryWhere(exeName) {
  try {
    const out = execFileSync('where', [exeName], {
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const lines = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    return lines[0] ?? null;
  } catch {
    return null;
  }
}

function tryWhich(exeName) {
  try {
    const out = execFileSync('which', [exeName], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return out.trim() || null;
  } catch {
    return null;
  }
}

function resolveExecutable(execPath) {
  if (!execPath || typeof execPath !== 'string') return null;
  const trimmed = execPath.trim();
  if (!trimmed) return null;
  if (safeExists(trimmed)) return trimmed;
  const base = path.basename(trimmed);
  const found = os.platform() === 'win32' ? tryWhere(base) : tryWhich(base);
  if (found && safeExists(found)) return found;
  return null;
}

function toFileUri(targetPath) {
  return pathToFileURL(path.resolve(targetPath)).href;
}

async function attachFileIcons(editors) {
  const list = Array.isArray(editors) ? editors : [];
  return Promise.all(
    list.map(async (e) => {
      const execPath = e?.execPath;
      let iconDataUrl = null;
      if (execPath && typeof execPath === 'string') {
        try {
          const image = await app.getFileIcon(execPath, { size: 'normal' });
          if (image && !image.isEmpty()) iconDataUrl = image.toDataURL();
        } catch {
        }
      }
      return { ...e, iconDataUrl };
    })
  );
}

function resolveProjectOpenPath(editorId, projectPath) {
  if (!projectPath || typeof projectPath !== 'string') return projectPath;

  const normalized = projectPath.trim();
  if (!normalized) return projectPath;

  const lower = normalized.toLowerCase();
  if (editorId === 'trae' && lower.endsWith('.trae')) {
    const withoutExt = normalized.slice(0, -5);
    if (safeExists(withoutExt)) {
      try {
        if (fs.statSync(withoutExt).isDirectory()) return withoutExt;
      } catch {
      }
    }
  }

  return projectPath;
}

function detectWindowsEditors() {
  const localAppData = process.env.LOCALAPPDATA;
  const programFiles = process.env.PROGRAMFILES;
  const programFilesX86 = process.env['PROGRAMFILES(X86)'];

  const candidates = [
    {
      id: 'vscode',
      name: 'Visual Studio Code',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe') : null,
        programFiles ? path.join(programFiles, 'Microsoft VS Code', 'Code.exe') : null,
      ],
      where: 'code',
      args: ['--reuse-window'],
    },
    {
      id: 'vscode-insiders',
      name: 'Visual Studio Code Insiders',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'Microsoft VS Code Insiders', 'Code - Insiders.exe') : null,
        programFiles ? path.join(programFiles, 'Microsoft VS Code Insiders', 'Code - Insiders.exe') : null,
      ],
      where: 'code-insiders',
      args: ['--reuse-window'],
    },
    {
      id: 'cursor',
      name: 'Cursor',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'Cursor', 'Cursor.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'cursor', 'Cursor.exe') : null,
      ],
      where: 'cursor',
      args: ['--reuse-window'],
    },
    {
      id: 'kiro',
      name: 'Kiro',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'Kiro', 'Kiro.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'kiro', 'Kiro.exe') : null,
        programFiles ? path.join(programFiles, 'Kiro', 'Kiro.exe') : null,
        programFilesX86 ? path.join(programFilesX86, 'Kiro', 'Kiro.exe') : null,
      ],
      where: 'kiro',
      args: ['--reuse-window'],
    },
    {
      id: 'trae',
      name: 'Trae',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'Trae', 'Trae.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'trae', 'Trae.exe') : null,
        localAppData ? path.join(localAppData, 'Trae', 'Trae.exe') : null,
        programFiles ? path.join(programFiles, 'Trae', 'Trae.exe') : null,
      ],
      where: 'trae',
      args: [],
    },
    {
      id: 'vscodium',
      name: 'VSCodium',
      exePaths: [
        localAppData ? path.join(localAppData, 'Programs', 'VSCodium', 'VSCodium.exe') : null,
        programFiles ? path.join(programFiles, 'VSCodium', 'VSCodium.exe') : null,
      ],
      where: 'codium',
      args: ['--reuse-window'],
    },
    {
      id: 'sublime',
      name: 'Sublime Text',
      exePaths: [
        programFiles ? path.join(programFiles, 'Sublime Text', 'sublime_text.exe') : null,
        programFiles ? path.join(programFiles, 'Sublime Text 3', 'sublime_text.exe') : null,
        programFilesX86 ? path.join(programFilesX86, 'Sublime Text', 'sublime_text.exe') : null,
      ],
      where: 'subl',
      args: [],
    },
    {
      id: 'webstorm',
      name: 'WebStorm',
      exePaths: [
        programFiles ? path.join(programFiles, 'JetBrains', 'WebStorm', 'bin', 'webstorm64.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'JetBrains', 'WebStorm', 'bin', 'webstorm64.exe') : null,
      ],
      args: [],
    },
    {
      id: 'intellij',
      name: 'IntelliJ IDEA',
      exePaths: [
        programFiles ? path.join(programFiles, 'JetBrains', 'IntelliJ IDEA', 'bin', 'idea64.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'JetBrains', 'IntelliJ IDEA', 'bin', 'idea64.exe') : null,
      ],
      args: [],
    },
    {
      id: 'pycharm',
      name: 'PyCharm',
      exePaths: [
        programFiles ? path.join(programFiles, 'JetBrains', 'PyCharm', 'bin', 'pycharm64.exe') : null,
        localAppData ? path.join(localAppData, 'Programs', 'JetBrains', 'PyCharm', 'bin', 'pycharm64.exe') : null,
      ],
      args: [],
    },
  ];

  const editors = [];

  for (const c of candidates) {
    const resolved =
      c.exePaths.find((p) => safeExists(p)) ?? (c.where ? tryWhere(c.where) : null) ?? null;

    if (!resolved) continue;
    editors.push({
      id: c.id,
      name: c.name,
      execPath: resolved,
      args: Array.isArray(c.args) ? c.args : [],
    });
  }

  return uniqueById(editors).sort((a, b) => a.name.localeCompare(b.name));
}

function detectDarwinEditors() {
  const home = os.homedir();
  const candidates = [
    {
      id: 'vscode',
      name: 'Visual Studio Code',
      exePaths: [
        '/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code',
        path.join(home, 'Applications/Visual Studio Code.app/Contents/Resources/app/bin/code'),
      ],
      which: 'code',
      args: ['--reuse-window'],
    },
    {
      id: 'vscode-insiders',
      name: 'Visual Studio Code Insiders',
      exePaths: [
        '/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code-insiders',
        path.join(
          home,
          'Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code-insiders'
        ),
      ],
      which: 'code-insiders',
      args: ['--reuse-window'],
    },
    {
      id: 'cursor',
      name: 'Cursor',
      exePaths: [
        '/Applications/Cursor.app/Contents/Resources/app/bin/cursor',
        path.join(home, 'Applications/Cursor.app/Contents/Resources/app/bin/cursor'),
      ],
      which: 'cursor',
      args: ['--reuse-window'],
    },
    {
      id: 'kiro',
      name: 'Kiro',
      exePaths: [
        '/Applications/Kiro.app/Contents/Resources/app/bin/kiro',
        path.join(home, 'Applications/Kiro.app/Contents/Resources/app/bin/kiro'),
      ],
      which: 'kiro',
      args: ['--reuse-window'],
    },
    {
      id: 'trae',
      name: 'Trae',
      exePaths: [
        '/Applications/Trae.app/Contents/Resources/app/bin/trae',
        path.join(home, 'Applications/Trae.app/Contents/Resources/app/bin/trae'),
      ],
      which: 'trae',
      args: [],
    },
    {
      id: 'vscodium',
      name: 'VSCodium',
      exePaths: [
        '/Applications/VSCodium.app/Contents/Resources/app/bin/codium',
        path.join(home, 'Applications/VSCodium.app/Contents/Resources/app/bin/codium'),
      ],
      which: 'codium',
      args: ['--reuse-window'],
    },
    {
      id: 'sublime',
      name: 'Sublime Text',
      exePaths: [
        '/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl',
        path.join(home, 'Applications/Sublime Text.app/Contents/SharedSupport/bin/subl'),
      ],
      which: 'subl',
      args: [],
    },
    { id: 'webstorm', name: 'WebStorm', which: 'webstorm', args: [] },
    { id: 'intellij', name: 'IntelliJ IDEA', which: 'idea', args: [] },
    { id: 'pycharm', name: 'PyCharm', which: 'pycharm', args: [] },
  ];

  const editors = [];

  for (const c of candidates) {
    const resolved = c.exePaths?.find((p) => safeExists(p)) ?? (c.which ? tryWhich(c.which) : null) ?? null;
    if (!resolved) continue;
    editors.push({
      id: c.id,
      name: c.name,
      execPath: resolved,
      args: Array.isArray(c.args) ? c.args : [],
    });
  }

  return uniqueById(editors).sort((a, b) => a.name.localeCompare(b.name));
}

function detectLinuxEditors() {
  const candidates = [
    { id: 'vscode', name: 'Visual Studio Code', which: 'code', args: ['--reuse-window'] },
    { id: 'vscode-insiders', name: 'Visual Studio Code Insiders', which: 'code-insiders', args: ['--reuse-window'] },
    { id: 'cursor', name: 'Cursor', which: 'cursor', args: ['--reuse-window'] },
    { id: 'kiro', name: 'Kiro', which: 'kiro', args: ['--reuse-window'] },
    { id: 'trae', name: 'Trae', which: 'trae', args: [] },
    { id: 'vscodium', name: 'VSCodium', which: 'codium', args: ['--reuse-window'] },
    { id: 'sublime', name: 'Sublime Text', which: 'subl', args: [] },
    { id: 'webstorm', name: 'WebStorm', which: 'webstorm', args: [] },
    { id: 'intellij', name: 'IntelliJ IDEA', which: 'idea', args: [] },
    { id: 'pycharm', name: 'PyCharm', which: 'pycharm', args: [] },
  ];

  const editors = [];

  for (const c of candidates) {
    const resolved = c.which ? tryWhich(c.which) : null;
    if (!resolved) continue;
    editors.push({
      id: c.id,
      name: c.name,
      execPath: resolved,
      args: Array.isArray(c.args) ? c.args : [],
    });
  }

  return uniqueById(editors).sort((a, b) => a.name.localeCompare(b.name));
}

class EditorsService {
  async listInstalledEditors() {
    const platform = os.platform();
    const base =
      platform === 'win32'
        ? detectWindowsEditors()
        : platform === 'darwin'
          ? detectDarwinEditors()
          : detectLinuxEditors();
    return attachFileIcons(base);
  }

  openProjectInEditor({ editorId, execPath, projectPath, args }) {
    if (!projectPath || typeof projectPath !== 'string') {
      return { success: false, error: 'Ruta de proyecto inválida' };
    }
    const openPath = resolveProjectOpenPath(editorId, projectPath);
    if (!safeExists(openPath)) {
      return { success: false, error: 'El proyecto no existe en disco' };
    }

    if (!execPath || typeof execPath !== 'string') {
      return { success: false, error: 'Editor inválido' };
    }
    const resolvedExecPath = resolveExecutable(execPath);
    if (!resolvedExecPath) {
      return { success: false, error: 'No se encontró el ejecutable del editor' };
    }

    try {
      const baseArgs = Array.isArray(args) ? args.filter((a) => typeof a === 'string') : [];
      const vscodeLikeIds = new Set(['vscode', 'vscode-insiders', 'cursor', 'vscodium', 'trae', 'kiro']);
      const isVscodeLike = vscodeLikeIds.has(editorId);

      let finalArgs = [...baseArgs];
      if (isVscodeLike) {
        let isDirectory = false;
        try {
          isDirectory = fs.statSync(openPath).isDirectory();
        } catch {
          isDirectory = false;
        }

        if (!finalArgs.includes('--reuse-window')) {
          finalArgs.unshift('--reuse-window');
        }

        if (isDirectory) {
          finalArgs.push('--folder-uri', toFileUri(openPath));
        } else {
          finalArgs.push('--file-uri', toFileUri(openPath));
        }
      } else {
        finalArgs.push(openPath);
      }

      const child = spawn(resolvedExecPath, finalArgs, {
        detached: true,
        stdio: 'ignore',
        windowsHide: os.platform() === 'win32',
      });
      child.unref();
      return { success: true, editorId: editorId ?? null };
    } catch (error) {
      return { success: false, error: error?.message || 'Error abriendo el editor' };
    }
  }
}

module.exports = EditorsService;

