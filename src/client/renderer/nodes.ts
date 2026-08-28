import type { SkillNode, NodeState, NodeTier, Category } from '@shared/types.js';

/** Widest a label line may get before it wraps (world units) */
export const LABEL_MAX_WIDTH = 88;
/** Labels wrap to at most this many lines; the last one is ellipsized */
const LABEL_MAX_LINES = 2;
/** Gap between a node's edge and the first line of its label */
const LABEL_GAP = 6;

/** Label font size per tier */
const LABEL_FONT_SIZE: Record<NodeTier, number> = {
  basic: 12,
  notable: 13,
  keystone: 14,
};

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
    const state = nodeStates[node.id] ?? 'unlearned';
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
      const state = nodeStates[node.id] ?? 'unlearned';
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

  // Glow for learned or hovered nodes
  if ((state === 'learned' || isHovered) && (!isSearchActive || isMatch)) {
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
  _time: number,
) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);

  if (state === 'learned') {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = brighten(color, 40);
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
  _time: number,
) {
  // Outer ring
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);

  if (state === 'learned') {
    ctx.strokeStyle = brighten(color, 30);
    ctx.lineWidth = 3;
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

  if (state === 'learned') {
    ctx.fillStyle = color;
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
  _time: number,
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

  if (state === 'learned') {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = brighten(color, 50);
    ctx.lineWidth = 3;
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
  const fontSize = LABEL_FONT_SIZE[node.tier];

  ctx.save();
  ctx.font = `${fontSize}px 'Segoe UI', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  let alpha = state === 'unlearned' ? 0.4 : 0.9;
  if (isSearchActive && !isMatch) alpha = 0.1;

  ctx.fillStyle = withAlpha('#e0e4ec', alpha);

  const lines = wrapLabel(ctx, node.label);
  const lineHeight = fontSize + 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, pos.x, pos.y + r + LABEL_GAP + i * lineHeight);
  });
  ctx.restore();
}

/**
 * Break a label onto at most LABEL_MAX_LINES lines so long names don't run
 * into their neighbours. The font must already be set on the context.
 */
function wrapLabel(ctx: CanvasRenderingContext2D, label: string): string[] {
  if (ctx.measureText(label).width <= LABEL_MAX_WIDTH) return [label];

  const words = label.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(candidate).width > LABEL_MAX_WIDTH) {
      lines.push(current);
      current = word;
      if (lines.length === LABEL_MAX_LINES - 1) break;
    } else {
      current = candidate;
    }
  }

  // Whatever is left goes on the final line, truncated if it still overflows
  const consumed = lines.join(' ').split(' ').filter(Boolean).length;
  let tail = words.slice(consumed).join(' ');
  while (tail.length > 1 && ctx.measureText(tail + '…').width > LABEL_MAX_WIDTH) {
    tail = tail.slice(0, -1);
  }
  lines.push(ctx.measureText(tail).width > LABEL_MAX_WIDTH ? tail + '…' : tail);

  return lines;
}

/**
 * How far a node's label can reach below its center, worst case. The canvas
 * uses this to keep the category titles clear of the outermost nodes.
 */
export function labelExtentBelow(tier: NodeTier): number {
  return (
    TIER_RADIUS[tier] + LABEL_GAP + LABEL_MAX_LINES * (LABEL_FONT_SIZE[tier] + 2)
  );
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
