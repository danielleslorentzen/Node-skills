export interface UnlockAnimation {
  nodeId: string;
  startTime: number;
  duration: number;
}

const active: UnlockAnimation[] = [];

/** Register a new unlock burst animation */
export function addUnlockAnimation(nodeId: string): void {
  active.push({ nodeId, startTime: performance.now() / 1000, duration: 0.8 });
}

/**
 * Draw active unlock animations.
 * Returns true if any animation is still running (caller should keep rendering).
 */
export function drawAnimations(
  ctx: CanvasRenderingContext2D,
  positions: Record<string, { x: number; y: number }>,
  time: number,
  categoryColor: (nodeId: string) => string,
): boolean {
  let anyActive = false;

  for (let i = active.length - 1; i >= 0; i--) {
    const anim = active[i];
    const elapsed = time - anim.startTime;
    if (elapsed > anim.duration) {
      active.splice(i, 1);
      continue;
    }
    anyActive = true;
    const t = elapsed / anim.duration; // 0→1
    const pos = positions[anim.nodeId];
    if (!pos) continue;

    const color = categoryColor(anim.nodeId);
    const maxRadius = 50;
    const radius = maxRadius * easeOutCubic(t);
    const alpha = 0.6 * (1 - t);

    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3 * (1 - t);
    ctx.stroke();
    ctx.restore();
  }

  return anyActive;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
