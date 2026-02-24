import type { SkillTree, UserProgress, NodeState } from '@shared/types.js';

export interface AppState {
  tree: SkillTree | null;
  progress: UserProgress | null;
  nodeStates: Record<string, NodeState>;
  nodePositions: Record<string, { x: number; y: number }>;
  hoveredNodeId: string | null;
  selectedNodeId: string | null;
  searchQuery: string;
  searchMatchIds: Set<string>;
}

const state: AppState = {
  tree: null,
  progress: null,
  nodeStates: {},
  nodePositions: {},
  hoveredNodeId: null,
  selectedNodeId: null,
  searchQuery: '',
  searchMatchIds: new Set(),
};

type Listener = () => void;
const listeners: Listener[] = [];

export function getState(): Readonly<AppState> {
  return state;
}

export function setState(partial: Partial<AppState>): void {
  Object.assign(state, partial);
  for (const fn of listeners) fn();
}

export function subscribe(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx >= 0) listeners.splice(idx, 1);
  };
}
