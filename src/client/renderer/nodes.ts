import type { SkillNode, NodeState, NodeTier, Category } from '@shared/types.js';

/** Pixel radius per tier */
export const TIER_RADIUS: Record<NodeTier, number> = {
  basic: 14,
  notable: 22,
  keystone: 30,
};

/** Draw all nodes and their labels */
export function drawNodes(
  ctx: CanvasRenderingContext2D,
  nodes: SkillNode[],
  positions: Record<string, { x: number; y: number }>,
  nodeStates: Record<string, NodeState>,
  categoryMap: Record<string, Category>,
  time: number,
  searchMatchIds: Set<string>,
  hoveredNodeId: string | null,
  zoom: number,
) {
  for (const node of nodes) {
    const pos = positions[node.id];
    if (!pos) continue;
    const state = nodeStates[node.id] ?? 'locked';
    const cat = categoryMap[node.category];
    const isSearchActive = searchMatchIds.size > 0;
    const isMatch = searchMatchIds.has(node.id);
    const isHovered = node.id === hoveredNodeId;

    drawNode(ctx, node, pos, state, cat, time, isSearchActive, isMatch, isHovered);
  }

  // Labels on top of all nodes (only when zoomed in enough)
  if (zoom > 0.45) {
    for (const node of nodes) {
      const pos = positions[node.id];
      if (!pos) continue;
      const state = nodeStates[node.id] ?? 'locked';
      const isSearchActive = searchMatchIds.size > 0;
      const isMatch = searchMatchIds.has(node.id);
      drawLabel(ctx, node, pos, state, isSearchActive, isMatch, zoom);
    }
  }
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  node: SkillNode,
  pos: { x: number; y: number },
  state: NodeState,
  cat: Category | undefined,
  time: number,
  isSearchActive: boolean,
  isMatch: boolean,
  isHovered: boolean,
) {
  const r = TIER_RADIUS[node.tier];
  const color = cat?.color ?? '#888';

  ctx.save();
  ctx.translate(pos.x, pos.y);

  // Dim non-matching nodes during search
  let alpha = 1;
  if (isSearchActive && !isMatch) alpha = 0.15;

  ctx.globalAlpha = alpha;

  // Glow for unlocked or hovered nodes
  if ((state === 'unlocked' || isHovered) && (!isSearchActive || isMatch)) {
    ctx.shadowColor = color;
    ctx.shadowBlur = isHovered ? 25 : 15;
  }

  // Search match pulse
  if (isSearchActive && isMatch) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.shadowColor = color;
    ctx.shadowBlur = 20 * pulse;
  }

  if (node.tier === 'keystone') {
    drawHexagon(ctx, r, state, color, time);
  } else if (node.tier === 'notable') {
    drawNotable(ctx, r, state, color, time);
  } else {
    drawBasic(ctx, r, state, color, time);
  }

  ctx.restore();
}

function drawBasic(
  ctx: CanvasRenderingContext2D,
  r: number,
  state: NodeState,
  color: string,
  time: number,
) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);

  if (state === 'unlocked') {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = brighten(color, 40);
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (state === 'available') {
    const pulse = 0.5 + 0.3 * Math.sin(time * 2.5);
    ctx.fillStyle = withAlpha(color, 0.15);
    ctx.fill();
    ctx.strokeStyle = withAlpha(color, pulse);
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1a1d28';
    ctx.fill();
    ctx.strokeStyle = '#333844';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawNotable(
  ctx: CanvasRenderingContext2D,
  r: number,
  state: NodeState,
  color: string,
  time: number,
) {
  // Outer ring
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);

  if (state === 'unlocked') {
    ctx.strokeStyle = brighten(color, 30);
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (state === 'available') {
    const pulse = 0.4 + 0.3 * Math.sin(time * 2.5);
    ctx.strokeStyle = withAlpha(color, pulse);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#333844';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Inner filled circle
  const ir = r * 0.65;
  ctx.beginPath();
  ctx.arc(0, 0, ir, 0, Math.PI * 2);

  if (state === 'unlocked') {
    ctx.fillStyle = color;
    ctx.fill();
  } else if (state === 'available') {
    ctx.fillStyle = withAlpha(color, 0.2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1a1d28';
    ctx.fill();
  }
}

function drawHexagon(
  ctx: CanvasRenderingContext2D,
  r: number,
  state: NodeState,
  color: string,
  time: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  if (state === 'unlocked') {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = brighten(color, 50);
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (state === 'available') {
    const pulse = 0.4 + 0.35 * Math.sin(time * 2.5);
    ctx.fillStyle = withAlpha(color, 0.15);
    ctx.fill();
    ctx.strokeStyle = withAlpha(color, pulse);
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1a1d28';
    ctx.fill();
    ctx.strokeStyle = '#333844';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  node: SkillNode,
  pos: { x: number; y: number },
  state: NodeState,
  isSearchActive: boolean,
  isMatch: boolean,
  _zoom: number,
) {
  const r = TIER_RADIUS[node.tier];
  const fontSize = node.tier === 'keystone' ? 13 : node.tier === 'notable' ? 12 : 11;

  ctx.save();
  ctx.font = `${fontSize}px 'Segoe UI', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  let alpha = state === 'locked' ? 0.4 : 0.9;
  if (isSearchActive && !isMatch) alpha = 0.1;

  ctx.fillStyle = withAlpha('#e0e4ec', alpha);
  ctx.fillText(node.label, pos.x, pos.y + r + 6);
  ctx.restore();
}

/* ---- helpers ---- */

function withAlpha(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function brighten(hex: string, amount: number): string {
  let r = parseInt(hex.slice(1, 3), 16);
  let g = parseInt(hex.slice(3, 5), 16);
  let b = parseInt(hex.slice(5, 7), 16);
  r = Math.min(255, r + amount);
  g = Math.min(255, g + amount);
  b = Math.min(255, b + amount);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
