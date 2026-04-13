export const PushPullFlowSteps = Object.freeze({
  BRANCH: 'branch',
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

export function createPushPullFlow(type) {
  return {
    type, // 'push' | 'pull'
    step: PushPullFlowSteps.BRANCH,
    branchQuery: '',
    allBranches: [],
    selectedBranch: null,
  };
}

export function pushPullFlowReducer(flow, event) {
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
    case 'SELECT_BRANCH':
      return { ...state, selectedBranch: normalizeBranchRef(e.branch), branchQuery: '' };
    case 'RESET':
      return null;
    default:
      return state;
  }
}

export function buildBranchItems(flow, currentBranch) {
  const all = Array.isArray(flow?.allBranches) ? flow.allBranches : [];
  const q = flow?.branchQuery ?? '';
  
  const branches = all
    .filter((name) => name && !name.includes('->'))
    .map((name) => normalizeBranchRef(name))
    .filter(Boolean);

  const uniqueBranches = [...new Set(branches)];

  const scored = uniqueBranches
    .map((name) => {
      const score = fuzzyScore(q, name);
      return score === null ? null : { name, score, isCurrent: name === currentBranch };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isCurrent && !b.isCurrent) return -1;
      if (!a.isCurrent && b.isCurrent) return 1;
      return b.score - a.score || a.name.localeCompare(b.name);
    });

  return scored.map(({ name, isCurrent }) => ({
    id: name,
    kind: 'branch',
    branch: name,
    label: name,
    description: isCurrent ? 'Rama actual' : (name.includes('/') ? 'Remota' : 'Local'),
  }));
}

export function normalizeSelectedBranch(flow) {
  return normalizeBranchRef(flow?.selectedBranch);
}
