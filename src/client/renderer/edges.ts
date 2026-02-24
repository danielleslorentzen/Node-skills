import type { SkillEdge, NodeState } from '@shared/types.js';

/** Draw all edges behind the nodes */
export function drawEdges(
  ctx: CanvasRenderingContext2D,
  edges: SkillEdge[],
  positions: Record<string, { x: number; y: number }>,
  nodeStates: Record<string, NodeState>,
  searchMatchIds: Set<string>,
) {
  const isSearchActive = searchMatchIds.size > 0;

  for (const edge of edges) {
    const pA = positions[edge.source];
    const pB = positions[edge.target];
    if (!pA || !pB) continue;

    const stateA = nodeStates[edge.source] ?? 'locked';
    const stateB = nodeStates[edge.target] ?? 'locked';

    // Determine edge visual style based on connected node states
    let alpha: number;
    let color: string;
    let width: number;

    if (stateA === 'unlocked' && stateB === 'unlocked') {
      color = '#8eaacc';
      alpha = 0.7;
      width = 2.5;
    } else if (
      (stateA === 'unlocked' && stateB === 'available') ||
      (stateA === 'available' && stateB === 'unlocked')
    ) {
      color = '#5a7a9a';
      alpha = 0.45;
      width = 2;
    } else {
      color = '#2a3040';
      alpha = 0.25;
      width = 1.2;
    }

    // Dim non-matching edges during search
    if (isSearchActive) {
      const srcMatch = searchMatchIds.has(edge.source);
      const tgtMatch = searchMatchIds.has(edge.target);
      if (!srcMatch && !tgtMatch) {
        alpha = 0.05;
      } else if (srcMatch && tgtMatch) {
        alpha = Math.min(alpha * 1.2, 1);
      }
    }

    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
    ctx.restore();
  }
}
