export const CommitFlowSteps = Object.freeze({
  STAGE: 'stage',
  MESSAGE: 'message',
  SYNC_CONFIRM: 'sync_confirm',
  SYNC_BRANCH: 'sync_branch',
  SYNC_METHOD: 'sync_method',
});

function normalize(s) {
  return (s || '').toString().trim();
}

function normalizeBranchRef(name) {
  const n = normalize(name);
  if (n.startsWith('remotes/')) return n.slice('remotes/'.length);
  return n;
}

function fuzzyScore(query, text) {
  const q = normalize(query).toLowerCase();
  if (!q) return 0;
  const t = normalize(text).toLowerCase();
  let ti = 0;
  let score = 0;
  for (let qi = 0; qi < q.length; qi += 1) {
    const ch = q[qi];
    const found = t.indexOf(ch, ti);
    if (found === -1) return null;
    score += found === ti ? 2 : 1;
    ti = found + 1;
  }
  return score;
}

function fileStatusLabel(file) {
  const index = file?.index ?? ' ';
  const wd = file?.working_dir ?? ' ';
  const code = `${index}${wd}`.trim();
  if (!code) return null;
  return `Estado: ${code}`;
}

export function createCommitFlowFromStatus(status) {
  const files = Array.isArray(status?.files) ? status.files : [];
  const selectedByPath = {};
  return {
    step: CommitFlowSteps.STAGE,
    currentBranch: status?.current ?? null,
    files,
    selectedByPath,
    fileQuery: '',
    commitMessage: '',
    syncChoice: null,
    branchesAll: [],
    branchQuery: '',
    syncBranch: null,
    syncMethod: null,
  };
}

export function getSelectedFiles(flow) {
  const map = flow?.selectedByPath || {};
  return Object.keys(map).filter((k) => map[k]);
}

export function isAllSelected(flow) {
  const files = Array.isArray(flow?.files) ? flow.files : [];
  if (!files.length) return false;
  const map = flow?.selectedByPath || {};
  return files.every((f) => map[f.path]);
}

export function commitFlowReducer(flow, event) {
  const state = flow || null;
  if (!state) return state;
  const e = event || {};
  switch (e.type) {
    case 'SET_STEP':
      return { ...state, step: e.step };
    case 'SET_FILE_QUERY':
      return { ...state, fileQuery: e.value ?? '' };
    case 'TOGGLE_FILE': {
      const path = e.path;
      if (!path) return state;
      const selectedByPath = { ...(state.selectedByPath || {}) };
      selectedByPath[path] = !selectedByPath[path];
      if (!selectedByPath[path]) delete selectedByPath[path];
      return { ...state, selectedByPath };
    }
    case 'TOGGLE_ALL': {
      const files = Array.isArray(state.files) ? state.files : [];
      if (!files.length) return state;
      const allSelected = isAllSelected(state);
      if (allSelected) return { ...state, selectedByPath: {} };
      const selectedByPath = {};
      for (const f of files) {
        if (f?.path) selectedByPath[f.path] = true;
      }
      return { ...state, selectedByPath };
    }
    case 'SET_COMMIT_MESSAGE':
      return { ...state, commitMessage: e.value ?? '' };
    case 'SET_SYNC_CHOICE':
      return { ...state, syncChoice: e.value, branchQuery: '', syncBranch: null, syncMethod: null };
    case 'SET_BRANCH_QUERY':
      return { ...state, branchQuery: e.value ?? '' };
    case 'SET_BRANCHES_ALL':
      return { ...state, branchesAll: Array.isArray(e.branches) ? e.branches : [] };
    case 'SELECT_SYNC_BRANCH':
      return { ...state, syncBranch: e.branch ?? null, syncMethod: null };
    case 'SELECT_SYNC_METHOD':
      return { ...state, syncMethod: e.method ?? null };
    case 'RESET':
      return null;
    default:
      return state;
  }
}

export function buildStageItems(flow) {
  const files = Array.isArray(flow?.files) ? flow.files : [];
  const q = flow?.fileQuery ?? '';
  const filtered = q
    ? files.filter((f) => (f?.path || '').toLowerCase().includes(q.trim().toLowerCase()))
    : files;

  const selected = flow ? getSelectedFiles(flow).length : 0;
  const allSelected = flow ? isAllSelected(flow) : false;

  const items = [
    {
      id: '__continue__',
      kind: 'action',
      label: 'Continuar',
      description: selected ? `${selected} seleccionados` : 'Selecciona al menos 1 archivo',
      disabled: selected === 0,
      sticky: true,
    },
    {
      id: '__toggle_all__',
      kind: 'action',
      label: allSelected ? 'Deseleccionar todos' : 'Seleccionar todos',
      description: files.length ? `${files.length} archivos detectados` : 'No hay archivos',
    },
    ...filtered.map((f) => ({
      id: f.path,
      kind: 'file',
      path: f.path,
      label: f.path,
      description: fileStatusLabel(f),
    })),
  ];

  return items;
}

export function buildConfirmItems(flow) {
  const selected = flow ? getSelectedFiles(flow).length : 0;
  const msg = normalize(flow?.commitMessage);
  return [
    {
      id: '__confirm_commit__',
      kind: 'action',
      label: 'Commit + Push',
      description: msg ? `${selected} archivos · "${msg}"` : 'Escribe un mensaje de commit',
      disabled: !msg || selected === 0,
    },
  ];
}

export function buildSyncConfirmItems(flow) {
  return [
    { id: '__sync_yes__', kind: 'action', label: 'Sí', description: 'Elegir rama para merge/rebase' },
    { id: '__sync_no__', kind: 'action', label: 'No', description: 'Terminar el flujo' },
  ];
}

export function buildSyncBranchItems(flow) {
  const all = Array.isArray(flow?.branchesAll) ? flow.branchesAll : [];
  const current = normalize(flow?.currentBranch);
  const q = flow?.branchQuery ?? '';

  const branches = all
    .filter((name) => name && !name.includes('->'))
    .map((name) => normalizeBranchRef(name))
    .filter((name) => name && name !== current);

  const scored = branches
    .map((name) => {
      const score = fuzzyScore(q, name);
      return score === null ? null : { name, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  return scored.map(({ name }) => ({
    id: name,
    kind: 'branch',
    branch: name,
    label: name,
    description: name.includes('/') ? 'Remota' : 'Local',
  }));
}

export function buildSyncMethodItems(flow) {
  const branch = normalize(flow?.syncBranch);
  return [
    { id: '__merge__', kind: 'action', label: 'Merge', description: branch ? `git merge ${branch}` : 'Merge' },
    { id: '__rebase__', kind: 'action', label: 'Rebase', description: branch ? `git rebase ${branch}` : 'Rebase' },
  ];
}

export function normalizeSelectedSyncBranch(flow) {
  const name = normalize(flow?.syncBranch);
  return normalizeBranchRef(name);
}

