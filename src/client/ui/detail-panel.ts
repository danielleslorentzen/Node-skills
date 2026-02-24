import type { SkillNode, NodeState, Category } from '@shared/types.js';

const panel = () => document.getElementById('detail-panel')!;
const title = () => document.getElementById('detail-title')!;
const desc = () => document.getElementById('detail-description')!;
const badge = () => document.getElementById('detail-tier-badge')!;
const catEl = () => document.getElementById('detail-category')!;
const actionBtn = () => document.getElementById('detail-action') as HTMLButtonElement;

export type ActionCallback = (nodeId: string, action: 'unlock' | 'respec') => void;
let actionCb: ActionCallback = () => {};
let currentNodeId: string | null = null;

export function initDetailPanel(onAction: ActionCallback) {
  actionCb = onAction;
  actionBtn().addEventListener('click', () => {
    if (!currentNodeId) return;
    const btn = actionBtn();
    if (btn.classList.contains('unlock')) actionCb(currentNodeId, 'unlock');
    else if (btn.classList.contains('respec')) actionCb(currentNodeId, 'respec');
  });
}

export function showNode(
  node: SkillNode,
  state: NodeState,
  category: Category | undefined,
) {
  currentNodeId = node.id;
  panel().classList.remove('hidden');
  title().textContent = node.label;
  desc().textContent = node.description;

  badge().textContent = node.tier;
  badge().className = '';
  badge().id = 'detail-tier-badge';
  badge().classList.add(node.tier);

  catEl().textContent = category?.label ?? node.category;
  if (category) {
    catEl().style.color = category.color;
  }

  const btn = actionBtn();
  btn.className = '';
  btn.id = 'detail-action';

  if (state === 'available') {
    btn.classList.add('unlock');
    btn.textContent = 'Unlock Skill';
    btn.classList.remove('hidden');
  } else if (state === 'unlocked') {
    btn.classList.add('respec');
    btn.textContent = 'Respec';
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

export function hide() {
  panel().classList.add('hidden');
  currentNodeId = null;
}
