import { getState, setState, subscribe } from './state.js';
import * as api from './api.js';
import { computeLayout } from './renderer/layout.js';
import { SkillTreeCanvas } from './renderer/canvas.js';
import { addUnlockAnimation } from './renderer/animation.js';
import { initSearch } from './ui/search.js';
import { initDetailPanel, showNode, hide as hideDetail } from './ui/detail-panel.js';
import { updateProgress } from './ui/progress-bar.js';

async function boot() {
  const canvas = document.getElementById('skill-canvas') as HTMLCanvasElement;
  const renderer = new SkillTreeCanvas(canvas);

  // Fetch tree + progress
  const data = await api.getProgress('cooking');
  const positions = computeLayout(data.tree);

  setState({
    tree: data.tree,
    progress: data.progress,
    nodeStates: data.nodeStates,
    nodePositions: positions,
  });

  renderer.setData(data.tree, positions, data.nodeStates);
  renderer.zoomToFit();

  const categoryMap: Record<string, import('@shared/types.js').Category> = {};
  for (const cat of data.tree.categories) categoryMap[cat.id] = cat;

  // Progress bar
  updateProgress(data.progress.unlockedNodeIds.length, data.tree.nodes.length);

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
      const state = s.nodeStates[id] ?? 'locked';
      showNode(node, state, categoryMap[node.category]);
    }
  });

  // Node click
  renderer.onNodeClick(async (id) => {
    if (!id) {
      setState({ selectedNodeId: null });
      hideDetail();
      return;
    }
    setState({ selectedNodeId: id });
    const s = getState();
    const node = s.tree!.nodes.find(n => n.id === id)!;
    const state = s.nodeStates[id] ?? 'locked';
    showNode(node, state, categoryMap[node.category]);

    // Auto-unlock available nodes on click
    if (state === 'available') {
      await doUnlock(id);
    }
  });

  // Detail panel actions (unlock / respec buttons)
  initDetailPanel(async (nodeId, action) => {
    if (action === 'unlock') await doUnlock(nodeId);
    else if (action === 'respec') await doRespec(nodeId);
  });

  async function doUnlock(nodeId: string) {
    try {
      const res = await api.unlockNode('cooking', nodeId);
      addUnlockAnimation(nodeId);
      setState({
        progress: res.progress,
        nodeStates: res.nodeStates,
      });
      // Refresh detail panel
      const s = getState();
      const node = s.tree!.nodes.find(n => n.id === nodeId)!;
      showNode(node, s.nodeStates[nodeId], categoryMap[node.category]);
    } catch (e: any) {
      console.error('Unlock failed:', e.message);
    }
  }

  async function doRespec(nodeId: string) {
    try {
      const res = await api.respecNode('cooking', nodeId);
      setState({
        progress: res.progress,
        nodeStates: res.nodeStates,
      });
      const s = getState();
      const node = s.tree!.nodes.find(n => n.id === nodeId)!;
      showNode(node, s.nodeStates[nodeId], categoryMap[node.category]);
    } catch (e: any) {
      console.error('Respec failed:', e.message);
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
