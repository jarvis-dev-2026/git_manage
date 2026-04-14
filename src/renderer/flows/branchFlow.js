export const BranchFlowSteps = Object.freeze({
  BASE: 'base',
  NAME: 'name',
});

function normalize(s) {
  return (s || '').toString().trim();
}

function normalizeBranchRef(name) {
  const n = normalize(name);
  if (n.startsWith('remotes/')) return n.slice(8);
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

export function createBranchFlow() {
  return {
    step: BranchFlowSteps.BASE,
    baseBranch: null,
    branchQuery: '',
    allBranches: [],
    newBranchName: '',
  };
}

export function branchFlowReducer(flow, event) {
  const state = flow || null;
  if (!state) return state;
  const e = event || {};
  switch (e.type) {
    case 'SET_STEP':
      return { ...state, step: e.step };
    case 'SET_BRANCH_QUERY':
      return { ...state, branchQuery: e.value ?? '' };
    case 'SET_ALL_BRANCHES':
      return { ...state, allBranches: Array.isArray(e.branches) ? e.branches : [] };
    case 'SELECT_BASE_BRANCH':
      return { ...state, baseBranch: e.branch ? e.branch : '', branchQuery: '' };
    case 'SET_NEW_BRANCH_NAME':
      return { ...state, newBranchName: e.value ?? '' };
    case 'RESET':
      return null;
    default:
      return state;
  }
}

export function buildBaseBranchItems(flow) {
  const all = Array.isArray(flow?.allBranches) ? flow.allBranches : [];
  const q = flow?.branchQuery ?? '';
  const branches = all
    .filter((name) => name && !name.includes('->'))
    .map((name) => name.trim())
    .filter(Boolean);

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
    label: normalizeBranchRef(name),
    description: name.includes('/') ? `Remota (${name})` : 'Local',
  }));
}

export function validateNewBranchName(name) {
  const n = normalize(name);
  if (!n) return { ok: false, reason: 'El nombre no puede estar vacío' };
  if (n.length > 250) return { ok: false, reason: 'El nombre es demasiado largo' };
  if (/\s/.test(n)) return { ok: false, reason: 'Evita espacios en el nombre' };
  if (n.endsWith('/') || n.endsWith('.')) return { ok: false, reason: 'No puede terminar con / o .' };
  if (n.startsWith('-')) return { ok: false, reason: 'No puede empezar con -' };
  if (n.includes('..')) return { ok: false, reason: 'No puede contener ..' };
  if (n.includes('@{')) return { ok: false, reason: 'No puede contener @{' };
  if (/[~^:?*\[\]\\]/.test(n)) return { ok: false, reason: 'Contiene caracteres no permitidos' };
  return { ok: true };
}

export function normalizeBaseBranch(flow) {
  return flow?.baseBranch ? flow.baseBranch : '';
}

