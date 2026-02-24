import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { SkillTree, UserProgress } from '@shared/types.js';

// Inline mock progress store so we don't depend on filesystem
const store: Record<string, UserProgress> = {};

vi.mock('../../src/server/store/progress.store.js', () => ({
  getProgress: (treeId: string): UserProgress =>
    store[treeId] ?? { treeId, unlockedNodeIds: [] },
  saveProgress: (p: UserProgress) => {
    store[p.treeId] = p;
  },
  resetProgress: (treeId: string) => {
    delete store[treeId];
  },
}));

// Import after mock setup
const progressService = await import('../../src/server/services/progress.service.js');

/** Minimal tree for testing */
function makeTree(): SkillTree {
  return {
    id: 'test',
    name: 'Test Tree',
    description: 'A test tree',
    startNodeId: 'A',
    categories: [{ id: 'cat', label: 'Cat', color: '#fff' }],
    nodes: [
      { id: 'A', label: 'A', description: '', tier: 'basic', category: 'cat' },
      { id: 'B', label: 'B', description: '', tier: 'basic', category: 'cat' },
      { id: 'C', label: 'C', description: '', tier: 'notable', category: 'cat' },
      { id: 'D', label: 'D', description: '', tier: 'keystone', category: 'cat' },
    ],
    edges: [
      { id: 'e1', source: 'A', target: 'B' },
      { id: 'e2', source: 'B', target: 'C' },
      { id: 'e3', source: 'C', target: 'D' },
    ],
  };
}

describe('progress.service', () => {
  beforeEach(() => {
    // Clear in-memory store
    for (const key of Object.keys(store)) delete store[key];
  });

  it('auto-unlocks start node on fresh progress', () => {
    const tree = makeTree();
    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toContain('A');
  });

  it('computeNodeStates marks neighbors of unlocked nodes as available', () => {
    const tree = makeTree();
    const progress = progressService.getProgress(tree);
    const states = progressService.computeNodeStates(tree, progress);

    expect(states['A']).toBe('unlocked');
    expect(states['B']).toBe('available');
    expect(states['C']).toBe('locked');
    expect(states['D']).toBe('locked');
  });

  it('unlockNode succeeds for an available node', () => {
    const tree = makeTree();
    progressService.getProgress(tree); // seed start node

    const err = progressService.unlockNode(tree, 'B');
    expect(err).toBeNull();

    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toContain('B');
  });

  it('unlockNode rejects a locked (non-adjacent) node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.unlockNode(tree, 'C');
    expect(err).toContain('not available');
  });

  it('unlockNode rejects an already-unlocked node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.unlockNode(tree, 'A');
    expect(err).toContain('already unlocked');
  });

  it('respecNode removes a leaf node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);
    progressService.unlockNode(tree, 'B');

    const err = progressService.respecNode(tree, 'B');
    expect(err).toBeNull();

    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).not.toContain('B');
  });

  it('respecNode rejects the start node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.respecNode(tree, 'A');
    expect(err).toContain('start node');
  });

  it('respecNode rejects if removal would disconnect the graph', () => {
    const tree = makeTree();
    progressService.getProgress(tree);
    progressService.unlockNode(tree, 'B');
    progressService.unlockNode(tree, 'C');

    // Removing B would disconnect C from A
    const err = progressService.respecNode(tree, 'B');
    expect(err).toContain('disconnect');
  });

  it('resetProgress clears everything and re-seeds start node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);
    progressService.unlockNode(tree, 'B');
    progressService.unlockNode(tree, 'C');

    progressService.resetProgress(tree);
    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toEqual(['A']);
  });
});
