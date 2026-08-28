import { NodeState, SkillTree, UserProgress } from '@shared/types.js';
import * as progressStore from '../store/progress.store.js';

/** Get current progress, auto-marking the start node if fresh */
export function getProgress(tree: SkillTree): UserProgress {
  const progress = progressStore.getProgress(tree.id);
  if (progress.unlockedNodeIds.length === 0) {
    progress.unlockedNodeIds = [tree.startNodeId];
    progressStore.saveProgress(progress);
  }
  return progress;
}

/** Compute the state of every node given current progress */
export function computeNodeStates(
  tree: SkillTree,
  progress: UserProgress,
): Record<string, NodeState> {
  const learned = new Set(progress.unlockedNodeIds);
  const states: Record<string, NodeState> = {};
  for (const node of tree.nodes) {
    states[node.id] = learned.has(node.id) ? 'learned' : 'unlearned';
  }
  return states;
}

/** Mark a node as learned — returns an error string on failure, null on success */
export function unlockNode(tree: SkillTree, nodeId: string): string | null {
  const node = tree.nodes.find(n => n.id === nodeId);
  if (!node) return `Node "${nodeId}" not found in tree "${tree.id}"`;

  const progress = getProgress(tree);
  if (progress.unlockedNodeIds.includes(nodeId)) return `Node "${nodeId}" is already learned`;

  progress.unlockedNodeIds.push(nodeId);
  progressStore.saveProgress(progress);
  return null;
}

/** Remove a learned node — returns an error string on failure, null on success */
export function respecNode(tree: SkillTree, nodeId: string): string | null {
  const progress = getProgress(tree);
  if (!progress.unlockedNodeIds.includes(nodeId)) return `Node "${nodeId}" is not learned`;

  progress.unlockedNodeIds = progress.unlockedNodeIds.filter(id => id !== nodeId);
  progressStore.saveProgress(progress);
  return null;
}

/** Reset all progress for a tree */
export function resetProgress(tree: SkillTree): void {
  progressStore.resetProgress(tree.id);
}
