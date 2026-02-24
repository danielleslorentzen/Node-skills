import { SkillTree } from '@shared/types.js';
import * as treeStore from '../store/tree.store.js';

export function getTree(treeId: string): SkillTree | null {
  return treeStore.loadTree(treeId);
}

export function listTrees() {
  return treeStore.listTrees();
}

/** Build an adjacency list for a tree (undirected) */
export function buildAdjacency(tree: SkillTree): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const node of tree.nodes) {
    adj.set(node.id, new Set());
  }
  for (const edge of tree.edges) {
    adj.get(edge.source)!.add(edge.target);
    adj.get(edge.target)!.add(edge.source);
  }
  return adj;
}

/** Search nodes by query string (matches label or description, case-insensitive) */
export function searchNodes(tree: SkillTree, query: string): string[] {
  const q = query.toLowerCase();
  return tree.nodes
    .filter(n => n.label.toLowerCase().includes(q) || n.description.toLowerCase().includes(q))
    .map(n => n.id);
}
