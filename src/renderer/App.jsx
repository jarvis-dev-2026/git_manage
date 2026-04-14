import React, { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { X } from 'lucide-react';
import './App.css';
import ProjectList from './components/ProjectList';
import ActionList from './components/ActionList';
import BranchList from './components/BranchList';
import EditorList from './components/EditorList';
import FlowList from './components/FlowList';
import LauncherHeader from './components/LauncherHeader';
import FeedbackBar from './components/FeedbackBar';
import GitConfigWizard from './components/GitConfigWizard';
import {
  createInitialLauncherState,
  launcherReducer,
  LauncherViews,
  LauncherActionTypes,
} from './state/launcherMachine';
import * as dbService from './services/db.service';
import * as gitService from './services/git.service';
import * as editorsService from './services/editors.service';
import * as shortcutsService from './services/shortcuts.service';
import {
  CommitFlowSteps,
  createCommitFlowFromStatus,
  commitFlowReducer,
  buildStageItems,
  buildConfirmItems,
  buildSyncConfirmItems,
  buildSyncBranchItems,
  buildSyncMethodItems,
  getSelectedFiles,
  normalizeSelectedSyncBranch,
} from './flows/commitFlow';
import {
  BranchFlowSteps,
  createBranchFlow,
  branchFlowReducer,
  buildBaseBranchItems,
  validateNewBranchName,
  normalizeBaseBranch,
} from './flows/branchFlow';
import {
  PushPullFlowSteps,
  createPushPullFlow,
  pushPullFlowReducer,
  buildBranchItems,
  normalizeSelectedBranch,
} from './flows/pushPullFlow';

function clampIndex(index, length) {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(index, length - 1));
}

function deriveProjectNameFromPath(projectPath) {
  if (!projectPath) return 'Proyecto';
  const normalized = projectPath.replace(/[/\\]+$/, '');
  const parts = normalized.split(/[/\\]/);
  return parts[parts.length - 1] || 'Proyecto';
}

function formatGitProgress(progress) {
  if (!progress) return null;
  const stage = progress.stage || progress.method || 'git';
  const percent = typeof progress.progress === 'number' ? `${Math.round(progress.progress)}%` : null;
  const counters =
    typeof progress.processed === 'number' && typeof progress.total === 'number'
      ? `${progress.processed}/${progress.total}`
      : null;
  return [stage, percent, counters].filter(Boolean).join(' · ');
}

function formatStatus(status) {
  if (!status || status.error) return null;
  const parts = [];
  parts.push(`Rama: ${status.current || '-'}`);
  if (status.tracking) parts.push(`Tracking: ${status.tracking}`);
  if (typeof status.ahead === 'number' && typeof status.behind === 'number') {
    parts.push(`Ahead/Behind: ${status.ahead}/${status.behind}`);
  }
  const counts = [
    status.modified?.length ? `Modificados: ${status.modified.length}` : null,
    status.created?.length ? `Nuevos: ${status.created.length}` : null,
    status.deleted?.length ? `Borrados: ${status.deleted.length}` : null,
    status.not_added?.length ? `No agregados: ${status.not_added.length}` : null,
    status.conflicted?.length ? `Conflictos: ${status.conflicted.length}` : null,
  ].filter(Boolean);
  if (counts.length) parts.push(counts.join(' · '));
  if (status.files?.length) {
    const lines = status.files.slice(0, 12).map((f) => `- ${f.path}`);
    const more = status.files.length > 12 ? `\n… +${status.files.length - 12} más` : '';
    parts.push(`\nCambios:\n${lines.join('\n')}${more}`);
  }
  return parts.join('\n');
}

function buildActions({ gitConfigured }) {
  return [
    {
      id: 'open-editor',
      label: 'Abrir en editor',
      description: 'Abre este proyecto en un editor instalado (VS Code, IntelliJ, etc.).',
      kind: 'navigate',
      to: LauncherViews.EDITORS,
    },
    {
      id: 'pull',
      label: 'Pull',
      description: 'Trae cambios del remoto (git pull).',
      kind: 'execute',
    },
    {
      id: 'push',
      label: 'Push',
      description: 'Envía commits al remoto (git push).',
      kind: 'execute',
    },
    {
      id: 'commit-flow',
      label: 'Commit + Push + Sync',
      description: 'Flujo guiado: staging selectivo → mensaje → push → merge/rebase opcional.',
      kind: 'execute',
    },
    {
      id: 'branch-from',
      label: 'Crear rama desde otra',
      description: 'Flujo guiado: elegir base → nombre → crear (checkout -b).',
      kind: 'execute',
    },
    {
      id: 'branches',
      label: 'Cambiar rama',
      description: 'Lista ramas y hace checkout.',
      kind: 'navigate',
      to: LauncherViews.BRANCHES,
    },
    {
      id: 'status',
      label: 'Ver estado',
      description: 'Muestra un resumen de cambios locales.',
      kind: 'execute',
    },
    {
      id: 'stash',
      label: 'Stash',
      description: 'Guarda temporalmente cambios (pendiente).',
      kind: 'execute',
      disabled: true,
    },
    {
      id: 'shortcuts',
      label: 'Atajos de teclado',
      description: 'Configura atajos globales (ej: F1 para cambiar de rama).',
      kind: 'navigate',
      to: LauncherViews.SHORTCUTS,
    },
    {
      id: 'git-config',
      label: 'Configurar Git',
      description: gitConfigured
        ? 'Revisar identidad global y SSH.'
        : 'Git no está listo. Abre el asistente de configuración.',
      kind: 'overlay',
    },
  ];
}

const ShortcutConfigActions = Object.freeze([
  {
    id: 'branches',
    label: 'Cambiar rama',
    description: 'Abre la app → eliges proyecto → selector de ramas.',
  },
  {
    id: 'commit-flow',
    label: 'Commit + Push + Sync',
    description: 'Abre la app → eliges proyecto → flujo de commit.',
  },
  {
    id: 'open-editor',
    label: 'Abrir en editor',
    description: 'Abre la app → eliges proyecto → lista de editores.',
  },
  {
    id: 'status',
    label: 'Ver estado',
    description: 'Abre la app → eliges proyecto → resumen de estado.',
  },
  {
    id: 'pull',
    label: 'Pull',
    description: 'Abre la app → eliges proyecto → git pull.',
  },
  {
    id: 'push',
    label: 'Push',
    description: 'Abre la app → eliges proyecto → git push.',
  },
  {
    id: 'branch-from',
    label: 'Crear rama desde otra',
    description: 'Abre la app → eliges proyecto → flujo para crear rama.',
  },
]);

function normalizeShortcutAccelerator(value) {
  const v = (value || '').toString().trim();
  return v || null;
}

function getShortcutBinding(shortcuts, actionId) {
  const bindings = shortcuts?.bindings && typeof shortcuts.bindings === 'object' ? shortcuts.bindings : {};
  return normalizeShortcutAccelerator(bindings[actionId]);
}

function buildShortcutItems(shortcuts, filter) {
  const q = (filter || '').toString().trim().toLowerCase();
  const items = ShortcutConfigActions.map((a) => {
    const accelerator = getShortcutBinding(shortcuts, a.id);
    return {
      id: a.id,
      kind: 'shortcut',
      actionId: a.id,
      label: a.label,
      description: accelerator ? `${a.description} · ${accelerator}` : `${a.description} · (sin asignar)`,
      accelerator,
    };
  });

  if (!q) return items;
  return items.filter(
    (i) =>
      i.label.toLowerCase().includes(q) ||
      (i.description ? i.description.toLowerCase().includes(q) : false) ||
      (i.accelerator ? i.accelerator.toLowerCase().includes(q) : false)
  );
}

function buildShortcutBindingItems(currentAccelerator) {
  const current = normalizeShortcutAccelerator(currentAccelerator);
  const options = [
    { id: '__unset__', kind: 'shortcut_binding', accelerator: null, label: 'Desactivar', description: 'No asignar atajo' },
    ...Array.from({ length: 12 }, (_v, i) => {
      const key = `F${i + 1}`;
      return { id: key, kind: 'shortcut_binding', accelerator: key, label: key, description: 'Atajo global' };
    }),
  ];

  return options.map((o) => ({
    ...o,
    sticky: o.accelerator === current,
  }));
}

function formatGitErrorMessage(error) {
  const raw = (error?.message || '').toString();
  const msg = raw.replace(/^Error\s+\w+:\s*/i, '');
  const lower = msg.toLowerCase();

  if (
    lower.includes('would be overwritten') ||
    lower.includes('local changes') ||
    lower.includes('committed your changes') ||
    lower.includes('stashed your changes')
  ) {
    return 'No se puede continuar: tienes cambios sin commit. Haz commit o stash antes de continuar.';
  }

  if (lower.includes('conflict') || lower.includes('merge conflict') || lower.includes('unmerged')) {
    return 'Hay conflictos. Resuélvelos en el repositorio y vuelve a intentar.';
  }

  if (lower.includes('rebase in progress') || lower.includes('cannot rebase') || lower.includes('could not apply')) {
    return 'Rebase interrumpido o con conflictos. Resuelve conflictos y continúa/aborta el rebase desde la terminal.';
  }

  if (lower.includes('nothing to commit')) {
    return 'No hay cambios para commitear.';
  }

  return msg || 'Error';
}

function isNoUpstreamPushError(error) {
  const msg = (error?.message || '').toString().toLowerCase();
  return (
    msg.includes('has no upstream branch') ||
    msg.includes('set the remote as upstream') ||
    msg.includes('set-upstream') ||
    msg.includes('--set-upstream') ||
    msg.includes('no upstream') ||
    msg.includes('the upstream branch of your current branch does not match') ||
    (msg.includes('the current branch') && msg.includes('has no remote'))
  );
}

export default function App() {
  const [state, dispatch] = useReducer(launcherReducer, undefined, createInitialLauncherState);
  const [focusKey, setFocusKey] = useState(0);
  const [appVersion, setAppVersion] = useState(null);

  const filteredProjects = useMemo(() => {
    const f = state.filter.trim().toLowerCase();
    const base = state.projects || [];
    const filtered = f
      ? base.filter(
          (p) =>
            p.name.toLowerCase().includes(f) ||
            p.path.toLowerCase().includes(f)
        )
      : base;
    return [
      ...filtered,
      {
        id: '__add_project__',
        name: 'Añadir proyecto…',
        path: 'Selecciona una carpeta para guardarla en la lista',
        isAction: true,
      },
    ];
  }, [state.projects, state.filter]);

  const filteredProjectCount = useMemo(
    () => filteredProjects.filter((p) => !p?.isAction).length,
    [filteredProjects]
  );

  const gitConfigured = Boolean(state.gitConfig?.git?.installed && state.gitConfig?.config?.configured);

  const actions = useMemo(() => buildActions({ gitConfigured }), [gitConfigured]);

  const filteredActions = useMemo(() => {
    const f = state.filter.trim().toLowerCase();
    if (!f) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(f) ||
        a.description.toLowerCase().includes(f)
    );
  }, [actions, state.filter]);

  const filteredBranches = useMemo(() => {
    const f = state.filter.trim().toLowerCase();
    const base = state.branches || [];
    if (!f) return base;
    return base.filter((b) => b.name.toLowerCase().includes(f));
  }, [state.branches, state.filter]);

  const filteredEditors = useMemo(() => {
    const f = state.filter.trim().toLowerCase();
    const base = state.editors || [];
    if (!f) return base;
    return base.filter(
      (e) =>
        e.name.toLowerCase().includes(f) ||
        (e.execPath ? e.execPath.toLowerCase().includes(f) : false)
    );
  }, [state.editors, state.filter]);

  const currentItems = useMemo(() => {
    switch (state.view) {
      case LauncherViews.PROJECTS:
        return filteredProjects;
      case LauncherViews.ACTIONS:
        return filteredActions;
      case LauncherViews.BRANCHES:
        return filteredBranches;
      case LauncherViews.EDITORS:
        return filteredEditors;
      case LauncherViews.SHORTCUTS:
        return buildShortcutItems(state.shortcuts, state.filter);
      case LauncherViews.SHORTCUT_BINDING: {
        const actionId = state.shortcutEditingActionId;
        const current = actionId ? getShortcutBinding(state.shortcuts, actionId) : null;
        return buildShortcutBindingItems(current);
      }
      case LauncherViews.COMMIT_STAGE:
        return buildStageItems(state.commitFlow);
      case LauncherViews.COMMIT_MESSAGE:
        return buildConfirmItems(state.commitFlow);
      case LauncherViews.COMMIT_SYNC_CONFIRM:
        return buildSyncConfirmItems(state.commitFlow);
      case LauncherViews.COMMIT_SYNC_BRANCH:
        return buildSyncBranchItems(state.commitFlow);
      case LauncherViews.COMMIT_SYNC_METHOD:
        return buildSyncMethodItems(state.commitFlow);
      case LauncherViews.BRANCH_FROM_BASE:
        return buildBaseBranchItems(state.branchFlow);
      case LauncherViews.BRANCH_FROM_NAME: {
        const base = normalizeBaseBranch(state.branchFlow);
        if (!base) return [];
        const name = (state.branchFlow?.newBranchName || '').trim();
        const validation = validateNewBranchName(name);
        const disabled = !validation.ok;
        return [
          {
            id: '__create_branch__',
            kind: 'action',
            label: 'Crear y cambiar rama',
            description: !name
              ? 'Escribe el nombre de la nueva rama'
              : validation.ok
                ? `${base} → ${name.trim()}`
                : validation.reason,
            disabled,
          },
          {
            id: '__base_branch_info__',
            kind: 'info',
            label: 'Rama base seleccionada',
            description: base,
            disabled: true,
          }
        ];
      }
      case LauncherViews.PUSH_PULL_BRANCH:
        return buildBranchItems(state.pushPullFlow, state.currentBranch);
      default:
        return [];
    }
  }, [
    state.view,
    filteredProjects,
    filteredActions,
    filteredBranches,
    filteredEditors,
    state.shortcuts,
    state.shortcutEditingActionId,
    state.filter,
    state.commitFlow,
    state.branchFlow,
    state.pushPullFlow,
    state.currentBranch,
  ]);

  const safeSelectedIndex = useMemo(
    () => clampIndex(state.selectedIndex, currentItems.length),
    [state.selectedIndex, currentItems.length]
  );

  const selectedItem = currentItems[safeSelectedIndex] ?? null;

  const headerTitle = useMemo(() => {
    if (state.view === LauncherViews.PROJECTS) return `Proyectos (${filteredProjectCount})`;
    if (state.view === LauncherViews.ACTIONS) return `Acciones (${filteredActions.length})`;
    if (state.view === LauncherViews.BRANCHES) return `Ramas (${filteredBranches.length})`;
    if (state.view === LauncherViews.EDITORS) return `Editores (${filteredEditors.length})`;
    if (state.view === LauncherViews.SHORTCUTS) return 'Atajos de teclado';
    if (state.view === LauncherViews.SHORTCUT_BINDING) return 'Atajos · Asignar tecla';
    if (state.view === LauncherViews.COMMIT_STAGE) return 'Commit (1/5) · Selección de archivos';
    if (state.view === LauncherViews.COMMIT_MESSAGE) return 'Commit (2/5) · Mensaje';
    if (state.view === LauncherViews.COMMIT_SYNC_CONFIRM) return 'Sync (3/5) · Actualizar con otra rama';
    if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) return 'Sync (4/5) · Seleccionar rama';
    if (state.view === LauncherViews.COMMIT_SYNC_METHOD) return 'Sync (5/5) · Merge o Rebase';
    if (state.view === LauncherViews.BRANCH_FROM_BASE) return 'Nueva rama (1/3) · Rama base';
    if (state.view === LauncherViews.BRANCH_FROM_NAME) return 'Nueva rama (2/3) · Nombre';
    if (state.view === LauncherViews.PUSH_PULL_BRANCH) {
      const type = state.pushPullFlow?.type === 'push' ? 'Push' : 'Pull';
      return `${type} · Seleccionar rama destino/origen`;
    }
    return 'Launcher';
  }, [state.view, filteredProjectCount, filteredActions.length, filteredBranches.length, filteredEditors.length, state.pushPullFlow]);

  const headerSubtitle = useMemo(() => {
    const project = state.selectedProject;
    if (!project) return null;
    if (state.view === LauncherViews.PROJECTS) return null;
    return state.currentBranch ? `${project.name} • ${state.currentBranch}` : project.name;
  }, [state.view, state.selectedProject, state.currentBranch]);

  const navHint = useMemo(() => {
    if (state.view === LauncherViews.SHORTCUTS) {
      return '↑ ↓ navegar • Enter configurar • Esc volver';
    }
    if (state.view === LauncherViews.SHORTCUT_BINDING) {
      return '↑ ↓ navegar • Enter asignar • Esc volver';
    }
    if (state.view === LauncherViews.COMMIT_STAGE) {
      return '↑ ↓ navegar • Enter marcar/acción • Esc volver';
    }
    if (state.view === LauncherViews.COMMIT_MESSAGE) {
      return 'Escribe mensaje • Enter confirmar • Esc volver';
    }
    if (state.view === LauncherViews.COMMIT_SYNC_CONFIRM) {
      return '↑ ↓ navegar • Enter elegir • Esc terminar';
    }
    if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) {
      return 'Filtra ramas • ↑ ↓ navegar • Enter elegir • Esc volver';
    }
    if (state.view === LauncherViews.COMMIT_SYNC_METHOD) {
      return '↑ ↓ navegar • Enter ejecutar • Esc volver';
    }
    if (state.view === LauncherViews.BRANCH_FROM_BASE) {
      return 'Filtra ramas • ↑ ↓ navegar • Enter elegir base • Esc volver';
    }
    if (state.view === LauncherViews.BRANCH_FROM_NAME) {
      return 'Escribe nombre • Enter crear • Esc volver';
    }
    if (state.view === LauncherViews.PUSH_PULL_BRANCH) {
      return 'Filtra ramas • ↑ ↓ navegar • Enter confirmar • Esc volver';
    }
    return '↑ ↓ navegar • Enter seleccionar • Esc volver';
  }, [state.view]);

  const showNoProjectResults = useMemo(() => {
    if (state.view !== LauncherViews.PROJECTS) return false;
    if (!state.filter.trim()) return false;
    return filteredProjectCount === 0;
  }, [state.view, state.filter, filteredProjectCount]);

  const runWithFeedback = useCallback(async (label, fn) => {
    dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
    dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `Ejecutando: ${label}`, messageType: 'info' });
    dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
    try {
      const result = await fn();
      if (result && typeof result === 'object' && result.error) {
        throw new Error(result.error);
      }
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `✔ ${label} completado`, messageType: 'success' });
      return result;
    } catch (error) {
      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: `❌ ${label}: ${error?.message || 'Error'}`,
        messageType: 'error',
      });
      return null;
    } finally {
      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
    }
  }, []);

  const applyCommitFlow = useCallback(
    (event) => {
      const next = commitFlowReducer(state.commitFlow, event);
      dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: next });
    },
    [state.commitFlow]
  );

  const applyBranchFlow = useCallback(
    (event) => {
      const next = branchFlowReducer(state.branchFlow, event);
      dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: next });
    },
    [state.branchFlow]
  );

  const applyPushPullFlow = useCallback(
    (event) => {
      const next = pushPullFlowReducer(state.pushPullFlow, event);
      dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: next });
    },
    [state.pushPullFlow]
  );

  const loadProjects = useCallback(async () => {
    try {
      const projects = await dbService.listProjects();
      dispatch({ type: LauncherActionTypes.SET_PROJECTS, projects });
    } catch (error) {
      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: `❌ Error cargando proyectos: ${error?.message || 'Error'}`,
        messageType: 'error',
      });
    }
  }, []);

  const loadGitConfig = useCallback(async () => {
    try {
      const report = await gitService.checkGitConfig();
      dispatch({ type: LauncherActionTypes.SET_GIT_CONFIG, gitConfig: report });
    } catch (error) {
      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: `❌ Error verificando Git: ${error?.message || 'Error'}`,
        messageType: 'error',
      });
    }
  }, []);

  const loadShortcuts = useCallback(async () => {
    try {
      const result = await shortcutsService.getShortcuts();
      if (result && result.success && result.config) {
        dispatch({ type: LauncherActionTypes.SET_SHORTCUTS, shortcuts: result.config });
      }
    } catch (error) {
      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: `❌ Error cargando atajos: ${error?.message || 'Error'}`,
        messageType: 'error',
      });
    }
  }, []);

  const enterProject = useCallback(
    async (project) => {
      if (!project) return;
      dispatch({ type: LauncherActionTypes.SET_SELECTED_PROJECT, project });
      dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
      dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      gitService
        .getStatus(project.path)
        .then((status) => {
          if (!status || status.error) return;
          dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: status.current ?? null });
        })
        .catch(() => null);
    },
    []
  );

  const openAddProject = useCallback(async () => {
    const folderPath = await dbService.openDirectoryDialog();
    if (!folderPath) return;
    const name = deriveProjectNameFromPath(folderPath);
    const result = await dbService.addProject({ name, path: folderPath });
    if (result && result.error) throw new Error(result.error);
    await loadProjects();
  }, [loadProjects]);

  const enterBranchesForProject = useCallback(async (project) => {
    if (!project) return;
    dispatch({ type: LauncherActionTypes.SET_SELECTED_PROJECT, project });
    dispatch({ type: LauncherActionTypes.SET_BRANCHES, branches: [] });
    dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
    dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.BRANCHES });
    await runWithFeedback('Cargando ramas', async () => {
      const info = await gitService.getBranches(project.path);
      if (info && info.error) throw new Error(info.error);
      const current = info?.current;
      const all = Array.isArray(info?.branches) ? info.branches : [];
      const branches = all.map((name) => ({ name, current: name === current }));
      dispatch({ type: LauncherActionTypes.SET_BRANCHES, branches });
      dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: current ?? null });
      return info;
    });
  }, [runWithFeedback]);

  const enterBranches = useCallback(async () => {
    const project = state.selectedProject;
    await enterBranchesForProject(project);
  }, [state.selectedProject, enterBranchesForProject]);

  const enterEditorsForProject = useCallback(async (project) => {
    if (!project) return;
    dispatch({ type: LauncherActionTypes.SET_SELECTED_PROJECT, project });
    dispatch({ type: LauncherActionTypes.SET_EDITORS, editors: [] });
    dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
    dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.EDITORS });
    await runWithFeedback('Buscando editores', async () => {
      const editors = await editorsService.listEditors();
      dispatch({ type: LauncherActionTypes.SET_EDITORS, editors });
      return { success: true };
    });
  }, [runWithFeedback]);

  const enterEditors = useCallback(async () => {
    const project = state.selectedProject;
    await enterEditorsForProject(project);
  }, [state.selectedProject, enterEditorsForProject]);

  const goBack = useCallback(() => {
    if (state.busy) return;
    if (state.showGitWizard) {
      dispatch({ type: LauncherActionTypes.SET_SHOW_GIT_WIZARD, show: false });
      return;
    }
    if (state.statusText) {
      dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
      return;
    }
    if (state.view === LauncherViews.COMMIT_STAGE) {
      dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.COMMIT_MESSAGE) {
      applyCommitFlow({ type: 'SET_STEP', step: CommitFlowSteps.STAGE });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_STAGE });
      return;
    }
    if (state.view === LauncherViews.COMMIT_SYNC_CONFIRM) {
      dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) {
      applyCommitFlow({ type: 'SET_STEP', step: CommitFlowSteps.SYNC_CONFIRM });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_SYNC_CONFIRM });
      return;
    }
    if (state.view === LauncherViews.COMMIT_SYNC_METHOD) {
      applyCommitFlow({ type: 'SET_STEP', step: CommitFlowSteps.SYNC_BRANCH });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_SYNC_BRANCH });
      return;
    }
    if (state.view === LauncherViews.BRANCH_FROM_BASE) {
      dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.BRANCH_FROM_NAME) {
      applyBranchFlow({ type: 'SET_STEP', step: BranchFlowSteps.BASE });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.BRANCH_FROM_BASE });
      return;
    }
    if (state.view === LauncherViews.PUSH_PULL_BRANCH) {
      dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.BRANCHES) {
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.EDITORS) {
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      return;
    }
    if (state.view === LauncherViews.SHORTCUT_BINDING) {
      dispatch({ type: LauncherActionTypes.SET_SHORTCUT_EDITING, actionId: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.SHORTCUTS });
      return;
    }
    if (state.view === LauncherViews.SHORTCUTS) {
      if (state.selectedProject) {
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      } else {
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.PROJECTS });
      }
      return;
    }
    if (state.view === LauncherViews.ACTIONS) {
      dispatch({ type: LauncherActionTypes.RESET_CONTEXT });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.PROJECTS });
      return;
    }
    if (state.view === LauncherViews.PROJECTS) {
      if (state.filter) {
        dispatch({ type: LauncherActionTypes.SET_FILTER, filter: '' });
      } else {
        window.electronAPI?.hideWindow?.();
      }
      return;
    }
  }, [state.view, state.filter, state.busy, state.statusText, state.showGitWizard, applyCommitFlow, applyBranchFlow, applyPushPullFlow]);

  const executeAction = useCallback(
    async (action, projectOverride) => {
      const project = projectOverride || state.selectedProject;
      if (!project) return;

      if (action.id === 'pull' || action.id === 'push') {
        dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
        dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: createPushPullFlow(action.id) });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.PUSH_PULL_BRANCH });
        
        const info = await runWithFeedback('Cargando ramas', async () => {
          return gitService.getBranchesAll(project.path);
        });
        if (!info) return;
        
        let nextFlow = pushPullFlowReducer(createPushPullFlow(action.id), { type: 'SET_ALL_BRANCHES', branches: info.branches });
        dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: nextFlow });
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: info?.current ?? null });
        return;
      }

      if (action.id === 'status') {
        const status = await runWithFeedback('Estado', async () => gitService.getStatus(project.path));
        const text = formatStatus(status);
        dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: text });
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: status?.current ?? null });
        return;
      }

      if (action.id === 'commit-flow') {
        dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
        const status = await runWithFeedback('Cargando cambios', async () => gitService.getStatus(project.path));
        if (!status) return;
        const flow = createCommitFlowFromStatus(status);
        dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: flow });
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: status?.current ?? null });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_STAGE });
        dispatch({
          type: LauncherActionTypes.SET_SELECTED_INDEX,
          selectedIndex: (Array.isArray(flow?.files) && flow.files.length > 0) ? 2 : 1,
        });
        return;
      }

      if (action.id === 'branch-from') {
        dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
        const initialFlow = createBranchFlow();
        dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: initialFlow });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.BRANCH_FROM_BASE });
        const info = await runWithFeedback('Cargando ramas', async () => {
          await gitService.fetch(project.path);
          return gitService.getBranchesAll(project.path);
        });
        if (!info) return;
        const loadedFlow = branchFlowReducer(initialFlow, { type: 'SET_ALL_BRANCHES', branches: info.branches });
        dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: loadedFlow });
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: info?.current ?? null });
        return;
      }

      if (action.id === 'git-config') {
        dispatch({ type: LauncherActionTypes.SET_SHOW_GIT_WIZARD, show: true });
        return;
      }

      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: `ℹ ${action.label}: pendiente`,
        messageType: 'info',
      });
    },
    [state.selectedProject, runWithFeedback]
  );

  const executeBranchCheckout = useCallback(
    async (branch) => {
      const project = state.selectedProject;
      if (!project || !branch) return;
      dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null });
      const result = await runWithFeedback(`Checkout ${branch.name}`, async () =>
        gitService.checkoutBranch(project.path, branch.name)
      );
      if (result) {
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: branch.name });
        await enterBranches();
      }
    },
    [state.selectedProject, runWithFeedback, enterBranches]
  );

  const onEnterItem = useCallback(async (item, view) => {
    if (state.busy) return;
    if (!item) return;

    if (view === LauncherViews.PROJECTS) {
      if (item.isAction) {
        await runWithFeedback('Añadir proyecto', openAddProject);
        return;
      }
      if (state.shortcutIntentActionId) {
        const actionId = state.shortcutIntentActionId;
        dispatch({ type: LauncherActionTypes.SET_SHORTCUT_INTENT, actionId: null });

        if (actionId === 'branches') {
          await enterBranchesForProject(item);
          return;
        }
        if (actionId === 'open-editor') {
          await enterEditorsForProject(item);
          return;
        }

        await executeAction({ id: actionId, label: actionId }, item);
        return;
      }

      await enterProject(item);
      return;
    }

    if (view === LauncherViews.ACTIONS) {
      if (item.disabled) return;
      if (item.kind === 'navigate') {
        if (item.to === LauncherViews.BRANCHES) {
          await enterBranches();
          return;
        }
        if (item.to === LauncherViews.EDITORS) {
          await enterEditors();
          return;
        }
        if (item.to === LauncherViews.SHORTCUTS) {
          await loadShortcuts();
          dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.SHORTCUTS });
          return;
        }
      }
      await executeAction(item);
      return;
    }

    if (view === LauncherViews.SHORTCUTS) {
      if (item.kind !== 'shortcut') return;
      dispatch({ type: LauncherActionTypes.SET_SHORTCUT_EDITING, actionId: item.actionId });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.SHORTCUT_BINDING });
      return;
    }

    if (view === LauncherViews.SHORTCUT_BINDING) {
      const actionId = state.shortcutEditingActionId;
      if (!actionId) return;
      if (item.kind !== 'shortcut_binding') return;

      let result = null;
      try {
        result = await shortcutsService.setShortcutBinding({
          actionId,
          accelerator: item.accelerator,
        });
      } catch (error) {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ Guardando atajo: ${error?.message || 'Error'}`,
          messageType: 'error',
        });
        return;
      }

      if (result && result.success && result.config) {
        dispatch({ type: LauncherActionTypes.SET_SHORTCUTS, shortcuts: result.config });
      } else {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ Guardando atajo: ${result?.error || 'Error'}`,
          messageType: 'error',
        });
        return;
      }

      dispatch({ type: LauncherActionTypes.SET_SHORTCUT_EDITING, actionId: null });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.SHORTCUTS });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: '✔ Atajo guardado', messageType: 'success' });
      return;
    }

    if (view === LauncherViews.COMMIT_STAGE) {
      if (!state.commitFlow) return;
      if (item.id === '__toggle_all__') {
        applyCommitFlow({ type: 'TOGGLE_ALL' });
        return;
      }
      if (item.id === '__continue__') {
        if (item.disabled) return;
        applyCommitFlow({ type: 'SET_STEP', step: CommitFlowSteps.MESSAGE });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_MESSAGE });
        return;
      }
      if (item.kind === 'file' && item.path) {
        applyCommitFlow({ type: 'TOGGLE_FILE', path: item.path });
      }
      return;
    }

    if (view === LauncherViews.COMMIT_MESSAGE) {
      const project = state.selectedProject;
      if (!project || !state.commitFlow) return;
      if (item.disabled) return;
      if (item.id !== '__confirm_commit__') return;

      const selectedFiles = getSelectedFiles(state.commitFlow);
      const message = (state.commitFlow.commitMessage || '').trim();
      if (!selectedFiles.length || !message) return;

      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: 'Commit + Push…', messageType: 'info' });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });

      try {
        const commitResult = await gitService.commit(project.path, message, selectedFiles);
        if (commitResult && commitResult.error) throw new Error(commitResult.error);

        try {
          const pushResult = await gitService.push(project.path);
          if (pushResult && pushResult.error) throw new Error(pushResult.error);
        } catch (error) {
          if (!isNoUpstreamPushError(error)) throw error;
          const branchName = state.commitFlow.currentBranch || state.currentBranch;
          if (!branchName) throw error;
          const pushUpResult = await gitService.pushSetUpstream(project.path, branchName, 'origin');
          if (pushUpResult && pushUpResult.error) throw new Error(pushUpResult.error);
        }

        dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: '✔ Commit + Push completado', messageType: 'success' });
        applyCommitFlow({ type: 'SET_STEP', step: CommitFlowSteps.SYNC_CONFIRM });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_SYNC_CONFIRM });
      } catch (error) {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ Commit + Push: ${formatGitErrorMessage(error)}`,
          messageType: 'error',
        });
      } finally {
        dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
        dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      }
      return;
    }

    if (view === LauncherViews.COMMIT_SYNC_CONFIRM) {
      const project = state.selectedProject;
      if (!project || !state.commitFlow) return;
      if (item.id === '__sync_no__') {
        dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: null });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
        return;
      }
      if (item.id !== '__sync_yes__') return;

      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: 'Cargando ramas…', messageType: 'info' });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      try {
        await gitService.fetch(project.path);
        const info = await gitService.getBranchesAll(project.path);
        if (info && info.error) throw new Error(info.error);
        let nextFlow = commitFlowReducer(state.commitFlow, { type: 'SET_SYNC_CHOICE', value: true });
        nextFlow = commitFlowReducer(nextFlow, { type: 'SET_BRANCHES_ALL', branches: info.branches });
        nextFlow = commitFlowReducer(nextFlow, { type: 'SET_STEP', step: CommitFlowSteps.SYNC_BRANCH });
        dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: nextFlow });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_SYNC_BRANCH });
      } catch (error) {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ Cargando ramas: ${formatGitErrorMessage(error)}`,
          messageType: 'error',
        });
      } finally {
        dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
        dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      }
      return;
    }

    if (view === LauncherViews.COMMIT_SYNC_BRANCH) {
      if (!state.commitFlow) return;
      if (item.kind !== 'branch') return;
      let nextFlow = commitFlowReducer(state.commitFlow, { type: 'SELECT_SYNC_BRANCH', branch: item.branch });
      nextFlow = commitFlowReducer(nextFlow, { type: 'SET_STEP', step: CommitFlowSteps.SYNC_METHOD });
      dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: nextFlow });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.COMMIT_SYNC_METHOD });
      return;
    }

    if (view === LauncherViews.COMMIT_SYNC_METHOD) {
      const project = state.selectedProject;
      if (!project || !state.commitFlow) return;
      const branch = normalizeSelectedSyncBranch(state.commitFlow);
      if (!branch) return;

      if (item.id !== '__merge__' && item.id !== '__rebase__') return;
      const label = item.id === '__merge__' ? 'Merge' : 'Rebase';

      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `Ejecutando: ${label}…`, messageType: 'info' });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      try {
        const result =
          item.id === '__merge__'
            ? await gitService.merge(project.path, branch)
            : await gitService.rebase(project.path, branch);
        if (result && result.error) throw new Error(result.error);
        dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `✔ ${label} completado`, messageType: 'success' });
        dispatch({ type: LauncherActionTypes.SET_COMMIT_FLOW, commitFlow: null });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      } catch (error) {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ ${label}: ${formatGitErrorMessage(error)}`,
          messageType: 'error',
        });
      } finally {
        dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
        dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      }
      return;
    }

    if (view === LauncherViews.BRANCH_FROM_BASE) {
      if (!state.branchFlow) return;
      if (item.kind !== 'branch') return;
      const nextFlow = branchFlowReducer(
        branchFlowReducer(state.branchFlow, { type: 'SELECT_BASE_BRANCH', branch: item.branch }),
        { type: 'SET_STEP', step: BranchFlowSteps.NAME }
      );
      dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: nextFlow });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.BRANCH_FROM_NAME });
      return;
    }

    if (view === LauncherViews.BRANCH_FROM_NAME) {
      const project = state.selectedProject;
      if (!project || !state.branchFlow) return;
      if (item.disabled) return;
      if (item.id !== '__create_branch__') return;
      const base = normalizeBaseBranch(state.branchFlow);
      const name = (state.branchFlow.newBranchName || '').trim();
      const validation = validateNewBranchName(name);
      if (!base || !validation.ok) return;

      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: 'Creando rama…', messageType: 'info' });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      try {
        const result = await gitService.createBranchFrom(project.path, name, base);
        if (result && result.error) throw new Error(result.error);
        dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `✔ Rama creada: ${name}`, messageType: 'success' });
        dispatch({ type: LauncherActionTypes.SET_CURRENT_BRANCH, branch: name });
        dispatch({ type: LauncherActionTypes.SET_BRANCH_FLOW, branchFlow: null });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      } catch (error) {
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ Crear rama: ${formatGitErrorMessage(error)}`,
          messageType: 'error',
        });
      } finally {
        dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
        dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      }
      return;
    }

    if (view === LauncherViews.PUSH_PULL_BRANCH) {
      const project = state.selectedProject;
      if (!project || !state.pushPullFlow) return;
      if (item.kind !== 'branch') return;

      const branchName = item.branch;
      const remote = item.id.includes('/') ? item.id.split('/')[0] : 'origin';
      const isPush = state.pushPullFlow.type === 'push';
      const label = isPush ? 'Push' : 'Pull';

      dispatch({ type: LauncherActionTypes.SET_BUSY, busy: true });
      dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `Ejecutando: ${label}…`, messageType: 'info' });
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });

      try {
        const result = isPush
          ? await gitService.push(project.path, remote, branchName)
          : await gitService.pull(project.path, remote, branchName);
        
        if (result && result.error) throw new Error(result.error);
        dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `✔ ${label} completado`, messageType: 'success' });
        dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: null });
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      } catch (error) {
        if (isPush && isNoUpstreamPushError(error)) {
          try {
            const pushUpResult = await gitService.pushSetUpstream(project.path, branchName, remote);
            if (pushUpResult && pushUpResult.error) throw new Error(pushUpResult.error);
            dispatch({ type: LauncherActionTypes.SET_MESSAGE, message: `✔ Push (-u) completado`, messageType: 'success' });
            dispatch({ type: LauncherActionTypes.SET_PUSH_PULL_FLOW, pushPullFlow: null });
            dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
            return;
          } catch (upError) {
            dispatch({
              type: LauncherActionTypes.SET_MESSAGE,
              message: `❌ Push (-u): ${formatGitErrorMessage(upError)}`,
              messageType: 'error',
            });
            return;
          }
        }
        dispatch({
          type: LauncherActionTypes.SET_MESSAGE,
          message: `❌ ${label}: ${formatGitErrorMessage(error)}`,
          messageType: 'error',
        });
      } finally {
        dispatch({ type: LauncherActionTypes.SET_BUSY, busy: false });
        dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: null });
      }
      return;
    }

    if (view === LauncherViews.BRANCHES) {
      await executeBranchCheckout(item);
      return;
    }

    if (view === LauncherViews.EDITORS) {
      const project = state.selectedProject;
      if (!project) return;
      const result = await runWithFeedback(`Abrir en ${item.name}`, async () =>
        editorsService.openProjectInEditor({ editor: item, projectPath: project.path })
      );
      if (result && result.success) {
        dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.ACTIONS });
      }
      return;
    }
  }, [
    state.busy,
    state.selectedProject,
    state.currentBranch,
    state.commitFlow,
    state.branchFlow,
    state.pushPullFlow,
    state.shortcutIntentActionId,
    state.shortcutEditingActionId,
    enterProject,
    runWithFeedback,
    openAddProject,
    enterBranches,
    enterBranchesForProject,
    enterEditors,
    enterEditorsForProject,
    executeAction,
    executeBranchCheckout,
    applyCommitFlow,
    applyBranchFlow,
    applyPushPullFlow,
    loadShortcuts,
  ]);

  const onEnter = useCallback(async () => {
    await onEnterItem(selectedItem, state.view);
  }, [onEnterItem, selectedItem, state.view]);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) {
      dispatch({
        type: LauncherActionTypes.SET_MESSAGE,
        message: 'Modo preview: funciones de Electron deshabilitadas.',
        messageType: 'info',
      });
      return;
    }

    loadProjects();
    loadGitConfig();
    loadShortcuts();
    api
      .getVersion?.()
      .then((v) => setAppVersion(typeof v === 'string' ? v : null))
      .catch(() => setAppVersion(null));

    api.onFocusInput(() => {
      dispatch({ type: LauncherActionTypes.RESET_CONTEXT });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.PROJECTS });
      setFocusKey((k) => k + 1);
    });

    api.onGitProgress((progress) => {
      const formatted = formatGitProgress(progress);
      dispatch({ type: LauncherActionTypes.SET_PROGRESS, progress: formatted });
    });

    api.onCheckGitConfig(() => {
      loadGitConfig();
    });

    api.onShortcutInvoke((payload) => {
      const actionId = payload?.actionId;
      if (!actionId) return;
      dispatch({ type: LauncherActionTypes.RESET_CONTEXT });
      dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.PROJECTS });
      dispatch({ type: LauncherActionTypes.SET_SHORTCUT_INTENT, actionId });
      setFocusKey((k) => k + 1);
    });

    return () => {
      api.removeFocusInputListener();
      api.removeGitProgressListener();
      api.removeCheckGitConfigListener();
      api.removeShortcutInvokeListener();
    };
  }, [loadProjects, loadGitConfig, loadShortcuts]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const isInput = e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA';

      if (e.key === 'Escape') {
        e.preventDefault();
        goBack();
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        if (isInput) e.preventDefault();
      }

      if (state.busy) return;

      if (e.key === 'ArrowDown') {
        dispatch({
          type: LauncherActionTypes.SET_SELECTED_INDEX,
          selectedIndex: clampIndex(safeSelectedIndex + 1, currentItems.length),
        });
        return;
      }

      if (e.key === 'ArrowUp') {
        dispatch({
          type: LauncherActionTypes.SET_SELECTED_INDEX,
          selectedIndex: clampIndex(safeSelectedIndex - 1, currentItems.length),
        });
        return;
      }

      if (e.key === 'Enter') {
        onEnter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.busy, safeSelectedIndex, currentItems.length, onEnter, goBack]);

  const onHoverIndex = useCallback((index) => {
    if (state.busy) return;
    dispatch({ type: LauncherActionTypes.SET_SELECTED_INDEX, selectedIndex: index });
  }, [state.busy]);

  const onSelectIndex = useCallback(
    async (index) => {
      if (state.busy) return;
      dispatch({ type: LauncherActionTypes.SET_SELECTED_INDEX, selectedIndex: index });
      const item = currentItems[index];
      if (!item) return;
      await onEnterItem(item, state.view);
    },
    [state.busy, currentItems, onEnterItem, state.view]
  );

  const mainPane = useMemo(() => {
    if (state.view === LauncherViews.PROJECTS) {
      return (
        <ProjectList
          projects={filteredProjects}
          selectedIndex={safeSelectedIndex}
          onHoverIndex={onHoverIndex}
          onSelectIndex={onSelectIndex}
        />
      );
    }

    if (state.view === LauncherViews.ACTIONS) {
      return (
        <ActionList
          actions={filteredActions}
          selectedIndex={safeSelectedIndex}
          onHoverIndex={onHoverIndex}
          onSelectIndex={onSelectIndex}
        />
      );
    }

    if (
      state.view === LauncherViews.SHORTCUTS ||
      state.view === LauncherViews.SHORTCUT_BINDING ||
      state.view === LauncherViews.COMMIT_STAGE ||
      state.view === LauncherViews.COMMIT_MESSAGE ||
      state.view === LauncherViews.COMMIT_SYNC_CONFIRM ||
      state.view === LauncherViews.COMMIT_SYNC_BRANCH ||
      state.view === LauncherViews.COMMIT_SYNC_METHOD ||
      state.view === LauncherViews.BRANCH_FROM_BASE ||
      state.view === LauncherViews.BRANCH_FROM_NAME ||
      state.view === LauncherViews.PUSH_PULL_BRANCH
    ) {
      const selectedByPath = state.commitFlow?.selectedByPath ?? {};
      const currentBinding =
        state.view === LauncherViews.SHORTCUT_BINDING && state.shortcutEditingActionId
          ? getShortcutBinding(state.shortcuts, state.shortcutEditingActionId)
          : null;
      return (
        <FlowList
          items={currentItems}
          selectedIndex={safeSelectedIndex}
          onHoverIndex={onHoverIndex}
          onSelectIndex={onSelectIndex}
          renderRight={(item) => {
            if (state.view === LauncherViews.SHORTCUTS && item.kind === 'shortcut') {
              return item.accelerator ? <span className="launcher-chip">{item.accelerator}</span> : null;
            }
            if (state.view === LauncherViews.SHORTCUT_BINDING && item.kind === 'shortcut_binding') {
              return item.accelerator && item.accelerator === currentBinding ? <span className="launcher-chip">✓</span> : null;
            }
            if (state.view === LauncherViews.COMMIT_STAGE && item.kind === 'file' && item.path) {
              return selectedByPath[item.path] ? <span className="launcher-chip">✓</span> : null;
            }
            return null;
          }}
        />
      );
    }

    if (state.view === LauncherViews.BRANCHES) {
      return (
        <BranchList
          branches={filteredBranches}
          selectedIndex={safeSelectedIndex}
          onHoverIndex={onHoverIndex}
          onSelectIndex={onSelectIndex}
        />
      );
    }

    if (state.view === LauncherViews.EDITORS) {
      return (
        <EditorList
          editors={filteredEditors}
          selectedIndex={safeSelectedIndex}
          onHoverIndex={onHoverIndex}
          onSelectIndex={onSelectIndex}
        />
      );
    }

    return null;
  }, [
    state.view,
    filteredProjects,
    filteredActions,
    currentItems,
    filteredBranches,
    filteredEditors,
    safeSelectedIndex,
    onHoverIndex,
    onSelectIndex,
    state.commitFlow,
    state.shortcuts,
    state.shortcutEditingActionId,
  ]);

  const headerInputValue = useMemo(() => {
    if (state.view === LauncherViews.COMMIT_STAGE) return state.commitFlow?.fileQuery ?? '';
    if (state.view === LauncherViews.COMMIT_MESSAGE) return state.commitFlow?.commitMessage ?? '';
    if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) return state.commitFlow?.branchQuery ?? '';
    if (state.view === LauncherViews.BRANCH_FROM_BASE) return state.branchFlow?.branchQuery ?? '';
    if (state.view === LauncherViews.BRANCH_FROM_NAME) return state.branchFlow?.newBranchName ?? '';
    if (state.view === LauncherViews.PUSH_PULL_BRANCH) return state.pushPullFlow?.branchQuery ?? '';
    return state.filter;
  }, [state.view, state.filter, state.commitFlow, state.branchFlow, state.pushPullFlow]);

  const headerPlaceholder = useMemo(() => {
    if (state.view === LauncherViews.PROJECTS) return 'Buscar proyectos…';
    if (state.view === LauncherViews.ACTIONS) return 'Buscar acciones…';
    if (state.view === LauncherViews.BRANCHES) return 'Buscar ramas…';
    if (state.view === LauncherViews.EDITORS) return 'Buscar editores…';
    if (state.view === LauncherViews.SHORTCUTS) return 'Buscar atajos…';
    if (state.view === LauncherViews.SHORTCUT_BINDING) return 'Seleccionar tecla…';
    if (state.view === LauncherViews.COMMIT_STAGE) return 'Filtrar archivos…';
    if (state.view === LauncherViews.COMMIT_MESSAGE) return 'Mensaje de commit…';
    if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) return 'Filtrar ramas…';
    if (state.view === LauncherViews.BRANCH_FROM_BASE) return 'Filtrar rama base…';
    if (state.view === LauncherViews.BRANCH_FROM_NAME) return 'Nombre de la nueva rama…';
    if (state.view === LauncherViews.PUSH_PULL_BRANCH) return 'Filtrar ramas…';
    return 'Buscar…';
  }, [state.view]);

  const onChangeHeaderInput = useCallback(
    (value) => {
      if (state.view === LauncherViews.COMMIT_STAGE) {
        applyCommitFlow({ type: 'SET_FILE_QUERY', value });
        return;
      }
      if (state.view === LauncherViews.COMMIT_MESSAGE) {
        applyCommitFlow({ type: 'SET_COMMIT_MESSAGE', value });
        return;
      }
      if (state.view === LauncherViews.COMMIT_SYNC_BRANCH) {
        applyCommitFlow({ type: 'SET_BRANCH_QUERY', value });
        return;
      }
      if (state.view === LauncherViews.BRANCH_FROM_BASE) {
        applyBranchFlow({ type: 'SET_BRANCH_QUERY', value });
        return;
      }
      if (state.view === LauncherViews.BRANCH_FROM_NAME) {
        applyBranchFlow({ type: 'SET_NEW_BRANCH_NAME', value });
        return;
      }
      if (state.view === LauncherViews.PUSH_PULL_BRANCH) {
        applyPushPullFlow({ type: 'SET_BRANCH_QUERY', value });
        return;
      }
      dispatch({ type: LauncherActionTypes.SET_FILTER, filter: value });
    },
    [state.view, applyCommitFlow, applyBranchFlow, applyPushPullFlow]
  );

  return (
    <div className="launcher-app">
      <LauncherHeader
        view={state.view}
        title={headerTitle}
        subtitle={headerSubtitle}
        filterValue={headerInputValue}
        onChangeFilter={onChangeHeaderInput}
        busy={state.busy}
        focusKey={focusKey}
        placeholder={headerPlaceholder}
        onOpenSettings={() => {
          if (state.view === LauncherViews.SHORTCUTS || state.view === LauncherViews.SHORTCUT_BINDING) {
            goBack();
          } else {
            dispatch({ type: LauncherActionTypes.SET_VIEW, view: LauncherViews.SHORTCUTS });
          }
        }}
      />

      <div className="launcher-body">
        <div className="launcher-main">
          {mainPane}
          {showNoProjectResults ? <div className="launcher-no-results">No results</div> : null}
        </div>
      </div>

      {state.statusText ? (
        <div className="modal-overlay" onClick={() => dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null })}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="wizard-title">Estado de Git</div>
              <button 
                className="close-button"
                onClick={() => dispatch({ type: LauncherActionTypes.SET_STATUS_TEXT, statusText: null })}
                title="Cerrar (Esc)"
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <pre className="launcher-status-modal">{state.statusText}</pre>
            </div>
          </div>
        </div>
      ) : null}

      <FeedbackBar
        busy={state.busy}
        progress={state.progress}
        message={state.message}
        messageType={state.messageType}
      />

      <div className="launcher-hint">
        {navHint}
        {appVersion ? ` • v${appVersion}` : ''}
      </div>

      {state.showGitWizard ? (
        <GitConfigWizard onClose={() => dispatch({ type: LauncherActionTypes.SET_SHOW_GIT_WIZARD, show: false })} />
      ) : null}
    </div>
  );
}

