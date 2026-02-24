import { NodeState, SkillTree, UserProgress } from '@shared/types.js';
import * as progressStore from '../store/progress.store.js';
import { buildAdjacency } from './tree.service.js';

/** Get current progress, auto-unlocking the start node if fresh */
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
  const unlocked = new Set(progress.unlockedNodeIds);
  const adj = buildAdjacency(tree);
  const states: Record<string, NodeState> = {};

  for (const node of tree.nodes) {
    if (unlocked.has(node.id)) {
      states[node.id] = 'unlocked';
    } else {
      // Available if at least one neighbor is unlocked
      const neighbors = adj.get(node.id) ?? new Set();
      const isAvailable = [...neighbors].some(nid => unlocked.has(nid));
      states[node.id] = isAvailable ? 'available' : 'locked';
    }
  }
  return states;
}

/** Unlock a node — returns an error string if invalid, null on success */
export function unlockNode(tree: SkillTree, nodeId: string): string | null {
  const node = tree.nodes.find(n => n.id === nodeId);
  if (!node) return `Node "${nodeId}" not found in tree "${tree.id}"`;

  const progress = getProgress(tree);
  if (progress.unlockedNodeIds.includes(nodeId)) return `Node "${nodeId}" is already unlocked`;

  const states = computeNodeStates(tree, progress);
  if (states[nodeId] !== 'available') {
    return `Node "${nodeId}" is not available — it must be adjacent to an unlocked node`;
  }

  progress.unlockedNodeIds.push(nodeId);
  progressStore.saveProgress(progress);
  return null;
}

/**
 * Respec (de-allocate) a node.
 * Only allowed if the node is a leaf in the unlocked subgraph
 * (removing it won't disconnect other unlocked nodes) and it's not the start node.
 */
export function respecNode(tree: SkillTree, nodeId: string): string | null {
  const progress = getProgress(tree);
  if (!progress.unlockedNodeIds.includes(nodeId)) return `Node "${nodeId}" is not unlocked`;
  if (nodeId === tree.startNodeId) return 'Cannot respec the start node';

  // Check that removing this node keeps the unlocked subgraph connected
  const adj = buildAdjacency(tree);
  const remaining = new Set(progress.unlockedNodeIds.filter(id => id !== nodeId));

  // BFS from start node through remaining
  const visited = new Set<string>();
  const queue = [tree.startNodeId];
  visited.add(tree.startNodeId);

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const neighbor of adj.get(current) ?? []) {
      if (remaining.has(neighbor) && !visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  if (visited.size !== remaining.size) {
    return `Removing "${nodeId}" would disconnect other unlocked nodes`;
  }

  progress.unlockedNodeIds = [...remaining];
  progressStore.saveProgress(progress);
  return null;
}

/** Reset all progress for a tree */
export function resetProgress(tree: SkillTree): void {
  progressStore.resetProgress(tree.id);
}
