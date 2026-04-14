export const LauncherViews = Object.freeze({
  PROJECTS: 'projects',
  ACTIONS: 'actions',
  BRANCHES: 'branches',
  EDITORS: 'editors',
  SHORTCUTS: 'shortcuts',
  SHORTCUT_BINDING: 'shortcut_binding',
  COMMIT_STAGE: 'commit_stage',
  COMMIT_MESSAGE: 'commit_message',
  COMMIT_SYNC_CONFIRM: 'commit_sync_confirm',
  COMMIT_SYNC_BRANCH: 'commit_sync_branch',
  COMMIT_SYNC_METHOD: 'commit_sync_method',
  BRANCH_FROM_BASE: 'branch_from_base',
  BRANCH_FROM_NAME: 'branch_from_name',
  PUSH_PULL_BRANCH: 'push_pull_branch',
});

export function createInitialLauncherState() {
  return {
    view: LauncherViews.PROJECTS,
    selectedProject: null,
    currentBranch: null,
    selectedIndex: 0,
    filter: '',
    busy: false,
    message: null,
    messageType: 'info',
    progress: null,
    projects: [],
    branches: [],
    editors: [],
    shortcuts: { version: 1, bindings: {} },
    shortcutEditingActionId: null,
    shortcutIntentActionId: null,
    statusText: null,
    gitConfig: null,
    showGitWizard: false,
    commitFlow: null,
    branchFlow: null,
    pushPullFlow: null,
  };
}

export const LauncherActionTypes = Object.freeze({
  SET_VIEW: 'SET_VIEW',
  SET_SELECTED_INDEX: 'SET_SELECTED_INDEX',
  SET_FILTER: 'SET_FILTER',
  SET_BUSY: 'SET_BUSY',
  SET_MESSAGE: 'SET_MESSAGE',
  SET_PROGRESS: 'SET_PROGRESS',
  SET_PROJECTS: 'SET_PROJECTS',
  SET_SELECTED_PROJECT: 'SET_SELECTED_PROJECT',
  SET_CURRENT_BRANCH: 'SET_CURRENT_BRANCH',
  SET_BRANCHES: 'SET_BRANCHES',
  SET_EDITORS: 'SET_EDITORS',
  SET_SHORTCUTS: 'SET_SHORTCUTS',
  SET_SHORTCUT_EDITING: 'SET_SHORTCUT_EDITING',
  SET_SHORTCUT_INTENT: 'SET_SHORTCUT_INTENT',
  SET_STATUS_TEXT: 'SET_STATUS_TEXT',
  SET_GIT_CONFIG: 'SET_GIT_CONFIG',
  SET_SHOW_GIT_WIZARD: 'SET_SHOW_GIT_WIZARD',
  RESET_CONTEXT: 'RESET_CONTEXT',
  SET_COMMIT_FLOW: 'SET_COMMIT_FLOW',
  SET_BRANCH_FLOW: 'SET_BRANCH_FLOW',
  SET_PUSH_PULL_FLOW: 'SET_PUSH_PULL_FLOW',
});

export function launcherReducer(state, action) {
  switch (action.type) {
    case LauncherActionTypes.SET_VIEW:
      return {
        ...state,
        view: action.view,
        selectedIndex: 0,
        filter: '',
        progress: null,
        message: null,
        messageType: 'info',
      };
    case LauncherActionTypes.SET_SELECTED_INDEX:
      return { ...state, selectedIndex: action.selectedIndex };
    case LauncherActionTypes.SET_FILTER:
      return { ...state, filter: action.filter, selectedIndex: 0 };
    case LauncherActionTypes.SET_BUSY:
      return { ...state, busy: action.busy };
    case LauncherActionTypes.SET_MESSAGE:
      return {
        ...state,
        message: action.message,
        messageType: action.messageType ?? 'info',
      };
    case LauncherActionTypes.SET_PROGRESS:
      return { ...state, progress: action.progress };
    case LauncherActionTypes.SET_PROJECTS:
      return { ...state, projects: action.projects ?? [] };
    case LauncherActionTypes.SET_SELECTED_PROJECT:
      return { ...state, selectedProject: action.project };
    case LauncherActionTypes.SET_CURRENT_BRANCH:
      return { ...state, currentBranch: action.branch ?? null };
    case LauncherActionTypes.SET_BRANCHES:
      return { ...state, branches: action.branches ?? [] };
    case LauncherActionTypes.SET_EDITORS:
      return { ...state, editors: action.editors ?? [] };
    case LauncherActionTypes.SET_SHORTCUTS:
      return { ...state, shortcuts: action.shortcuts ?? { version: 1, bindings: {} } };
    case LauncherActionTypes.SET_SHORTCUT_EDITING:
      return { ...state, shortcutEditingActionId: action.actionId ?? null };
    case LauncherActionTypes.SET_SHORTCUT_INTENT:
      return { ...state, shortcutIntentActionId: action.actionId ?? null };
    case LauncherActionTypes.SET_STATUS_TEXT:
      return { ...state, statusText: action.statusText ?? null };
    case LauncherActionTypes.SET_GIT_CONFIG:
      return { ...state, gitConfig: action.gitConfig ?? null };
    case LauncherActionTypes.SET_SHOW_GIT_WIZARD:
      return { ...state, showGitWizard: Boolean(action.show) };
    case LauncherActionTypes.SET_COMMIT_FLOW:
      return { ...state, commitFlow: action.commitFlow ?? null };
    case LauncherActionTypes.SET_BRANCH_FLOW:
      return { ...state, branchFlow: action.branchFlow ?? null };
    case LauncherActionTypes.SET_PUSH_PULL_FLOW:
      return { ...state, pushPullFlow: action.pushPullFlow ?? null };
    case LauncherActionTypes.RESET_CONTEXT:
      return {
        ...state,
        selectedProject: null,
        currentBranch: null,
        selectedIndex: 0,
        filter: '',
        busy: false,
        message: null,
        messageType: 'info',
        progress: null,
        branches: [],
        editors: [],
        shortcutEditingActionId: null,
        shortcutIntentActionId: null,
        statusText: null,
        commitFlow: null,
        branchFlow: null,
        pushPullFlow: null,
      };
    default:
      return state;
  }
}

