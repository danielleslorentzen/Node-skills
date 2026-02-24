import * as api from '../api.js';
import { getState, setState } from '../state.js';

let debounceTimer: ReturnType<typeof setTimeout> | null = null;

export function initSearch() {
  const input = document.getElementById('search-input') as HTMLInputElement;
  const clearBtn = document.getElementById('search-clear') as HTMLButtonElement;

  input.addEventListener('input', () => {
    const q = input.value.trim();
    setState({ searchQuery: q });

    if (debounceTimer) clearTimeout(debounceTimer);
    if (!q) {
      setState({ searchMatchIds: new Set() });
      return;
    }

    debounceTimer = setTimeout(async () => {
      const { tree } = getState();
      if (!tree) return;
      try {
        const { matchingNodeIds } = await api.searchNodes(tree.id, q);
        setState({ searchMatchIds: new Set(matchingNodeIds) });
      } catch {
        // Silently ignore search errors
      }
    }, 200);
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    setState({ searchQuery: '', searchMatchIds: new Set() });
  });
}
