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
  };
}

describe('progress.service', () => {
  beforeEach(() => {
    // Clear in-memory store
    for (const key of Object.keys(store)) delete store[key];
  });

  it('auto-marks start node on fresh progress', () => {
    const tree = makeTree();
    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toContain('A');
  });

  it('computeNodeStates marks learned nodes correctly', () => {
    const tree = makeTree();
    const progress = progressService.getProgress(tree);
    const states = progressService.computeNodeStates(tree, progress);

    expect(states['A']).toBe('learned');
    expect(states['B']).toBe('unlearned');
    expect(states['C']).toBe('unlearned');
    expect(states['D']).toBe('unlearned');
  });

  it('unlockNode marks any node as learned', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.unlockNode(tree, 'C');
    expect(err).toBeNull();

    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toContain('C');
  });

  it('unlockNode rejects an already-learned node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.unlockNode(tree, 'A');
    expect(err).toContain('already learned');
  });

  it('unlockNode rejects an unknown node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.unlockNode(tree, 'MISSING');
    expect(err).toContain('not found');
  });

  it('respecNode removes a learned node', () => {
    const tree = makeTree();
    progressService.getProgress(tree);
    progressService.unlockNode(tree, 'B');

    const err = progressService.respecNode(tree, 'B');
    expect(err).toBeNull();

    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).not.toContain('B');
  });

  it('respecNode rejects a node that is not learned', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    const err = progressService.respecNode(tree, 'C');
    expect(err).toContain('not learned');
  });

  it('can learn multiple nodes in any order regardless of tier', () => {
    const tree = makeTree();
    progressService.getProgress(tree);

    expect(progressService.unlockNode(tree, 'D')).toBeNull();
    expect(progressService.unlockNode(tree, 'B')).toBeNull();

    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toContain('B');
    expect(progress.unlockedNodeIds).toContain('D');
  });

  it('resetProgress clears all learned nodes', () => {
    const tree = makeTree();
    progressService.getProgress(tree);
    progressService.unlockNode(tree, 'B');
    progressService.unlockNode(tree, 'C');

    progressService.resetProgress(tree);
    const progress = progressService.getProgress(tree);
    expect(progress.unlockedNodeIds).toEqual(['A']);
  });
});
