/** Visual weight / importance of a skill node */
export type NodeTier = 'basic' | 'notable' | 'keystone';

/** Computed display state (not persisted) */
export type NodeState = 'learned' | 'unlearned';

/** Color-coded grouping of related nodes */
export interface Category {
  id: string;
  label: string;
  color: string; // hex
}

/** A single skill in the tree */
export interface SkillNode {
  id: string;
  label: string;
  description: string;
  tier: NodeTier;
  category: string; // references Category.id
  metadata?: Record<string, unknown>;
}

/** Complete skill tree definition (loaded from JSON) */
export interface SkillTree {
  id: string;
  name: string;
  description: string;
  startNodeId: string;
  categories: Category[];
  nodes: SkillNode[];
}

/** Persisted user progress for a single tree */
export interface UserProgress {
  treeId: string;
  unlockedNodeIds: string[];
}

/** Severity of a data problem found in a tree definition */
export type IssueLevel = 'error' | 'warning';

/** A data problem found in a tree definition — see shared/validate.ts */
export interface TreeIssue {
  level: IssueLevel;
  /** Stable machine-readable identifier for the kind of problem */
  code: string;
  message: string;
  /** The offending node, when the issue is about one */
  nodeId?: string;
}

/** API response: full tree with computed node states */
export interface TreeWithProgress {
  tree: SkillTree;
  progress: UserProgress;
  nodeStates: Record<string, NodeState>;
  /** Data problems found when loading the tree; empty or absent when clean */
  issues?: TreeIssue[];
}
