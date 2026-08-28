import type { Category } from '@shared/types.js';
import { getState, setState, subscribe } from './state.js';
import * as api from './api.js';
import { computeRingLayout } from './renderer/layout.js';
import { SkillTreeCanvas } from './renderer/canvas.js';
import { addUnlockAnimation } from './renderer/animation.js';
import { initSearch } from './ui/search.js';
import { initDetailPanel, showNode, hide as hideDetail } from './ui/detail-panel.js';
import { updateProgress } from './ui/progress-bar.js';
import { showIssues, showLoadError, hideNotice } from './ui/notice.js';

/** Query-string key selecting which dataset to display */
const TREE_PARAM = 'tree';

/** The tree currently on screen — every API call is scoped to this */
let currentTreeId = '';
let categoryMap: Record<string, Category> = {};

/** Tree id from ?tree=…, or null to fall back to the first available tree */
function requestedTreeId(): string | null {
  return new URLSearchParams(window.location.search).get(TREE_PARAM);
}

/** Reflect the active tree in the URL so it can be linked and reloaded */
function syncUrl(treeId: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set(TREE_PARAM, treeId);
  window.history.replaceState({}, '', url);
}

async function boot() {
  const canvas = document.getElementById('skill-canvas') as HTMLCanvasElement;
  const picker = document.getElementById('tree-picker') as HTMLSelectElement;
  const renderer = new SkillTreeCanvas(canvas);

  // Which datasets exist? The picker only earns its space when there's a choice.
  let available: Array<{ id: string; name: string }> = [];
  try {
    available = await api.listTrees();
  } catch (e) {
    console.error('Could not list trees:', (e as Error).message);
  }

  if (available.length > 1) {
    picker.innerHTML = available
      .map(t => `<option value="${t.id}">${t.name}</option>`)
      .join('');
    picker.classList.remove('hidden');
    picker.addEventListener('change', () => {
      void loadTree(picker.value);
    });
  }

  /** Fetch a tree, lay it out, and hand it to the renderer */
  async function loadTree(treeId: string): Promise<void> {
    try {
      const data = await api.getProgress(treeId);

      currentTreeId = data.tree.id;
      categoryMap = {};
      for (const cat of data.tree.categories) categoryMap[cat.id] = cat;

      const layout = computeRingLayout(data.tree);

      setState({
        tree: data.tree,
        progress: data.progress,
        nodeStates: data.nodeStates,
        nodePositions: layout.positions,
        selectedNodeId: null,
        hoveredNodeId: null,
        searchQuery: '',
        searchMatchIds: new Set(),
      });

      renderer.setData(data.tree, layout, data.nodeStates);
      renderer.setSearchMatchIds(new Set());
      renderer.zoomToFit();

      updateProgress(data.progress.unlockedNodeIds.length, data.tree.nodes.length);
      hideDetail();

      picker.value = currentTreeId;
      syncUrl(currentTreeId);
      document.title = `${data.tree.name} — Skill Tree`;

      // Dataset problems the renderer would otherwise swallow
      hideNotice();
      showIssues(currentTreeId, data.issues ?? []);
    } catch (e) {
      showLoadError(treeId, (e as Error).message);
      throw e;
    }
  }

  // Prefer ?tree=…; otherwise open whatever dataset is available first
  const initial = requestedTreeId() ?? available[0]?.id;
  if (!initial) {
    showLoadError('(none)', 'No skill trees found. Add a data/<id>.json file and restart the server.');
    return;
  }
  await loadTree(initial);

  // State → renderer sync
  subscribe(() => {
    const s = getState();
    if (s.tree) {
      renderer.setNodeStates(s.nodeStates);
      renderer.setSearchMatchIds(s.searchMatchIds);
    }
    if (s.progress && s.tree) {
      updateProgress(s.progress.unlockedNodeIds.length, s.tree.nodes.length);
    }
  });

  // Node hover
  renderer.onNodeHover((id) => {
    setState({ hoveredNodeId: id });
    if (id) {
      const s = getState();
      const node = s.tree!.nodes.find(n => n.id === id)!;
      const state = s.nodeStates[id] ?? 'unlearned';
      showNode(node, state, categoryMap[node.category]);
    }
  });

  // Node click — auto-learn unlearned nodes, show detail panel
  renderer.onNodeClick(async (id) => {
    if (!id) {
      setState({ selectedNodeId: null });
      hideDetail();
      return;
    }
    setState({ selectedNodeId: id });
    const s = getState();
    const node = s.tree!.nodes.find(n => n.id === id)!;
    const state = s.nodeStates[id] ?? 'unlearned';
    showNode(node, state, categoryMap[node.category]);

    if (state === 'unlearned') {
      await doLearn(id);
    }
  });

  // Detail panel actions (learn / remove buttons)
  initDetailPanel(async (nodeId, action) => {
    if (action === 'unlock') await doLearn(nodeId);
    else if (action === 'respec') await doUnlearn(nodeId);
  });

  async function doLearn(nodeId: string) {
    try {
      const res = await api.unlockNode(currentTreeId, nodeId);
      addUnlockAnimation(nodeId);
      setState({
        progress: res.progress,
        nodeStates: res.nodeStates,
      });
      const s = getState();
      const node = s.tree!.nodes.find(n => n.id === nodeId)!;
      showNode(node, s.nodeStates[nodeId], categoryMap[node.category]);
    } catch (e: any) {
      console.error('Learn failed:', e.message);
    }
  }

  async function doUnlearn(nodeId: string) {
    try {
      const res = await api.respecNode(currentTreeId, nodeId);
      setState({
        progress: res.progress,
        nodeStates: res.nodeStates,
      });
      const s = getState();
      const node = s.tree!.nodes.find(n => n.id === nodeId)!;
      showNode(node, s.nodeStates[nodeId], categoryMap[node.category]);
    } catch (e: any) {
      console.error('Unlearn failed:', e.message);
    }
  }

  // Search
  initSearch();

  // Zoom controls
  document.getElementById('zoom-in')!.addEventListener('click', () => {
    renderer.camera.zoom = Math.min(4, renderer.camera.zoom * 1.3);
  });
  document.getElementById('zoom-out')!.addEventListener('click', () => {
    renderer.camera.zoom = Math.max(0.15, renderer.camera.zoom / 1.3);
  });
  document.getElementById('zoom-fit')!.addEventListener('click', () => {
    renderer.zoomToFit();
  });
}

boot().catch(err => console.error('Failed to boot skill tree:', err));
