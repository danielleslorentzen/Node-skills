/** Visual weight / importance of a skill node */
export type NodeTier = 'basic' | 'notable' | 'keystone';

/** Computed display state (not persisted) */
export type NodeState = 'unlocked' | 'available' | 'locked';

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

/** Undirected connection between two nodes */
export interface SkillEdge {
  id: string;
  source: string; // node ID
  target: string; // node ID
}

/** Complete skill tree definition (loaded from JSON) */
export interface SkillTree {
  id: string;
  name: string;
  description: string;
  startNodeId: string;
  categories: Category[];
  nodes: SkillNode[];
  edges: SkillEdge[];
}

/** Persisted user progress for a single tree */
export interface UserProgress {
  treeId: string;
  unlockedNodeIds: string[];
}

/** API response for a node with its computed state */
export interface NodeWithState extends SkillNode {
  state: NodeState;
}

/** API response: full tree with computed node states */
export interface TreeWithProgress {
  tree: SkillTree;
  progress: UserProgress;
  nodeStates: Record<string, NodeState>;
}
