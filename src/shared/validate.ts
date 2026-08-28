import type { SkillTree, NodeTier, TreeIssue } from './types.js';

export type { TreeIssue, IssueLevel } from './types.js';

/** Tiers the renderer knows how to draw */
export const KNOWN_TIERS: readonly NodeTier[] = ['basic', 'notable', 'keystone'];

/**
 * Check a tree for problems that would otherwise fail silently at render time.
 *
 * The renderer is deliberately forgiving — it skips nodes it can't place and
 * falls back to a default angle for unknown categories — which means a typo in
 * a dataset produces a plausible-looking but wrong tree. This surfaces those
 * cases instead. Errors mean something will render incorrectly or not at all;
 * warnings mean the tree is valid but probably not what the author intended.
 */
export function validateTree(tree: SkillTree): TreeIssue[] {
  const issues: TreeIssue[] = [];
  const err = (code: string, message: string, nodeId?: string) =>
    issues.push({ level: 'error', code, message, nodeId });
  const warn = (code: string, message: string, nodeId?: string) =>
    issues.push({ level: 'warning', code, message, nodeId });

  const nodes = tree.nodes ?? [];
  const categories = tree.categories ?? [];

  // --- categories ---
  const categoryIds = new Set<string>();
  for (const cat of categories) {
    if (!cat.id) {
      err('category-missing-id', 'A category has no id');
      continue;
    }
    if (categoryIds.has(cat.id)) {
      err('duplicate-category-id', `Duplicate category id "${cat.id}"`);
    }
    categoryIds.add(cat.id);
  }

  if (categories.length === 0 && nodes.length > 0) {
    err(
      'no-categories',
      'Tree has nodes but no categories — every node will fall back to the same position',
    );
  }

  // --- nodes ---
  const nodeIds = new Set<string>();
  const usedCategories = new Set<string>();

  for (const node of nodes) {
    if (!node.id) {
      err('node-missing-id', 'A node has no id');
      continue;
    }
    if (nodeIds.has(node.id)) {
      err('duplicate-node-id', `Duplicate node id "${node.id}"`, node.id);
    }
    nodeIds.add(node.id);

    if (!KNOWN_TIERS.includes(node.tier)) {
      err(
        'unknown-tier',
        `Node "${node.id}" has tier "${node.tier}" — expected one of ${KNOWN_TIERS.join(', ')}. It will not be drawn.`,
        node.id,
      );
    }

    if (!node.category) {
      err('node-missing-category', `Node "${node.id}" has no category`, node.id);
    } else if (!categoryIds.has(node.category)) {
      err(
        'unknown-category',
        `Node "${node.id}" references category "${node.category}", which the tree does not define. It will be placed in the wrong sector.`,
        node.id,
      );
    } else {
      usedCategories.add(node.category);
    }

    if (!node.label) {
      warn('node-missing-label', `Node "${node.id}" has no label`, node.id);
    }
  }

  // --- start node ---
  if (!tree.startNodeId) {
    err('no-start-node', 'Tree has no startNodeId');
  } else if (!nodeIds.has(tree.startNodeId)) {
    err(
      'missing-start-node',
      `startNodeId "${tree.startNodeId}" does not match any node in the tree`,
    );
  }

  // --- unused categories ---
  for (const cat of categories) {
    if (cat.id && !usedCategories.has(cat.id)) {
      warn(
        'empty-category',
        `Category "${cat.id}" has no nodes — it will render as an empty sector`,
      );
    }
  }

  return issues;
}

/** True if any issue would make the tree render incorrectly */
export function hasErrors(issues: TreeIssue[]): boolean {
  return issues.some(i => i.level === 'error');
}

/** Render issues as an indented, human-readable block for logs or the console */
export function formatIssues(treeId: string, issues: TreeIssue[]): string {
  if (issues.length === 0) return `Tree "${treeId}": no issues`;
  const errors = issues.filter(i => i.level === 'error');
  const warnings = issues.filter(i => i.level === 'warning');
  const lines = [
    `Tree "${treeId}": ${errors.length} error(s), ${warnings.length} warning(s)`,
    ...issues.map(i => `  [${i.level}] ${i.code}: ${i.message}`),
  ];
  return lines.join('\n');
}
