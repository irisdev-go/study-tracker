const STORAGE_KEY = 'study-ledger-v1';

export const initialState = {
  tasks: [],
  logs: {},
};

export const storage = {
  load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(initialState);

    try {
      return normalizeState(JSON.parse(raw));
    } catch {
      return structuredClone(initialState);
    }
  },
  save(nextState) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  },
};

export function normalizeState(input) {
  return {
    tasks: Array.isArray(input?.tasks) ? input.tasks : [],
    logs: input?.logs && typeof input.logs === 'object' ? input.logs : {},
  };
}
