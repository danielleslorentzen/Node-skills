import { SkillTree, TreeIssue } from '@shared/types.js';
import { validateTree } from '@shared/validate.js';
import * as treeStore from '../store/tree.store.js';

export function getTree(treeId: string): SkillTree | null {
  return treeStore.loadTree(treeId);
}

export function listTrees() {
  return treeStore.listTrees();
}

/** Data problems in a tree definition; empty array when the tree is clean */
export function getTreeIssues(tree: SkillTree): TreeIssue[] {
  return validateTree(tree);
}

/** Search nodes by query string (matches label or description, case-insensitive) */
export function searchNodes(tree: SkillTree, query: string): string[] {
  const q = query.toLowerCase();
  return tree.nodes
    .filter(n => n.label.toLowerCase().includes(q) || n.description.toLowerCase().includes(q))
    .map(n => n.id);
}
