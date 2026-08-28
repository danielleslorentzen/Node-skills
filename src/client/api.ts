import type { SkillTree, UserProgress, NodeState, TreeIssue } from '@shared/types.js';

const BASE = '/api';

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as any).error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export async function listTrees(): Promise<Array<{ id: string; name: string; description: string }>> {
  return json(`${BASE}/trees`);
}

export async function getTree(id: string): Promise<SkillTree> {
  return json(`${BASE}/trees/${id}`);
}

export interface ProgressResponse {
  tree: SkillTree;
  progress: UserProgress;
  nodeStates: Record<string, NodeState>;
  /** Data problems found by the server's validator; absent on older responses */
  issues?: TreeIssue[];
}

export async function getProgress(treeId: string): Promise<ProgressResponse> {
  return json(`${BASE}/progress/${treeId}`);
}

export async function unlockNode(treeId: string, nodeId: string): Promise<{ progress: UserProgress; nodeStates: Record<string, NodeState> }> {
  return json(`${BASE}/progress/${treeId}/unlock`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nodeId }),
  });
}

export async function respecNode(treeId: string, nodeId: string): Promise<{ progress: UserProgress; nodeStates: Record<string, NodeState> }> {
  return json(`${BASE}/progress/${treeId}/respec`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nodeId }),
  });
}

export async function resetProgress(treeId: string): Promise<{ progress: UserProgress; nodeStates: Record<string, NodeState> }> {
  return json(`${BASE}/progress/${treeId}/reset`, { method: 'POST' });
}

export async function searchNodes(treeId: string, query: string): Promise<{ matchingNodeIds: string[] }> {
  return json(`${BASE}/search/${treeId}/search?q=${encodeURIComponent(query)}`);
}
